/**
 * DACTE do CT-e modelo 57 (A4 retrato) a partir do XML (`cteProc` ou `CTe` sem protocolo).
 *
 * Porte do TfrmDACTeRLRetrato do ACBr. Aqui o XML vira um modelo já formatado; o desenho fica em
 * dacteLayout.ts e as bandas comuns com o OS em dacteBase.ts.
 */
import { documentoDACTE } from './dacteLayout.ts';
import { chaveContingenciaCTe } from './contingencia.ts';
import {
  AUTORIZADO, DECLARACAO_RECIBO, MODAIS, TIPOS_CTE, icms, linhasEmitente, observacao, protocolo, usoExclusivo,
} from './dacteBase.ts';
import { ErroDFe } from '../comum/erros.ts';
import { gerarPdf } from '../comum/pdf.ts';
import { naThread } from '../comum/threads.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, formatarNumero, inteiro, lerRaiz, normalizarLogo,
  numero, soNumeros, texto, valor, type No,
} from '../comum/pdfDados.ts';

export interface OpcoesDACTE {
  /** PNG ou JPEG, em Buffer ou base64 (com ou sem `data:`). Logo inválido é ignorado. */
  logo?: Buffer | string;
  /** Imprime a tarja "CT-e CANCELADO" sem o XML de cancelamento (só em produção). */
  cancelado?: boolean;
  /** Texto do rodapé, à direita (a ACBr imprime o nome do sistema). */
  sistema?: string;
  /** `'a5'` entra na parte 15 do plano; por ora só `'retrato'` (A4). */
  leiaute?: 'retrato' | 'a5';
  /** EPEC (`tpEmis` 4) já aceita: as observações dizem "EPEC regularmente recebida…" (`EPECEnviado` do ACBr). */
  epecEnviado?: boolean;
}

function lerXml(xml: string) {
  const raiz = lerRaiz(xml, 'XML do CT-e inválido');
  if (raiz.CTeSimp || raiz.cteSimpProc) throw new ErroDFe('validacao', 'O DACTE do CT-e Simplificado entra na parte 14 do plano');
  const proc = raiz.cteProc ?? null;
  const cte = proc?.CTe ?? raiz.CTe;
  const inf = cte?.infCte;
  if (!inf || texto(inf.ide?.mod) !== '57') throw new ErroDFe('validacao', 'O XML não é de um CT-e modelo 57');
  const tpCTe = texto(inf.ide?.tpCTe);
  if (!['0', '1', '3'].includes(tpCTe)) throw new ErroDFe('validacao', `DACTE só do CT-e normal, complementar ou substituto; o XML tem tpCTe ${tpCTe}`);
  return { inf, supl: cte.infCTeSupl ?? {}, prot: proc?.protCTe?.infProt ?? {} };
}

/* --------------------------- tabelas da ACBr --------------------------- */

const TIPOS_SERVICO: Record<number, string> = { 0: 'NORMAL', 1: 'SUBCONTRATAÇÃO', 2: 'REDESPACHO', 3: 'REDESP. INTERMEDIÁRIO', 4: 'VINC. A MULTIMODAL' };
const UNIDADES: Record<string, string> = { '00': 'M3', '01': 'KG', '02': 'TON', '03': 'UND', '04': 'LT', '05': 'MMBTU' };
// docAnt em papel; o 13 (BL) não tem texto no ACBr e a linha não sai.
const DOC_ANTERIOR: Record<string, string> = {
  '00': 'CTRC', '01': 'CTAC', '02': 'ACT', '03': 'NF M7', '04': 'NF M27', '05': 'CAN', '06': 'CTMC', '07': 'ATRE',
  '08': 'DTA', '09': 'CAI', '10': 'CCPI', '11': 'CA', '12': 'TIF', '99': 'Outros',
};
const CONTINGENCIA = 'DACTE em Contingência - Impresso em decorrência de problemas técnicos.';
const EPEC_RECEBIDA = 'EPEC regularmente recebida pela Receita Federal do Brasil';
/** Registros de dois documentos na 1ª página e nas de continuação (rlb_07_HeaderItensBeforePrint). */
export const REGISTROS_PRIMEIRA = 10;
export const REGISTROS_CONTINUACAO = 58;

/* ------------------------- XML -> modelo do PDF ------------------------- */

const ENDERECOS: Record<string, string> = { rem: 'enderReme', exped: 'enderExped', receb: 'enderReceb', dest: 'enderDest' };

function participante(inf: No, grupo: 'rem' | 'exped' | 'receb' | 'dest') {
  const p = inf[grupo] ?? {};
  const e = p[ENDERECOS[grupo]!] ?? {};
  return {
    nome: texto(p.xNome),
    endereco1: p.xNome ? `${texto(e.xLgr)}, ${texto(e.nro)}` : '',
    endereco2: p.xNome ? `${texto(e.xCpl)} - ${texto(e.xBairro)}` : '',
    cep: cep(e.CEP),
    municipio: p.xNome ? `${texto(e.xMun)} - ${texto(e.UF)}` : '',
    documento: cnpjCpf(p.CNPJ ?? p.CPF),
    pais: texto(e.xPais),
    ie: texto(p.IE),
    fone: formatarFone(p.fone),
  };
}

/** O `toma4`, senão a parte que o `toma3` aponta (rem, exped, receb, dest). */
function tomador(inf: No) {
  const toma4 = inf.ide?.toma4;
  const [p, e] = texto(toma4?.xNome)
    ? [toma4, toma4.enderToma ?? {}]
    : (() => {
      const grupo = (['rem', 'exped', 'receb', 'dest'] as const)[inteiro(inf.ide?.toma3?.toma)] ?? 'rem';
      const parte = inf[grupo] ?? {};
      return [parte, parte[ENDERECOS[grupo]!] ?? {}];
    })();
  return {
    nome: texto(p.xNome),
    endereco: `${texto(e.xLgr)}, ${texto(e.nro)} - ${texto(e.xCpl)} - ${texto(e.xBairro)}`,
    cep: cep(e.CEP),
    municipio: `${texto(e.xMun)} - ${texto(e.UF)}`,
    documento: cnpjCpf(p.CNPJ ?? p.CPF),
    pais: texto(e.xPais),
    ie: texto(p.IE),
    fone: formatarFone(p.fone),
  };
}

// rlb_04_DadosNotaFiscal: as quantidades por coluna, como o rlb_03_DadosDACTeBeforePrint.
function carga(infCarga: No) {
  const q = { pesoBruto: [] as string[], pesoBase: [] as string[], pesoAferido: [] as string[], cubagem: [] as string[], volumes: [] as string[] };
  for (const i of comoArray(infCarga?.infQ)) {
    const cUnid = texto(i.cUnid);
    const tpMed = texto(i.tpMed).trim().toUpperCase();
    if (cUnid === '00') q.cubagem.push(valor(i.qCarga, 4));
    else if (cUnid === '01' || cUnid === '02') {
      const kg = valor(numero(i.qCarga) * (cUnid === '02' ? 1000 : 1), 4);
      if (tpMed === 'PESO BRUTO') q.pesoBruto.push(kg);
      else if (tpMed === 'PESO BASE DE CALCULO' || tpMed === 'PESO BC') q.pesoBase.push(kg);
      else q.pesoAferido.push(kg);
    } else if (UNIDADES[cUnid]) q.volumes.push(`${texto(i.tpMed)}: ${valor(i.qCarga, 4)} ${UNIDADES[cUnid]}`);
  }
  return { produto: texto(infCarga?.proPred), outras: texto(infCarga?.xOutCat), valor: valor(infCarga?.vCarga), quantidades: q };
}

interface Documento { tipo: string; documento: string; numero: string }

// Itens do ACBr: a lista dos documentos originários, na ordem em que ele os varre.
function documentosOriginarios(inf: No) {
  const norm = inf.infCTeNorm ?? {};
  const infDoc = norm.infDoc ?? {};
  const remetente = cnpjCpf(inf.rem?.CNPJ ?? inf.rem?.CPF);
  const lista: { doc: (coluna: 1 | 2) => Documento }[] = [];
  const fixo = (d: Documento) => lista.push({ doc: () => d });
  const comChave = (prefixo: string, chave: No) =>
    fixo({ tipo: `${prefixo} ${texto(chave).slice(25, 34)}`, documento: formatarChave(chave), numero: '' });

  for (const nf of comoArray(infDoc.infNF)) fixo({ tipo: 'NF', documento: remetente, numero: `${texto(nf.serie)}-${texto(nf.nDoc)}` });
  for (const d of comoArray(infDoc.infDCe)) comChave('DC-E', d.chave);
  for (const d of comoArray(infDoc.infNFe)) comChave('NF-E', d.chave);
  for (const o of comoArray(infDoc.infOutros)) {
    const nDoc = texto(o.nDoc);
    const desc = texto(o.descOutros).trim();
    const tp = texto(o.tpDoc);
    if (tp === '00') fixo({ tipo: 'DECLAR', documento: remetente, numero: `N. Doc.: ${nDoc}` });
    else if (tp === '10') fixo({ tipo: 'DUTO', documento: remetente, numero: `Dutoviário Doc.: ${nDoc}` });
    else if (tp === '59') fixo({ tipo: 'CF-e SAT ', documento: remetente, numero: `CF-e SAT.: ${nDoc}` });
    // Literal do ACBr: "NFC-e" na coluna 1, "NFC-E" na 2.
    else if (tp === '65') lista.push({ doc: (c) => ({ tipo: `${c === 1 ? 'NFC-e' : 'NFC-E'} ${desc.slice(25, 34)}`, documento: formatarChave(desc), numero: '' }) });
    else fixo({ tipo: 'Outros', documento: remetente, numero: `${desc.slice(0, 25)} Doc.: ${nDoc}` });
  }
  for (const emi of comoArray(norm.docAnt?.emiDocAnt)) {
    const emitente = cnpjCpf(emi.CNPJ ?? emi.CPF);
    const ids = comoArray(emi.idDocAnt);
    for (const id of ids) {
      for (const pap of comoArray(id.idDocAntPap)) {
        fixo({ tipo: DOC_ANTERIOR[texto(pap.tpDoc)] ?? '', documento: emitente, numero: `${texto(pap.serie)}-${texto(pap.nDoc)}` });
      }
    }
    for (const id of ids) for (const ele of comoArray(id.idDocAntEle)) fixo({ tipo: 'CT-E', documento: formatarChave(ele.chCTe), numero: '' });
  }
  // Literal do ACBr: "CTE-E" na coluna 1.
  for (const m of comoArray(norm.infServVinc?.infCTeMultimodal)) {
    lista.push({ doc: (c) => ({ tipo: c === 1 ? 'CTE-E' : 'CT-E', documento: formatarChave(m.chCTeMultimodal), numero: '' }) });
  }

  // Título das colunas: a última regra que casa vence, como no ACBr.
  let titulos = { cnpj: 'CNPJ/CPF EMITENTE', serie: 'SÉRIE/NRO. DOCUMENTO' };
  if (comoArray(infDoc.infNFe).length || comoArray(norm.docAnt?.emiDocAnt).length || comoArray(infDoc.infDCe).length) {
    titulos = { cnpj: 'CHAVE DO DF-e', serie: '' };
  }
  if (comoArray(infDoc.infOutros).length) titulos = { cnpj: 'CNPJ/CPF EMITENTE', serie: '' };

  // Chave (mais de 18 posições) ocupa a coluna larga.
  const linha = (d: Documento) => d.tipo.padEnd(33, ' ') + d.documento.padEnd(d.documento.length > 18 ? 54 : 20, ' ') + d.numero;
  const registros: { coluna1: string | null; coluna2: string | null }[] = [];
  lista.forEach((item, i) => {
    const d = item.doc(i % 2 === 0 ? 1 : 2);
    const texto = d.tipo ? linha(d) : null;
    if (i % 2 === 0) registros.push({ coluna1: texto, coluna2: null });
    else registros[registros.length - 1]!.coluna2 = texto;
  });

  // 10 registros na 1ª página e 58 em cada continuação.
  const paginas: { coluna1: string[]; coluna2: string[] }[] = [];
  for (let i = 0; i === 0 || i < registros.length;) {
    const n = i === 0 ? REGISTROS_PRIMEIRA : REGISTROS_CONTINUACAO;
    const fatia = registros.slice(i, i + n);
    paginas.push({
      coluna1: fatia.map((r) => r.coluna1).filter((l) => l !== null),
      coluna2: fatia.map((r) => r.coluna2).filter((l) => l !== null),
    });
    i += n;
  }
  return { titulos, paginas };
}

/** Chave de contingência no lugar do protocolo: offline (2, e 5 do ACBr) e EPEC (4) ainda sem autorização. */
function chaveDeContingencia(xml: string, tpEmis: string, prot: No): string | null {
  if (!['2', '4', '5'].includes(tpEmis) || AUTORIZADO.includes(inteiro(prot.cStat))) return null;
  // O tpEmis só escolhe o ramo; a chave sai sempre com 2. O 5 (FS-DA) o XSD do 57 não aceita, mas o ACBr trata.
  return chaveContingenciaCTe(tpEmis === '5' ? xml.replace('<tpEmis>5</tpEmis>', '<tpEmis>2</tpEmis>') : xml);
}

export type DadosDACTE57 = ReturnType<typeof montarDados>;

/** Modelo já formatado que o layout desenha. Exportado para teste. */
export function montarDados(xml: string, opcoes: OpcoesDACTE = {}) {
  if (opcoes.leiaute === 'a5') throw new ErroDFe('validacao', 'O DACTE A5 entra na parte 15 do plano');
  const { inf, supl, prot } = lerXml(xml);
  const ide = inf.ide ?? {};
  const emit = inf.emit ?? {};
  const vPrest = inf.vPrest ?? {};
  const chave = soNumeros(inf.$?.Id);
  const tpCTe = inteiro(ide.tpCTe);
  const tpEmis = texto(ide.tpEmis);
  const contingencia = chaveDeContingencia(xml, tpEmis, prot);
  const avisos: string[] = [];
  if (['2', '4', '5'].includes(tpEmis) && !AUTORIZADO.includes(inteiro(prot.cStat))) avisos.push(CONTINGENCIA);
  if (tpEmis === '4' && opcoes.epecEnviado) avisos.push(EPEC_RECEBIDA);
  const globalizado = texto(ide.indGlobalizado) === '1';
  const comCarga = tpCTe === 0 || tpCTe === 3;

  return {
    // Canhoto só no normal e no complemento; o do aéreo é outra banda (parte 14).
    recibo: (tpCTe === 0 || tpCTe === 1) && texto(ide.modal) !== '02'
      ? { declaracao: DECLARACAO_RECIBO, modelo: 'CT-E', numero: formatarNumero(ide.nCT), serie: String(inteiro(ide.serie)) }
      : null,
    emitente: { nome: texto(emit.xNome), linhas: linhasEmitente(emit), logo: normalizarLogo(opcoes.logo) },
    ide: {
      modal: MODAIS[texto(ide.modal)] ?? '',
      modelo: texto(ide.mod),
      serie: String(inteiro(ide.serie)),
      numero: formatarNumero(ide.nCT),
      emissao: dataHora(ide.dhEmi),
      dataEmissao: dataHora(ide.dhEmi, false),
      chave: formatarChave(chave),
      chaveNumerica: chave,
      tipoCte: TIPOS_CTE[tpCTe] ?? '',
      tipoServico: TIPOS_SERVICO[inteiro(ide.tpServ)] ?? '',
      suframa: texto(inf.dest?.ISUF),
    },
    // cabecalhoVersao30: o lugar do tomador e da forma de pagamento do 2.00.
    globalizado: {
      indicador: globalizado ? 'SIM' : 'NÃO',
      informacoes: globalizado ? texto(inf.infCTeNorm?.infGlobalizado?.xObs).trim() : '',
    },
    protocolo: protocolo(prot, contingencia),
    qrCode: texto(supl.qrCodCTe).trim() || null,
    natureza: `${String(inteiro(ide.CFOP)).padStart(4, '0')} - ${texto(ide.natOp)}`,
    origem: `${texto(ide.xMunIni)} - ${texto(ide.UFIni)} - ${String(inteiro(ide.cMunIni)).padStart(3, '0')}`,
    destino: `${texto(ide.xMunFim)} - ${texto(ide.UFFim)} - ${String(inteiro(ide.cMunFim)).padStart(3, '0')}`,
    remetente: participante(inf, 'rem'),
    destinatario: participante(inf, 'dest'),
    expedidor: participante(inf, 'exped'),
    recebedor: participante(inf, 'receb'),
    tomador: tomador(inf),
    carga: comCarga ? carga(inf.infCTeNorm?.infCarga) : null,
    valores: {
      componentes: comoArray(vPrest.Comp).map((c) => ({ nome: texto(c.xNome), valor: valor(c.vComp) })),
      totalServico: valor(vPrest.vTPrest),
      totalReceber: valor(vPrest.vRec),
      ...icms(inf.imp?.ICMS),
    },
    documentos: comCarga ? documentosOriginarios(inf) : null,
    observacao: observacao(inf.compl?.xObs, avisos, texto(ide.tpAmb), prot, Boolean(opcoes.cancelado)),
    // rlb_10 só no CT-e normal do rodoviário; no 4.00 não há lotação (veículos, motorista, vale-pedágio, lacres).
    modal: tpCTe === 0 && texto(ide.modal) === '01'
      ? {
        rntrc: texto(inf.infCTeNorm?.infModal?.rodo?.RNTRC),
        previsaoEntrega: dataHora(inf.compl?.Entrega?.comData?.dProg, false),
      }
      : null,
    usoExclusivo: usoExclusivo(inf),
    sistema: opcoes.sistema ?? '',
  };
}

/** PDF do DACTE do CT-e modelo 57 (A4 retrato) a partir do `cteProc` ou do `CTe` assinado. Roda numa worker thread. */
export function gerarDACTE(xml: string, opcoes: OpcoesDACTE = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharDACTE', [xml, opcoes]);
}

/** O mesmo que `gerarDACTE`, na thread atual. É o que a worker thread roda. */
export async function desenharDACTE(xml: string, opcoes: OpcoesDACTE = {}): Promise<Buffer> {
  return gerarPdf(documentoDACTE(montarDados(xml, opcoes)));
}
