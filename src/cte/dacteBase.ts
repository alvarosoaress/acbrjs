/**
 * O que os DACTE do CT-e (modelo 57) e do CT-e OS (67) repartem: as bandas comuns do
 * TfrmDACTeRLRetrato do ACBr (recibo, cabeçalho, complemento, valores, observações, uso
 * exclusivo, sistema, FOLHA n/total) e a leitura dos dados delas. Cada modelo monta o resto.
 */
import {
  HELVETICA, LARGURA_BANDA, MM, TIMES, ENTRELINHA, banda, celula, codigoBarras, fonte, horizontal, larguras,
  layoutMoldura, linha, paraWinAnsi, pt, qrCode, rotulo, semLinhaInterna, texto, vertical, type Elemento, type No,
} from '../comum/pdf.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, inteiro, quebraLinhas, texto as textoXml, valor,
  type normalizarLogo,
} from '../comum/pdfDados.ts';

/* ------------------------------ dados ------------------------------ */

export interface DadosRecibo { declaracao: string; modelo: string; numero: string; serie: string }
export interface DadosProtocolo { descricao: string; texto: string; exibeConsulta: boolean; barrasContingencia: string | null }
export interface DadosCabecalho {
  emitente: { nome: string; linhas: string[]; logo: ReturnType<typeof normalizarLogo> };
  ide: {
    modal: string; modelo: string; serie: string; numero: string; emissao: string; chave: string; chaveNumerica: string;
    tipoCte: string; tipoServico: string; suframa: string;
  };
  protocolo: DadosProtocolo;
  qrCode: string | null;
}
export interface DadosValores {
  componentes: { nome: string; valor: string }[];
  totalServico: string;
  totalReceber: string;
  situacaoTributaria: string;
  baseCalculo: string;
  aliquota: string;
  valorIcms: string;
  reducaoBase: string;
  // Tributos federais: só o OS imprime (rlpnlTributosFederais).
  pis?: string;
  cofins?: string;
  ir?: string;
  inss?: string;
  csll?: string;
}
export interface DadosObservacao { linhas: string[]; mensagem: string | null }
export interface DadosUsoExclusivo { emissor: string[]; fisco: string[] }
export interface DadosComplemento { coluna1: string[]; coluna2: string[] }
/** Título do cabeçalho: "DACTE" ou "DACTE OS" e a descrição embaixo. */
export interface TituloDACTE { sigla: string; descricao: string }

export const MODAIS: Record<string, string> = { '01': 'RODOVIÁRIO', '02': 'AÉREO', '03': 'AQUAVIÁRIO', '04': 'FERROVIÁRIO', '05': 'DUTOVIÁRIO', '06': 'MULTIMODAL' };
export const TIPOS_CTE: Record<number, string> = {
  0: 'NORMAL', 1: 'COMPLEMENTO', 2: 'ANULAÇÃO', 3: 'SUBSTITUTO', 5: 'CTe Simplificado', 6: 'CTe Simplificado Substituto',
};
export const AUTORIZADO = [100, 101, 110];
export const DECLARACAO_RECIBO = 'DECLARO QUE RECEBI OS VOLUMES DESTE CONHECIMENTO EM PERFEITO ESTADO PELO QUE DOU POR CUMPRIDO O PRESENTE CONTRATO DE TRANSPORTE';
const DESCRICAO_PROTOCOLO: Record<number, string> = {
  100: 'PROTOCOLO DE AUTORIZAÇÃO DE USO',
  101: 'PROTOCOLO DE HOMOLOGAÇÃO DE CANCELAMENTO',
  110: 'PROTOCOLO DE DENEGAÇÃO DE USO',
};
const CST_ICMS: Record<string, string> = {
  '00': '00 - TRIBUTAÇÃO NORMAL DO ICMS',
  '20': '20 - TRIBUTAÇÃO COM REDUÇÃO DE BC DO ICMS',
  '40': '40 - ICMS ISENÇÃO',
  '41': '41 - ICMS NÃO TRIBUTADO',
  '51': '51 - ICMS DIFERIDO',
  '60': '60 - ICMS COBRADO POR SUBSTITUIÇÃO TRIBUTÁRIA',
  '90': '90 - ICMS OUTROS',
};

/** Situação tributária e valores do grupo `imp/ICMS`. */
export function icms(grupo: No) {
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
  if (grupo.ICMS45) return { ...r, situacaoTributaria: CST_ICMS[textoXml(grupo.ICMS45.CST)] ?? '' };
  if (grupo.ICMS60) return g('vBCSTRet', 'pICMSSTRet', 'vICMSSTRet', null, CST_ICMS['60']!, grupo.ICMS60);
  if (grupo.ICMS90) return g('vBC', 'pICMS', 'vICMS', 'pRedBC', CST_ICMS['90']!, grupo.ICMS90);
  if (grupo.ICMSOutraUF) {
    return g('vBCOutraUF', 'pICMSOutraUF', 'vICMSOutraUF', 'pRedBCOutraUF',
      '90 - ICMS DEVIDO A UF DE ORIGEM DA PRESTACAO, QUANDO DIFERENTE DA UF DO EMITENTE', grupo.ICMSOutraUF);
  }
  if (grupo.ICMSSN) return { ...r, situacaoTributaria: '90 - SIMPLES NACIONAL' };
  return r;
}

export function linhasEmitente(emit: No): string[] {
  const e = emit.enderEmit ?? {};
  const nro = textoXml(e.nro);
  const linhas = [textoXml(e.xLgr) + (nro === '0' ? '' : `, ${nro}`)];
  if (textoXml(e.xCpl)) linhas.push(textoXml(e.xCpl));
  if (textoXml(e.xBairro)) linhas.push(textoXml(e.xBairro));
  linhas.push(
    `CEP: ${cep(e.CEP)} - ${textoXml(e.xMun)} - ${textoXml(e.UF)}`,
    `CNPJ: ${cnpjCpf(emit.CNPJ ?? emit.CPF)}`,
    `INSCRIÇÃO ESTADUAL: ${textoXml(emit.IE)}`,
    `TELEFONE: ${formatarFone(e.fone)}`,
  );
  return linhas;
}

/** Quadro do protocolo; com `chaveContingencia`, a chave de contingência e o Code 128 dela. */
export function protocolo(prot: No, chaveContingencia: string | null = null): DadosProtocolo {
  if (chaveContingencia) {
    return { descricao: 'DADOS DO CT-E', texto: formatarChave(chaveContingencia), exibeConsulta: false, barrasContingencia: chaveContingencia };
  }
  const cStat = inteiro(prot.cStat);
  return {
    descricao: DESCRICAO_PROTOCOLO[cStat] ?? 'N. PROTOCOLO',
    texto: `${textoXml(prot.nProt)}   ${dataHora(prot.dhRecbto)}`.trimEnd(),
    exibeConsulta: true,
    barrasContingencia: null,
  };
}

/**
 * rlb_09_ObsBeforePrint: `xObs`, os `avisos` (contingência, EPEC) e a tarja. Em homologação a tarja é
 * sempre a de homologação, mesmo cancelado.
 */
export function observacao(xObs: No, avisos: string[], tpAmb: string, prot: No, cancelado: boolean): DadosObservacao {
  const cStat = inteiro(prot.cStat);
  const nProt = textoXml(prot.nProt);
  const linhas = [...quebraLinhas(xObs).split('\n'), ...avisos];
  let mensagem: string | null = null;
  if (tpAmb === '2') {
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

/** rlb_16: `ObsCont` do emissor; `infAdFisco` e `ObsFisco` do fisco. */
export function usoExclusivo(inf: No): DadosUsoExclusivo {
  const campo = (o: No) => `${quebraLinhas(o?.$?.xCampo)}: ${quebraLinhas(o?.xTexto)}`;
  const fisco: string[] = [];
  const infAdFisco = quebraLinhas(inf.imp?.infAdFisco);
  if (infAdFisco.trim()) fisco.push(infAdFisco);
  fisco.push(...comoArray(inf.compl?.ObsFisco).map(campo));
  return { emissor: comoArray(inf.compl?.ObsCont).map(campo), fisco };
}

/* ------------------------------ bandas ------------------------------ */

// Margens da ACBr (TACBrDFeReport): 8 mm em cima e embaixo, 6 mm à esquerda.
export const MARGEM_SUPERIOR = 8 * MM;
export const MARGEM_ESQUERDA = 6 * MM;
export const MARGEM_DIREITA = 595.28 - MARGEM_ESQUERDA - pt(LARGURA_BANDA);
export const ALTURA_RECIBO = 72;
export const ALTURA_DIVISAO = 12;

export function bandaRecibo(recibo: DadosRecibo): No[] {
  const vetores = [horizontal(14), linha(1, 39, 202, 39), vertical(203, 14, 70), vertical(475, 14, 70), vertical(595, 14, 70), horizontal(70)];
  const elementos = [
    texto(6, 3, 732, recibo.declaracao, { altura: 8, alinhamento: 'center' }),
    texto(6, 16, 30, 'NOME'),
    texto(6, 44, 15, 'RG'),
    texto(207, 56, 262, 'ASSINATURA / CARIMBO', { altura: 8, alinhamento: 'center' }),
    texto(481, 19, 108, 'CHEGADA DATA/HORA', { altura: 7, alinhamento: 'center' }),
    texto(481, 27, 108, '__/__/__    __:__', { altura: 12, alinhamento: 'center', fonte: HELVETICA }),
    texto(481, 42, 108, 'SAÍDA DATA/HORA', { altura: 7, alinhamento: 'center' }),
    texto(481, 51, 108, '__/__/__    __:__', { altura: 12, alinhamento: 'center', fonte: HELVETICA }),
    texto(647, 19, null, recibo.modelo, { altura: 11, negrito: true }),
    texto(616, 37, 14, 'N.'),
    texto(636, 35, 100, recibo.numero, { altura: 13, negrito: true }),
    texto(600, 50, 30, 'SÉRIE:'),
    texto(636, 49, 50, recibo.serie, { altura: 11, negrito: true }),
  ];
  return [
    banda(ALTURA_RECIBO, { bordas: { esquerda: true, topo: true, direita: true, base: false }, vetores, elementos }),
    banda(ALTURA_DIVISAO, { bordas: null, vetores: [horizontal(8, 0, 741, true)] }),
  ];
}

// rliLogo: TRLImage com Center e Scaled na caixa [7,34,67,63].
function elementoLogo(logo: NonNullable<DadosCabecalho['emitente']['logo']>): Elemento {
  const fator = Math.min(67 / logo.largura, 63 / logo.altura);
  const largura = logo.largura * fator;
  const altura = logo.altura * fator;
  return { x: 7 + (67 - largura) / 2, y: 34 + (63 - altura) / 2, no: { image: logo.uri, width: pt(largura), height: pt(altura) } };
}

/**
 * rlb_02_Cabecalho. `inferior` é o canto de baixo à esquerda, até x 312, que muda por modelo:
 * no OS o CFOP; no 57 o indicador e as informações do CT-e globalizado.
 */
export function bandaCabecalho(dados: DadosCabecalho, titulo: TituloDACTE, inferior: { vetores?: No[]; elementos: Elemento[] }): No {
  const { emitente, ide, protocolo } = dados;
  const temQr = Boolean(dados.qrCode);
  // Sem QR Code a ACBr estica o código de barras e as linhas até a borda.
  const larguraBarras = temQr ? 375 : 419;
  const larguraVariavel = temQr ? 298 : 419;

  const vetores = [
    vertical(258, 0, 120), vertical(616, 0, 32), horizontal(32, 258),
    vertical(309, 32, 57), vertical(350, 32, 57), vertical(451, 32, 57), vertical(508, 32, 57), vertical(616, 32, 57),
    horizontal(57, 258),
    ...codigoBarras(259, 62, larguraBarras, 26, ide.chaveNumerica),
    horizontal(92, 257, temQr ? 637 : 684),
    horizontal(120, 0, temQr ? 638 : LARGURA_BANDA),
    vertical(120, 120, 154), vertical(235, 120, 154),
    horizontal(154),
    vertical(312, 154, 184),
  ];
  if (dados.qrCode) vetores.push(vertical(637, 57, 154), ...qrCode(639, 69, 98, 75, dados.qrCode));
  // RLBarcode1: a chave de contingência no lugar do texto de consulta.
  if (protocolo.barrasContingencia) vetores.push(...codigoBarras(240, 123, 392, 26, protocolo.barrasContingencia));
  vetores.push(...(inferior.vetores ?? []));

  const xDados = emitente.logo ? 79 : 7;
  const consulta = (y: number, t: string) =>
    protocolo.exibeConsulta ? texto(316, y, larguraVariavel, t, { altura: 9, negrito: true, alinhamento: 'center' }) : null;

  const elementos = [
    texto(7, 4, 246, emitente.nome, { altura: 11, negrito: true, alinhamento: 'center', quebra: true }),
    emitente.logo ? elementoLogo(emitente.logo) : null,
    texto(xDados, 27, emitente.logo ? 175 : 246, emitente.linhas, { altura: 8, quebra: true }),

    texto(258, 4, 357, titulo.sigla, { altura: 12, negrito: true, alinhamento: 'center' }),
    texto(260, 18, 355, titulo.descricao, { altura: 8, negrito: true, alinhamento: 'center' }),
    texto(640, 5, 76, 'MODAL', { altura: 11, negrito: true, alinhamento: 'center' }),
    texto(627, 18, 104, ide.modal, { altura: 11, negrito: true, alinhamento: 'center' }),

    rotulo(266, 34, 'MODELO', { largura: 32, alinhamento: 'center' }),
    texto(267, 42, 30, ide.modelo, { altura: 11, negrito: true, alinhamento: 'center' }),
    rotulo(312, 34, 'SÉRIE', { largura: 36, alinhamento: 'center' }),
    texto(312, 42, 36, ide.serie, { altura: 11, negrito: true, alinhamento: 'center' }),
    rotulo(360, 34, 'NÚMERO', { largura: 83, alinhamento: 'center' }),
    texto(361, 41, 88, ide.numero, { altura: 13, negrito: true }),
    // O número da folha sai no rodapé: só ali o pdfmake sabe o total.
    rotulo(465, 34, 'FOLHA', { largura: 26, alinhamento: 'center' }),
    rotulo(510, 34, 'DATA E HORA DE EMISSÃO', { largura: 105 }),
    texto(510, 42, 106, ide.emissao, { altura: 11, negrito: true }),
    rotulo(618, 34, 'INSC. SUFRAMA DO DESTINATÁRIO', { largura: 122 }),
    texto(618, 42, 120, ide.suframa, { altura: 9 }),

    texto(264, 93, 100, 'Chave de acesso', { altura: 8, negrito: true }),
    texto(264, 105, 372, ide.chave, { altura: 11, negrito: true }),

    rotulo(4, 127, 'TIPO DO CT-E'),
    texto(4, 137, 113, ide.tipoCte),
    rotulo(125, 127, 'TIPO DO SERVIÇO'),
    texto(125, 137, 106, ide.tipoServico),
    consulta(122, 'Consulta de autenticidade no portal nacional do CT-e, no site da Sefaz'),
    consulta(134, 'Autorizadora, ou em http://www.cte.fazenda.gov.br/portal'),

    ...inferior.elementos,
    rotulo(334, 156, protocolo.descricao, { negrito: true }),
    texto(336, 166, 402, protocolo.texto, { altura: 11, negrito: true, alinhamento: 'center' }),
  ];
  return banda(184, { vetores, elementos });
}

/** rlb_05_Complemento: as chaves dos CT-e complementados em duas colunas. */
export function bandaComplemento(complemento: DadosComplemento): No {
  return {
    table: {
      widths: larguras([372, 370]),
      heights: (i: number) => (i === 2 ? pt(52) : undefined),
      body: [
        [celula('CT-e COMPLEMENTADO', { altura: 9, alinhamento: 'center', colSpan: 2 }, [6, 3, 4, 1]), {}],
        [
          celula('CHAVE DO CT-E COMPLEMENTADO', { altura: 7 }, [5, 2, 3, 0]),
          celula('CHAVE DO CT-E COMPLEMENTADO', { altura: 7 }, [5, 2, 3, 0]),
        ],
        [celula(complemento.coluna1, {}, [5, 1, 3, 2]), celula(complemento.coluna2, {}, [5, 1, 3, 2])],
      ],
    },
    layout: semLinhaInterna([2]),
  };
}

/** rlb_06_ValorPrestacao: 144 px com os tributos federais (OS), 117 sem (57). */
export function bandaValores(valores: DadosValores): No {
  const federais = valores.pis !== undefined;
  const altura = federais ? 144 : 117;
  const baseImposto = Math.min(119, altura);
  // Até 12 componentes em 3 colunas, alternados como na ACBr (0,3,6,9...).
  const colunas: { nome: string; valor: string }[][] = [[], [], []];
  valores.componentes.slice(0, 12).forEach((c, i) => colunas[i % 3]!.push(c));
  const nomes = (i: number) => colunas[i]!.map((c) => c.nome);
  const vals = (i: number) => colunas[i]!.map((c) => c.valor);
  const valor = (x: number, y: number, largura: number, t: string) => texto(x, y, largura, t, { negrito: true, alinhamento: 'right' });

  const vetores = [
    horizontal(16), vertical(186, 16, 78), vertical(372, 16, 78), vertical(556, 16, 78),
    horizontal(47, 557), horizontal(78), horizontal(93),
    vertical(346, 93, baseImposto), vertical(448, 93, baseImposto), vertical(500, 93, baseImposto), vertical(650, 93, baseImposto),
  ];
  if (federais) vetores.push(horizontal(119), vertical(152, 119, 144), vertical(302, 119, 144), vertical(449, 119, 144), vertical(587, 119, 144));
  const elementos = [
    texto(6, 3, 732, 'COMPONENTES DO VALOR DA PRESTAÇÃO DE SERVIÇO', { altura: 9, alinhamento: 'center' }),
    rotulo(5, 19, 'NOME'), rotulo(156, 19, 'VALOR'),
    rotulo(190, 19, 'NOME'), rotulo(342, 19, 'VALOR'),
    rotulo(377, 19, 'NOME'), rotulo(528, 19, 'VALOR'),
    texto(5, 28, 96, nomes(0)), texto(104, 28, 78, vals(0), { alinhamento: 'right' }),
    texto(190, 28, 96, nomes(1)), texto(290, 28, 78, vals(1), { alinhamento: 'right' }),
    texto(377, 28, 96, nomes(2)), texto(476, 28, 78, vals(2), { alinhamento: 'right' }),

    rotulo(560, 19, 'VALOR TOTAL DO SERVIÇO'),
    texto(570, 29, 164, valores.totalServico, { altura: 11, negrito: true, alinhamento: 'right' }),
    rotulo(560, 49, 'VALOR A RECEBER'),
    texto(570, 61, 164, valores.totalReceber, { altura: 11, negrito: true, alinhamento: 'right' }),

    texto(8, 79, 728, 'INFORMAÇÕES RELATIVAS AO IMPOSTO', { altura: 9, alinhamento: 'center' }),
    rotulo(3, 95, 'SITUAÇÃO TRIBUTÁRIA'), texto(3, 102, 340, valores.situacaoTributaria),
    rotulo(350, 95, 'BASE DE CÁLCULO'), valor(350, 102, 95, valores.baseCalculo),
    rotulo(454, 95, 'ALÍQ. ICMS'), valor(454, 102, 41, valores.aliquota),
    rotulo(504, 95, 'VALOR ICMS'), valor(504, 102, 79, valores.valorIcms),
    rotulo(654, 95, '% RED.BC.CALC.'), valor(654, 102, 57, valores.reducaoBase),
  ];
  if (federais) {
    elementos.push(
      rotulo(58, 121, 'VALOR DO PIS'), valor(36, 129, 95, valores.pis!),
      rotulo(212, 121, 'VALOR COFINS'), valor(190, 129, 95, valores.cofins ?? ''),
      rotulo(320, 121, 'VALOR DO IMPOSTO DE RENDA'), valor(339, 129, 95, valores.ir ?? ''),
      rotulo(499, 121, 'VALOR DO INSS'), valor(477, 129, 95, valores.inss ?? ''),
      rotulo(651, 121, 'VALOR DO CSLL'), valor(629, 129, 95, valores.csll ?? ''),
    );
  }
  return banda(altura, { vetores, elementos });
}

// A tarja cinza é desenhada antes do texto, que fica legível por cima. No
// .dfm ela fica em y 8 e cruza o título; aqui desce para o corpo (y 26).
export function bandaObservacoes(obs: DadosObservacao): No {
  const corpo: No = {
    stack: [{
      text: paraWinAnsi(obs.linhas.join('\n')),
      font: TIMES,
      fontSize: fonte(8),
      lineHeight: ENTRELINHA.Times,
      preserveLeadingSpaces: true,
      margin: [pt(5), pt(1), pt(5), pt(4)],
    }],
  };
  if (obs.mensagem) {
    corpo.stack.unshift({
      columns: [{ width: '*', text: paraWinAnsi(obs.mensagem), font: TIMES, fontSize: fonte(24), bold: true, color: '#808080', alignment: 'center' }],
      relativePosition: { x: 0, y: pt(26) - pt(18) },
    });
  }
  return {
    table: {
      widths: larguras([742]),
      heights: (i: number) => (i === 1 ? pt(obs.mensagem ? 50 : 20) : undefined),
      body: [[celula('OBSERVAÇÕES', { altura: 9, alinhamento: 'center' }, [6, 4, 4, 1])], [corpo]],
    },
    layout: layoutMoldura,
  };
}

export function bandaUsoExclusivo(exclusivo: DadosUsoExclusivo): No {
  return {
    table: {
      widths: larguras([500, 242]),
      heights: (i: number) => (i === 1 ? pt(52) : undefined),
      body: [
        [
          celula('USO EXCLUSIVO DO EMISSOR DO CT-E', { altura: 9, alinhamento: 'center' }, [3, 3, 3, 1]),
          celula('RESERVADO AO FISCO', { altura: 9, alinhamento: 'center' }, [3, 3, 3, 1]),
        ],
        [celula(exclusivo.emissor, {}, [5, 1, 3, 2]), celula(exclusivo.fisco, {}, [8, 1, 3, 2])],
      ],
    },
    layout: layoutMoldura,
  };
}

/** rlb_17_Sistema: o nome do sistema à direita. */
export const bandaSistema = (sistema: string): No =>
  banda(16, { bordas: null, elementos: [texto(352, 0, 387, sistema, { alinhamento: 'right' })] });

/**
 * `footer` do pdfmake com o "FOLHA n/total": só o rodapé conhece o total de páginas. `topo` é o topo do
 * cabeçalho na 1ª página; `topoDemais`, nas outras (sem ele, a folha só sai na 1ª). O pdfmake desloca o
 * rodapé para a base da página; o y desconta isso.
 */
export function rodapeFolha(topo: number, topoDemais?: number) {
  return (pagina: number, total: number, tamanho: { height: number }) => {
    const y = pagina === 1 ? topo : topoDemais;
    if (y === undefined) return null;
    return {
      columns: [{ width: pt(38), text: `${pagina}/${total}`, font: TIMES, fontSize: fonte(11), bold: true, alignment: 'center' }],
      absolutePosition: { x: MARGEM_ESQUERDA + pt(459), y: y + pt(42) - (tamanho.height - MARGEM_SUPERIOR) },
    };
  };
}

/** docDefinition do pdfmake com as margens, o título e as fontes do DACTE. */
export function documentoBase(numero: string, dataEmissao: string, content: No[], footer: No): No {
  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [MARGEM_ESQUERDA, MARGEM_SUPERIOR, MARGEM_DIREITA, MARGEM_SUPERIOR],
    info: {
      title: `DACTE - Conhecimento nº ${numero}`,
      keywords: `Número:${numero}; Data de emissão: ${dataEmissao}`,
    },
    defaultStyle: { font: TIMES, fontSize: fonte(9) },
    content,
    footer,
  };
}
