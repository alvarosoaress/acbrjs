/**
 * DACTE do CT-e modelo 57 (A4 retrato) a partir do XML (`cteProc`, `cteSimpProc`, `CTe` ou `CTeSimp` sem protocolo).
 *
 * Porte do TfrmDACTeRLRetrato do ACBr. Aqui o XML vira um modelo já formatado; o desenho fica em
 * dacteLayout.ts e as bandas comuns com o OS em dacteBase.ts.
 */
import { documentoDACTE } from './dacteLayout.ts';
import { documentoDACTEA5 } from './dacteA5.ts';
import { chaveContingenciaCTe } from './contingencia.ts';
import {
  AUTORIZADO, DECLARACAO_RECIBO, MODAIS, TIPOS_CTE, icms, linhasEmitente, observacao, protocolo, usoExclusivo,
} from './dacteBase.ts';
import { ErroDFe } from '../comum/erros.ts';
import { gerarPdf } from '../comum/pdf.ts';
import { naThread } from '../comum/threads.ts';
import { lerTag } from '../comum/xml.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, formatarNumero, inteiro, lerRaiz, normalizarLogo,
  numero, quebraLinhas, soNumeros, texto, valor, type No,
} from '../comum/pdfDados.ts';

export interface OpcoesDACTE {
  /** PNG ou JPEG, em Buffer ou base64 (com ou sem `data:`). Logo inválido é ignorado. */
  logo?: Buffer | string;
  /** Imprime a tarja "CT-e CANCELADO" sem o XML de cancelamento (só em produção). */
  cancelado?: boolean;
  /** Texto do rodapé, à direita (a ACBr imprime o nome do sistema). */
  sistema?: string;
  /** `'retrato'` (A4, padrão) ou `'a5'` (A5 em paisagem, só o CT-e 57 normal, complementar e substituto). */
  leiaute?: 'retrato' | 'a5';
  /** EPEC (`tpEmis` 4) já aceita: as observações dizem "EPEC regularmente recebida…" (`EPECEnviado` do ACBr). */
  epecEnviado?: boolean;
}

function lerXml(xml: string) {
  const raiz = lerRaiz(xml, 'XML do CT-e inválido');
  const proc = raiz.cteProc ?? raiz.cteSimpProc ?? null;
  const cte = proc?.CTe ?? proc?.CTeSimp ?? raiz.CTe ?? raiz.CTeSimp;
  const inf = cte?.infCte;
  if (!inf || texto(inf.ide?.mod) !== '57') throw new ErroDFe('validacao', 'O XML não é de um CT-e modelo 57');
  const tpCTe = texto(inf.ide?.tpCTe);
  if (!['0', '1', '3', '5', '6'].includes(tpCTe)) {
    throw new ErroDFe('validacao', `DACTE só do CT-e normal, complementar, substituto ou Simplificado; o XML tem tpCTe ${tpCTe}`);
  }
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

/** O `toma` do Simplificado; senão o `toma4`, ou a parte que o `toma3` aponta (rem, exped, receb, dest). */
function tomador(inf: No) {
  const toma4 = inf.ide?.toma4;
  const [p, e] = inf.toma
    ? [inf.toma, inf.toma.enderToma ?? {}]
    : texto(toma4?.xNome)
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
function documentosOriginarios(inf: No, simplificado: boolean) {
  const norm = inf.infCTeNorm ?? {};
  const infDoc = norm.infDoc ?? {};
  const remetente = cnpjCpf(inf.rem?.CNPJ ?? inf.rem?.CPF);
  const lista: { doc: (coluna: 1 | 2) => Documento }[] = [];
  const fixo = (d: Documento) => lista.push({ doc: () => d });
  const comChave = (prefixo: string, chave: No) =>
    fixo({ tipo: `${prefixo} ${texto(chave).slice(25, 34)}`, documento: formatarChave(chave), numero: '' });

  for (const nf of comoArray(infDoc.infNF)) fixo({ tipo: 'NF', documento: remetente, numero: `${texto(nf.serie)}-${texto(nf.nDoc)}` });
  for (const d of comoArray(infDoc.infDCe)) comChave('DC-E', d.chave);
  // No Simplificado as NF-e vêm dos `det`; o resto do infCTeNorm não existe.
  if (simplificado) for (const det of comoArray(inf.det)) for (const d of comoArray(det.infNFe)) comChave('NF-E', d.chNFe);
  else for (const d of comoArray(infDoc.infNFe)) comChave('NF-E', d.chave);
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
  const det0 = comoArray(inf.det)[0];
  if (simplificado) {
    if (det0?.infNFe || det0?.infDocAnt) titulos = { cnpj: 'CHAVE DA NF-e', serie: '' };
  } else if (comoArray(infDoc.infNFe).length || comoArray(norm.docAnt?.emiDocAnt).length || comoArray(infDoc.infDCe).length) {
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

/* ------------------ modais, perigosos, veículos, tipos ------------------ */

const NAVEGACAO: Record<string, string> = { 0: 'INTERIOR', 1: 'CABOTAGEM' };
const DIRECAO: Record<string, string> = { N: 'NORTE', L: 'LESTE', S: 'SUL', O: 'OESTE' };
const UNIDADE_PERIGOSO: Record<string, string> = { 1: 'KG', 2: 'KG G', 3: 'LITROS', 4: 'TI', 5: 'UNIDADES' };
const TITULO_SUBSTITUIDO = `${'NÚMERO'.padEnd(24)}CHAVE  CT-E  SUBSTITUÍDO`;
// FloatToStr do Delphi com vírgula (veículos novos): sem milhar e sem casas fixas.
const floatToStr = (v: No) => String(numero(v)).replace('.', ',');

// rlb_12_ModAereo. IdT e xLAgEmi (conta corrente, loja do agente) não existem no 4.00: em branco.
function modalAereo(inf: No) {
  const aereo = inf.infCTeNorm?.infModal?.aereo ?? {};
  const tarifa = aereo.tarifa ?? {};
  return {
    awb: texto(aereo.nOCA),
    minuta: String(inteiro(aereo.nMinu)).padStart(10, '0'),
    classe: texto(tarifa.CL),
    codigo: texto(tarifa.cTar),
    valorTarifa: valor(tarifa.vTar),
    contaCorrente: '',
    lojaAgente: '',
    retira: texto(inf.ide?.retira) === '0' ? 'SIM' : 'NÃO',
    dadosRetira: texto(inf.ide?.xDetRetira),
    caracServico: texto(inf.compl?.xCaracSer),
    caracTransporte: texto(inf.compl?.xCaracAd),
  };
}

// rlb_13_ModAquaviario. prtEmb e prtDest não existem no 4.00: em branco.
function modalAquaviario(inf: No) {
  const aquav = inf.infCTeNorm?.infModal?.aquav ?? {};
  return {
    baseAfrmm: valor(aquav.vPrest),
    valorAfrmm: valor(aquav.vAFRMM),
    portoEmbarque: '',
    portoDestino: '',
    navio: texto(aquav.xNavio),
    tipoNavegacao: NAVEGACAO[texto(aquav.tpNav)] ?? '',
    direcao: DIRECAO[texto(aquav.direc)] ?? '',
    balsas: comoArray(aquav.balsa).map((b) => texto(b.xBalsa)).join('/'),
  };
}

/** Os perigosos do 4.00 só existem em `aereo/peri`: nome, classe e grupo não estão no XSD. */
const perigosos = (inf: No) => comoArray(inf.infCTeNorm?.infModal?.aereo?.peri).map((p) => ({
  onu: texto(p.nONU),
  nome: '',
  classe: '',
  grupo: '',
  quantidade: `${texto(p.infTotAP?.qTotProd)} ${UNIDADE_PERIGOSO[texto(p.infTotAP?.uniAP)] ?? ''}`.trim(),
}));

const veiculosNovos = (inf: No) => comoArray(inf.infCTeNorm?.veicNovos).map((v) => ({
  chassi: texto(v.chassi),
  cor: `${texto(v.cCor)} - ${texto(v.xCor)}`,
  modelo: texto(v.cMod),
  valorUnitario: floatToStr(v.vUnit),
  frete: floatToStr(v.vFrete),
}));

/** rlb_05_Complemento: índices pares à esquerda, como vieram (sem máscara). */
function complementados(inf: No) {
  const chaves = comoArray(inf.infCteComp).map((c) => texto(c.chCTe));
  return { coluna1: chaves.filter((_, i) => i % 2 === 0), coluna2: chaves.filter((_, i) => i % 2 === 1) };
}

/** rlb_Cte_Anulado_Substituido. `refCteAnu` não existe no 4.00: sem a linha da anulação. */
function substituido(inf: No) {
  const chave = soNumeros(inf.infCTeNorm?.infCteSub?.chCte);
  return { titulo: TITULO_SUBSTITUIDO, linha: chave.slice(25, 34).padEnd(17) + formatarChave(chave) };
}

/** Chave de contingência no lugar do protocolo: offline (2, e 5 do ACBr) e EPEC (4) ainda sem autorização. */
function chaveDeContingencia(xml: string, tpEmis: string, prot: No): string | null {
  if (!['2', '4', '5'].includes(tpEmis) || AUTORIZADO.includes(inteiro(prot.cStat))) return null;
  // O tpEmis só escolhe o ramo; a chave sai sempre com 2. O 5 (FS-DA) o XSD do 57 não aceita, mas o ACBr trata.
  return chaveContingenciaCTe(tpEmis === '5' ? xml.replace('<tpEmis>5</tpEmis>', '<tpEmis>2</tpEmis>') : xml);
}

/* --------------------------- A5 (TfrmDACTeRLRetratoA5) --------------------------- */

const TOMADORES = ['REMETENTE', 'EXPEDIDOR', 'RECEBEDOR', 'DESTINATARIO'];
const A5_57 = 'A5 só existe para o CT-e 57';

/** Uma coluna do registro de documentos do A5: tipo, CNPJ/CPF ou chave, série e número. */
export interface DocumentoA5 { tipo: string; cnpj: string; documento: string }

// Itens do A5: NF, NF-e, outros e documentos anteriores, nesta ordem (sem DC-e, NFC-e, CF-e SAT nem multimodal, como o ACBr).
function documentosA5(inf: No): (DocumentoA5 | null)[][] {
  const norm = inf.infCTeNorm ?? {};
  const infDoc = norm.infDoc ?? {};
  const remetente = cnpjCpf(inf.rem?.CNPJ ?? inf.rem?.CPF);
  const lista: DocumentoA5[] = [];
  for (const nf of comoArray(infDoc.infNF)) lista.push({ tipo: 'NF', cnpj: remetente, documento: `${texto(nf.serie)}-${texto(nf.nDoc)}` });
  for (const d of comoArray(infDoc.infNFe)) lista.push({ tipo: `NF-E ${texto(d.chave).slice(25, 34)}`, cnpj: formatarChave(d.chave), documento: '' });
  for (const o of comoArray(infDoc.infOutros)) {
    const nDoc = texto(o.nDoc);
    const tp = texto(o.tpDoc);
    // tpDoc 59 e 65 não têm caso no A5: o registro sai em branco.
    if (tp === '00') lista.push({ tipo: 'DECLAR', cnpj: remetente, documento: `Declaração Doc.: ${nDoc}` });
    else if (tp === '10') lista.push({ tipo: 'DUTO', cnpj: remetente, documento: `Dutoviário Doc.: ${nDoc}` });
    else if (tp === '99') lista.push({ tipo: 'Outros', cnpj: remetente, documento: `${texto(o.descOutros).trim().slice(0, 20)} Doc.: ${nDoc}` });
    else lista.push({ tipo: '', cnpj: '', documento: '' });
  }
  for (const emi of comoArray(norm.docAnt?.emiDocAnt)) {
    const emitente = cnpjCpf(emi.CNPJ ?? emi.CPF);
    const ids = comoArray(emi.idDocAnt);
    for (const id of ids) {
      for (const pap of comoArray(id.idDocAntPap)) {
        lista.push({ tipo: DOC_ANTERIOR[texto(pap.tpDoc)] ?? '', cnpj: emitente, documento: `${texto(pap.serie)}-${texto(pap.nDoc)}` });
      }
    }
    for (const id of ids) for (const ele of comoArray(id.idDocAntEle)) lista.push({ tipo: 'CT-E', cnpj: formatarChave(ele.chCTe), documento: '' });
  }
  const registros: (DocumentoA5 | null)[][] = [];
  for (let i = 0; i < lista.length; i += 2) registros.push([lista[i]!, lista[i + 1] ?? null]);
  return registros;
}

/** O que o A5 lê do XML e o A4 não: série com 3 dígitos, tomador no cabeçalho, documentos, observações e tarja. */
function dadosA5(inf: No, prot: No) {
  const ide = inf.ide ?? {};
  const tpEmis = texto(ide.tpEmis);
  const cStat = inteiro(prot.cStat);
  const campo = (o: No) => `${quebraLinhas(o?.$?.xCampo)}: ${quebraLinhas(o?.xTexto)}`;
  const observacao = [...quebraLinhas(inf.compl?.xObs).split('\n'), ...comoArray(inf.compl?.ObsCont).map(campo)];
  if (['2', '5'].includes(tpEmis) && !AUTORIZADO.includes(cStat)) observacao.push(CONTINGENCIA);
  if (tpEmis === '4') observacao.push('DACTE em Contingência - DPEC regularmente recebida pela Receita Federal do Brasil');
  // A tarja: homologação; senão cancelado, denegado ou não enviado.
  const mensagem = texto(ide.tpAmb) === '2'
    ? 'AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL'
    : cStat === 101 ? 'CT-e CANCELADO' : cStat === 110 ? 'CT-e DENEGADO' : cStat === 0 ? 'CT-E NÃO ENVIADO PARA SEFAZ' : null;
  // Volumes: o memo tem uma linha só; a primeira é o tpMed do primeiro volume.
  const volume = comoArray(inf.infCTeNorm?.infCarga?.infQ).find((i) => ['03', '04', '05'].includes(texto(i.cUnid)));
  return {
    serie: String(inteiro(ide.serie)).padStart(3, '0'),
    tomadorServico: texto(ide.toma4?.xNome) ? 'OUTROS' : TOMADORES[inteiro(ide.toma3?.toma)] ?? '',
    documentos: documentosA5(inf),
    volume: volume ? texto(volume.tpMed) : '',
    observacao,
    obsFisco: comoArray(inf.compl?.ObsFisco).map(campo),
    mensagem,
  };
}

export type DadosDACTE57 = ReturnType<typeof montarDados>;

/** Modelo já formatado que o layout desenha. Exportado para teste. */
export function montarDados(xml: string, opcoes: OpcoesDACTE = {}) {
  if (opcoes.leiaute !== undefined && opcoes.leiaute !== 'retrato' && opcoes.leiaute !== 'a5') {
    throw new ErroDFe('validacao', `leiaute desconhecido: ${opcoes.leiaute} (use 'retrato' ou 'a5')`);
  }
  const a5 = opcoes.leiaute === 'a5';
  if (a5 && lerTag(xml, 'mod') !== '57') throw new ErroDFe('validacao', A5_57);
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
  const modal = texto(ide.modal);
  const simplificado = tpCTe === 5 || tpCTe === 6;
  if (a5 && simplificado) throw new ErroDFe('validacao', A5_57);
  const comCarga = [0, 3, 5, 6].includes(tpCTe);
  const componentes = simplificado ? comoArray(inf.det).flatMap((d) => comoArray(d.Comp)).slice(0, 12) : comoArray(vPrest.Comp);
  const total = simplificado ? { vTPrest: inf.total?.vTPrest, vRec: inf.total?.vTRec } : vPrest;

  return {
    // Canhoto no normal, no complemento e no Simplificado; o do aéreo é o reciboAereo.
    recibo: [0, 1, 5].includes(tpCTe) && modal !== '02'
      ? { declaracao: DECLARACAO_RECIBO, modelo: 'CT-E', numero: formatarNumero(ide.nCT), serie: String(inteiro(ide.serie)) }
      : null,
    reciboAereo: modal === '02' && (tpCTe === 0 || tpCTe === 1),
    emitente: { nome: texto(emit.xNome), linhas: linhasEmitente(emit), logo: normalizarLogo(opcoes.logo) },
    ide: {
      modal: MODAIS[modal] ?? '',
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
    carga: comCarga ? carga(simplificado ? inf.infCarga : inf.infCTeNorm?.infCarga) : null,
    valores: {
      componentes: componentes.map((c) => ({ nome: texto(c.xNome), valor: valor(c.vComp) })),
      totalServico: valor(total.vTPrest),
      totalReceber: valor(total.vRec),
      ...icms(inf.imp?.ICMS),
    },
    documentos: comCarga ? documentosOriginarios(inf, simplificado) : null,
    observacao: observacao(inf.compl?.xObs, avisos, texto(ide.tpAmb), prot, Boolean(opcoes.cancelado)),
    // rlb_10 só no normal e no Simplificado do rodoviário; no 4.00 não há lotação (veículos, motorista, vale-pedágio, lacres).
    modal: (tpCTe === 0 || tpCTe === 5) && modal === '01'
      ? {
        rntrc: texto((simplificado ? inf.infModal : inf.infCTeNorm?.infModal)?.rodo?.RNTRC),
        previsaoEntrega: dataHora(inf.compl?.Entrega?.comData?.dProg, false),
      }
      : null,
    modalAereo: tpCTe === 0 && modal === '02' ? modalAereo(inf) : null,
    modalAquaviario: tpCTe === 0 && modal === '03' ? modalAquaviario(inf) : null,
    // Ferroviário, dutoviário e multimodal: o ACBr não imprime banda de modal.
    fluxo: modal === '02'
      ? {
        origem: texto(inf.compl?.fluxo?.xOrig),
        passagens: comoArray(inf.compl?.fluxo?.pass).map((p) => texto(p.xPass)),
        destino: texto(inf.compl?.fluxo?.xDest),
      }
      : null,
    perigosos: perigosos(inf),
    veiculosNovos: veiculosNovos(inf),
    complementados: tpCTe === 1 ? complementados(inf) : null,
    substituido: tpCTe === 3 ? substituido(inf) : null,
    // rlb_03_DadosDACTe_OS no lugar do rlb_03: só a UF de início e de fim.
    simplificado: simplificado
      ? {
        origem: texto(ide.UFIni),
        destino: texto(ide.UFFim),
        percurso: comoArray(ide.infPercurso).map((p) => texto(p.UFPer)).join(' - '),
      }
      : null,
    usoExclusivo: usoExclusivo(inf),
    sistema: opcoes.sistema ?? '',
    a5: dadosA5(inf, prot),
  };
}

/** PDF do DACTE do CT-e modelo 57 (A4 retrato ou, com `leiaute: 'a5'`, A5 em paisagem) a partir do `cteProc`/`cteSimpProc` ou do `CTe`/`CTeSimp` assinado. Roda numa worker thread. */
export function gerarDACTE(xml: string, opcoes: OpcoesDACTE = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharDACTE', [xml, opcoes]);
}

/** O mesmo que `gerarDACTE`, na thread atual. É o que a worker thread roda. */
export async function desenharDACTE(xml: string, opcoes: OpcoesDACTE = {}): Promise<Buffer> {
  const dados = montarDados(xml, opcoes);
  return gerarPdf(opcoes.leiaute === 'a5' ? documentoDACTEA5(dados) : documentoDACTE(dados));
}
