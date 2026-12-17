/**
 * DACTE OS em PDF a partir do XML (cteOSProc ou CTeOS sem protocolo).
 *
 * Reproduz o TACBrCTeDACTeRL da ACBr. Aqui o XML vira um modelo já formatado; o
 * desenho fica em dacteLayout.ts.
 */
import { documentoDACTE } from './dacteLayout.ts';
import { ErroDFe } from '../../comum/erros.ts';
import { gerarPdf } from '../../comum/pdf.ts';
import { chaveContingencia } from '../../comum/util.ts';
import { naThread } from '../../comum/threads.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, formatarNumero, inteiro, lerRaiz, normalizarLogo,
  numero, quebraLinhas, soNumeros, texto, valor, type No,
} from '../../comum/pdfDados.ts';

export { formatarChave, formatarFone, formatarNumero };

export interface OpcoesDACTE {
  /** PNG ou JPEG, em Buffer ou base64 (com ou sem `data:`). Logo inválido é ignorado. */
  logo?: Buffer | string;
  /** Imprime a tarja "CT-e CANCELADO" sem o XML de cancelamento (só em produção). */
  cancelado?: boolean;
  /** Texto do rodapé, à direita (a ACBr imprime o nome do sistema). */
  sistema?: string;
}

function lerXml(xml: string) {
  const raiz = lerRaiz(xml, 'XML do CT-e OS inválido');
  const proc = raiz.cteOSProc ?? raiz.cteProc ?? null;
  const cte = proc?.CTeOS ?? raiz.CTeOS;
  const inf = cte?.infCte;
  if (!inf || texto(inf.ide?.mod) !== '67') throw new ErroDFe('validacao', 'O XML não é de um CT-e OS (modelo 67)');
  return { inf, supl: cte.infCTeSupl ?? {}, prot: proc?.protCTe?.infProt ?? {} };
}

/* --------------------------- tabelas da ACBr --------------------------- */

const MODAIS: Record<string, string> = { '01': 'RODOVIÁRIO', '02': 'AÉREO', '03': 'AQUAVIÁRIO', '04': 'FERROVIÁRIO', '05': 'DUTOVIÁRIO', '06': 'MULTIMODAL' };
const TIPOS_CTE: Record<number, string> = { 0: 'NORMAL', 1: 'COMPLEMENTO', 2: 'ANULAÇÃO', 3: 'SUBSTITUTO' };
const TIPOS_SERVICO: Record<number, string> = { 6: 'TRANSP. PESSOAS', 7: 'TRANSP. VALORES', 8: 'EXCESSO BAGAGEM' };
const RESPONSAVEIS_SEGURO = ['Remetente', 'Expedidor', 'Recebedor', 'Destinatário', 'Emitente', 'Tomador'];
const DESCRICAO_PROTOCOLO: Record<number, string> = {
  100: 'PROTOCOLO DE AUTORIZAÇÃO DE USO',
  101: 'PROTOCOLO DE HOMOLOGAÇÃO DE CANCELAMENTO',
  110: 'PROTOCOLO DE DENEGAÇÃO DE USO',
};
const AUTORIZADO = [100, 101, 110];
const CST_ICMS: Record<string, string> = {
  '00': '00 - TRIBUTAÇÃO NORMAL DO ICMS',
  '20': '20 - TRIBUTAÇÃO COM REDUÇÃO DE BC DO ICMS',
  '40': '40 - ICMS ISENÇÃO',
  '41': '41 - ICMS NÃO TRIBUTADO',
  '51': '51 - ICMS DIFERIDO',
  '60': '60 - ICMS COBRADO POR SUBSTITUIÇÃO TRIBUTÁRIA',
  '90': '90 - ICMS OUTROS',
};

/* ------------------------- XML -> modelo do PDF ------------------------- */

function icms(grupo: No) {
  const r = { situacaoTributaria: '', baseCalculo: '', aliquota: '', valorIcms: '', reducaoBase: '' };
  if (!grupo) return r;
  const g = (bc: string, p: string, v: string, red: string | null, situacao: string, x: No) => ({
    situacaoTributaria: situacao,
    baseCalculo: valor(x[bc]),
    aliquota: valor(x[p]),
    valorIcms: valor(x[v]),
    reducaoBase: red ? valor(x[red]) : '',
  });
  if (grupo.ICMS00) return g('vBC', 'pICMS', 'vICMS', null, CST_ICMS['00']!, grupo.ICMS00);
  if (grupo.ICMS20) return g('vBC', 'pICMS', 'vICMS', 'pRedBC', CST_ICMS['20']!, grupo.ICMS20);
  // ICMS45 atende 40, 41 e 51: só a descrição.
  if (grupo.ICMS45) return { ...r, situacaoTributaria: CST_ICMS[texto(grupo.ICMS45.CST)] ?? '' };
  if (grupo.ICMS60) return g('vBCSTRet', 'pICMSSTRet', 'vICMSSTRet', null, CST_ICMS['60']!, grupo.ICMS60);
  if (grupo.ICMS90) return g('vBC', 'pICMS', 'vICMS', 'pRedBC', CST_ICMS['90']!, grupo.ICMS90);
  if (grupo.ICMSOutraUF) {
    return g('vBCOutraUF', 'pICMSOutraUF', 'vICMSOutraUF', 'pRedBCOutraUF',
      '90 - ICMS DEVIDO A UF DE ORIGEM DA PRESTACAO, QUANDO DIFERENTE DA UF DO EMITENTE', grupo.ICMSOutraUF);
  }
  if (grupo.ICMSSN) return { ...r, situacaoTributaria: '90 - SIMPLES NACIONAL' };
  return r;
}

function linhasEmitente(emit: No): string[] {
  const e = emit.enderEmit ?? {};
  const nro = texto(e.nro);
  const linhas = [texto(e.xLgr) + (nro === '0' ? '' : `, ${nro}`)];
  if (texto(e.xCpl)) linhas.push(texto(e.xCpl));
  if (texto(e.xBairro)) linhas.push(texto(e.xBairro));
  linhas.push(
    `CEP: ${cep(e.CEP)} - ${texto(e.xMun)} - ${texto(e.UF)}`,
    `CNPJ: ${cnpjCpf(emit.CNPJ ?? emit.CPF)}`,
    `INSCRIÇÃO ESTADUAL: ${texto(emit.IE)}`,
    `TELEFONE: ${formatarFone(e.fone)}`,
  );
  return linhas;
}

/** Contingência offline (tpEmis 2) ainda sem protocolo: o ACBr imprime a chave de contingência. */
const emContingencia = (inf: No, prot: No) => texto(inf.ide?.tpEmis) === '2' && !AUTORIZADO.includes(inteiro(prot.cStat));

// GerarChaveContingencia do ACBr, ramo do modelo 67: UF e documento são os do tomador.
function chaveDeContingencia(inf: No): string {
  const toma = inf.toma ?? {};
  const exterior = texto(toma.enderToma?.UF) === 'EX';
  return chaveContingencia({
    uf: exterior ? '99' : soNumeros(toma.enderToma?.cMun).slice(0, 2),
    tpEmis: '2',
    cnpjCpf: exterior ? '' : texto(toma.CNPJ ?? toma.CPF),
    valor: numero(inf.vPrest?.vTPrest),
    icms: numero(inf.imp?.ICMS?.ICMS00?.vICMS) !== 0,
    st: numero(inf.imp?.ICMS?.ICMSOutraUF?.vICMSOutraUF) !== 0,
    dia: Number(texto(inf.ide?.dhEmi).slice(8, 10)),
  });
}

function protocolo(inf: No, prot: No) {
  if (emContingencia(inf, prot)) {
    const chave = chaveDeContingencia(inf);
    return { descricao: 'DADOS DO CT-E', texto: formatarChave(chave), exibeConsulta: false, barrasContingencia: chave };
  }
  const cStat = inteiro(prot.cStat);
  return {
    descricao: DESCRICAO_PROTOCOLO[cStat] ?? 'N. PROTOCOLO',
    texto: `${texto(prot.nProt)}   ${dataHora(prot.dhRecbto)}`.trimEnd(),
    exibeConsulta: true,
    barrasContingencia: null as string | null,
  };
}

// Precedência do rlb_09_ObsBeforePrint: em homologação a tarja é sempre a
// de homologação, mesmo cancelado.
function observacao(inf: No, prot: No, cancelado: boolean) {
  const cStat = inteiro(prot.cStat);
  const nProt = texto(prot.nProt);
  const linhas = quebraLinhas(inf.compl?.xObs).split('\n');
  if (emContingencia(inf, prot)) linhas.push('DACTE em Contingência - Impresso em decorrência de problemas técnicos.');
  let mensagem: string | null = null;
  if (texto(inf.ide?.tpAmb) === '2') {
    while (linhas.length < 6) linhas.push(''); // a ACBr completa 6 linhas para a tarja caber
    mensagem = nProt ? 'CT-e SEM VALOR FISCAL - AMBIENTE DE HOMOLOGAÇÃO' : 'CT-e NÃO ENVIADO, SEM VALOR FISCAL - HOMOLOGAÇÃO';
  } else if (cStat > 0) {
    if (cStat === 101 || cancelado) mensagem = 'CT-e CANCELADO';
    if (cStat === 110) mensagem = 'CT-e DENEGADO';
  } else if (!nProt) {
    mensagem = 'CT-e NÃO ENVIADO, SEM VALOR FISCAL';
  }
  return { linhas, mensagem };
}

function tomador(toma: No) {
  const e = toma?.enderToma ?? {};
  return {
    nome: texto(toma?.xNome),
    // Literal da ACBr: o separador sai mesmo sem complemento.
    endereco: `${texto(e.xLgr)}, ${texto(e.nro)} - ${texto(e.xCpl)} - ${texto(e.xBairro)}`,
    cep: cep(e.CEP),
    municipio: `${texto(e.xMun)} - ${texto(e.UF)}`,
    documento: cnpjCpf(toma?.CNPJ ?? toma?.CPF),
    pais: texto(e.xPais),
    ie: texto(toma?.IE),
    fone: formatarFone(toma?.fone),
  };
}

// Com TAF ou registro estadual no proprietário o veículo é de terceiro e os
// dados vêm dele; senão, do rodoOS e do emitente. CNPJ sem máscara (ACBr).
function modal(inf: No) {
  const rodoOS = inf.infCTeNorm?.infModal?.rodoOS ?? {};
  const veic = rodoOS.veic ?? {};
  const prop = veic.prop ?? {};
  const terceiro = texto(prop.TAF) !== '' || texto(prop.NroRegEstadual) !== '';
  return {
    taf: texto(terceiro ? prop.TAF : rodoOS.TAF),
    registroEstadual: texto(terceiro ? prop.NroRegEstadual : rodoOS.NroRegEstadual),
    placa: texto(veic.placa),
    renavam: texto(veic.RENAVAM),
    documento: texto(terceiro ? prop.CNPJ ?? prop.CPF : inf.emit?.CNPJ ?? inf.emit?.CPF),
  };
}

// rlb_Cte_Anulado_Substituido: número (posições 26-34 da chave) e chave.
function substituicao(inf: No, tpCTe: number) {
  const linha = (chave: No) => `${texto(chave).slice(25, 34).padEnd(17, ' ')}${formatarChave(chave)}`;
  const titulo = (sufixo: string) => `${'NÚMERO'.padEnd(24, ' ')}CHAVE  CT-E OS  ${sufixo}`;
  // A ACBr imprime "ANUALADO" (erro de digitação no fonte).
  if (tpCTe === 2) return { titulo: titulo('ANULADO'), linha: linha(inf.infCteAnu?.chCte ?? inf.infCteAnu?.chCTe), anulacao: null };
  const sub = inf.infCTeNorm?.infCteSub ?? {};
  return {
    titulo: titulo('SUBSTITUÍDO'),
    linha: linha(sub.chCte ?? sub.chCTe),
    anulacao: { titulo: titulo('DE ANULAÇÃO'), linha: linha(sub.refCteAnu) },
  };
}

function usoExclusivo(inf: No) {
  const campo = (o: No) => `${quebraLinhas(o?.$?.xCampo)}: ${quebraLinhas(o?.xTexto)}`;
  const fisco: string[] = [];
  const infAdFisco = quebraLinhas(inf.imp?.infAdFisco);
  if (infAdFisco.trim()) fisco.push(infAdFisco);
  fisco.push(...comoArray(inf.compl?.ObsFisco).map(campo));
  return { emissor: comoArray(inf.compl?.ObsCont).map(campo), fisco };
}

export type DadosDACTE = ReturnType<typeof montarDados>;

/** Modelo já formatado que o layout desenha. Exportado para teste. */
export function montarDados(xml: string, opcoes: OpcoesDACTE = {}) {
  const { inf, supl, prot } = lerXml(xml);
  const ide = inf.ide ?? {};
  const emit = inf.emit ?? {};
  const vPrest = inf.vPrest ?? {};
  const fed = inf.imp?.infTribFed ?? {};
  const servico = inf.infCTeNorm?.infServico ?? {};
  const chave = soNumeros(inf.$?.Id);
  const tpCTe = inteiro(ide.tpCTe);
  const chaves = comoArray(inf.infCteComp).map((c) => texto(c.chCTe ?? c.chCte));

  return {
    // Canhoto só no normal e no complemento.
    recibo: tpCTe === 0 || tpCTe === 1
      ? {
        declaracao: 'DECLARO QUE RECEBI OS VOLUMES DESTE CONHECIMENTO EM PERFEITO ESTADO PELO QUE DOU POR CUMPRIDO O PRESENTE CONTRATO DE TRANSPORTE',
        modelo: 'CT-E OS',
        numero: formatarNumero(ide.nCT),
        serie: String(inteiro(ide.serie)),
      }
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
      cfop: `${String(inteiro(ide.CFOP)).padStart(4, '0')} - ${texto(ide.natOp)}`,
      suframa: '',
    },
    protocolo: protocolo(inf, prot),
    qrCode: texto(supl.qrCodCTe).trim() || null,
    prestacao: {
      origem: `${texto(ide.xMunIni)} - ${texto(ide.UFIni)} - ${String(inteiro(ide.cMunIni)).padStart(3, '0')}`,
      destino: `${texto(ide.xMunFim)} - ${texto(ide.UFFim)} - ${String(inteiro(ide.cMunFim)).padStart(3, '0')}`,
      percurso: comoArray(ide.infPercurso).map((p) => texto(p.UFPer)).join(' - '),
    },
    tomador: tomador(inf.toma),
    complemento: tpCTe === 1 ? { coluna1: chaves.filter((_, i) => i % 2 === 0), coluna2: chaves.filter((_, i) => i % 2 === 1) } : null,
    servico: {
      quantidade: numero(servico.infQ?.qCarga) === 0 ? '' : valor(servico.infQ.qCarga, 4),
      descricao: texto(servico.xDescServ),
    },
    valores: {
      componentes: comoArray(vPrest.Comp).map((c) => ({ nome: texto(c.xNome), valor: valor(c.vComp) })),
      totalServico: valor(vPrest.vTPrest),
      totalReceber: valor(vPrest.vRec),
      ...icms(inf.imp?.ICMS),
      pis: valor(fed.vPIS),
      cofins: valor(fed.vCOFINS),
      ir: valor(fed.vIR),
      inss: valor(fed.vINSS),
      csll: valor(fed.vCSLL),
    },
    substituicao: tpCTe === 2 || tpCTe === 3 ? substituicao(inf, tpCTe) : null,
    observacao: observacao(inf, prot, Boolean(opcoes.cancelado)),
    seguros: comoArray(inf.infCTeNorm?.seg).map((s) => ({
      responsavel: RESPONSAVEIS_SEGURO[inteiro(s.respSeg)] ?? '',
      seguradora: texto(s.xSeg),
      apolice: texto(s.nApol),
    })),
    // rlb_10 só no CT-e normal do modal rodoviário.
    modal: tpCTe === 0 && texto(ide.modal) === '01' ? modal(inf) : null,
    usoExclusivo: usoExclusivo(inf),
    sistema: opcoes.sistema ?? '',
  };
}

/** PDF do DACTE OS (A4 retrato) a partir do `cteOSProc` ou do `CTeOS` assinado. Roda numa worker thread. */
export function gerarDACTE(xml: string, opcoes: OpcoesDACTE = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharDACTE', [xml, opcoes]);
}

/** O mesmo que `gerarDACTE`, na thread atual. É o que a worker thread roda. */
export function desenharDACTE(xml: string, opcoes: OpcoesDACTE = {}): Promise<Buffer> {
  return gerarPdf(documentoDACTE(montarDados(xml, opcoes)));
}
