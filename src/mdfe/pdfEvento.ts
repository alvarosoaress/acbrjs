/**
 * PDF de evento do MDF-e, porte do TfrmMDFeDAEventoRLRetrato do ACBr (Fortes Report). Dados e desenho no
 * mesmo arquivo, como o do CT-e (copiado e adaptado: o MDF-e não importa do CT-e). Coordenadas em px do .dfm.
 */
import { MARGEM_PAGINA } from './damdfe.ts';
import { MARGEM_DIREITA, MARGEM_ESQUERDA } from './damdfeLayout.ts';
import { ErroDFe } from '../comum/erros.ts';
import {
  ESPESSURA, TIMES, banda, caixa, codigoBarras, fonte, gerarPdf, horizontal, larguraTexto, paraWinAnsi, pt, quebrarTexto, rotulo, texto, vertical,
  type Elemento, type No,
} from '../comum/pdf.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, formatarNumero, inteiro, lerRaiz, soNumeros,
  texto as txt, type No as NoXml,
} from '../comum/pdfDados.ts';
import { naThread } from '../comum/threads.ts';

export interface OpcoesPDFEvento {
  /** Texto do rodapé, à direita. Sem ele, nada é impresso. */
  sistema?: string;
  /** `mdfeProc` ou o `MDFe`: com ele saem os quadros do documento e do emitente. */
  mdfe?: string;
}

/* ------------------------- XML -> modelo do PDF ------------------------- */

/** rlb_01_Titulo (linha 1), rlb_05_Evento (título do quadro) e as linhas 2 e 3 do título, por tpEvento. */
const TITULOS: Record<string, { titulo: string; curto: string; linha2: string; linha3: string }> = {
  110111: {
    titulo: 'CANCELAMENTO', curto: 'CANCELAMENTO',
    linha2: 'Não possui valor fiscal, simples representação do Cancelamento indicado abaixo.',
    linha3: 'CONSULTE A AUTENTICIDADE DO CANCELAMENTO NO SITE DA SEFAZ AUTORIZADORA.',
  },
  110112: {
    titulo: 'ENCERRAMENTO', curto: 'ENCERRAMENTO',
    linha2: 'Não possui valor fiscal, simples representação do Encerramento indicado abaixo.',
    linha3: 'CONSULTE A AUTENTICIDADE DO ENCERRAMENTO NO SITE DA SEFAZ AUTORIZADORA.',
  },
  110114: {
    titulo: 'INCLUSÃO DE CONDUTOR', curto: 'INCLUSÃO DE CONDUTOR',
    linha2: 'Não possui valor fiscal, simples representação da Inclusão de Condutor indicada abaixo.',
    linha3: 'CONSULTE A AUTENTICIDADE DA INCLUSÃO DE CONDUTOR NO SITE DA SEFAZ AUTORIZADORA.',
  },
  110115: {
    titulo: 'INCLUSÃO DE DOCUMENTOS FISCAIS ELETRÔNICOS', curto: 'INCLUSÃO DE DF-e',
    linha2: 'Não possui valor fiscal, simples representação da Inclusão de DF-e indicada abaixo.',
    linha3: 'CONSULTE A AUTENTICIDADE DA INCLUSÃO DE DF-e NO SITE DA SEFAZ AUTORIZADORA.',
  },
  110116: {
    titulo: 'PAGAMENTO DA OPERAÇÃO DE TRANSPORTE', curto: 'PAGAMENTO DA OPERAÇÃO DE TRANSPORTE',
    linha2: 'Não possui valor fiscal, simples representação do Pagamento da Operação de Transporte indicada abaixo.',
    linha3: 'CONSULTE A AUTENTICIDADE DO PAGAMENTO DA OPERAÇÃO NO SITE DA SEFAZ AUTORIZADORA.',
  },
  110117: {
    titulo: 'CONFIRMAÇÃO DO SERVIÇO DE TRANSPORTE', curto: 'CONFIRMAÇÃO DO SERVIÇO DE TRANSPORTE',
    linha2: 'Não possui valor fiscal, simples representação da Confirmação do Serviço de Transp. indicada abaixo.',
    linha3: 'CONSULTE A AUTENTICIDADE DA CONFIRMAÇÃO DO SERVIÇO DE TRANSPORTE NO SITE DA SEFAZ AUTORIZADORA.',
  },
  // O ACBr chama o 110118 (alteração) de cancelamento do pagamento no título.
  110118: {
    titulo: 'CANCELAMENTO DO PAGAMENTO DA OPERAÇÃO DE TRANSPORTE', curto: 'CANCELAMENTO DO PAG. DA OPERAÇÃO DE TRANSP.',
    linha2: 'Não possui valor fiscal, simples representação do Cancelamento do Pag. da Operação de Transp. indicada abaixo.',
    linha3: 'CONSULTE A AUTENTICIDADE DO CANCELAMENTO DO PAG. DA OPERAÇÃO NO SITE DA SEFAZ AUTORIZADORA.',
  },
};

/** rlmDescricao: as linhas de cada evento, com os rótulos e os espaços do .pas. */
function descricao(tp: string, det: NoXml): string[] {
  switch (tp) {
    case '110111': return [`Protocolo do MDFe Cancelado: ${txt(det.nProt)}`, `Motivo do Cancelamento     : ${txt(det.xJust)}`];
    case '110112':
      return [
        `Protocolo do MDFe Encerrado: ${txt(det.nProt)}`, `Data do Encerramento       : ${dataHora(det.dtEnc, false)}`,
        `Código da UF               : ${txt(det.cUF)}`, `Código do Município        : ${txt(det.cMun)}`,
      ];
    case '110114': return ['Dados do Motorista', `CPF : ${txt(det.condutor?.CPF)}`, `Nome: ${txt(det.condutor?.xNome)}`];
    case '110115':
      return [
        `Chaves das NF-e - Local de Carregamento: ${txt(det.xMunCarrega)}`,
        ...comoArray(det.infDoc).map((d) => `${txt(d.chNFe)} - ${txt(d.xMunDescarga)}`),
      ];
    case '110116': return [`Protocolo do MDFe Pago: ${txt(det.nProt)}`];
    case '110118': return [`Protocolo de Alteração do MDFe Pago: ${txt(det.nProt)}`];
    default: return [`Protocolo de Confirmação do Serviço: ${txt(det.nProt)}`];
  }
}

function pessoa(emit: NoXml) {
  const e = emit.enderEmit ?? {};
  return {
    nome: txt(emit.xNome),
    documento: cnpjCpf(emit.CNPJ ?? emit.CPF),
    endereco: `${txt(e.xLgr)}, ${txt(e.nro)}`,
    bairro: txt(e.xBairro),
    cep: cep(e.CEP),
    municipio: `${txt(e.xMun)} - ${txt(e.UF)}`,
    fone: formatarFone(e.fone),
    ie: txt(emit.IE),
  };
}

/** O MDF-e do evento: modelo 58 e a mesma chave do `chMDFe` (o ACBr casa a chave e, sem par, imprime sem os quadros). */
function lerMDFe(xml: string, chaveEvento: string) {
  const raiz = lerRaiz(xml, 'XML do MDF-e inválido');
  const inf = (raiz.mdfeProc?.MDFe ?? raiz.MDFe)?.infMDFe;
  if (!inf || txt(inf.ide?.mod) !== '58') throw new ErroDFe('validacao', 'O XML em `mdfe` não é de um MDF-e modelo 58');
  if (soNumeros(inf.$?.Id) !== chaveEvento) throw new ErroDFe('validacao', 'O MDF-e em `mdfe` não é o do evento (chaves diferentes)');
  return inf;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export type DadosEvento = ReturnType<typeof montarDadosEvento>;

/**
 * Modelo já formatado que o layout desenha. Aceita `procEventoMDFe` ou `eventoMDFe` sem retorno (status e protocolo
 * saem em branco). Só os 7 eventos do contribuinte: outro `tpEvento` lança `ErroDFe` (o ACBr gera um PDF sem título).
 * `agora` é a hora da impressão. Exportado para teste.
 */
export function montarDadosEvento(xmlEvento: string, opcoes: OpcoesPDFEvento = {}, agora = new Date()) {
  const raiz = lerRaiz(xmlEvento, 'XML do evento inválido');
  const proc = raiz.procEventoMDFe;
  const inf = (proc?.eventoMDFe ?? raiz.eventoMDFe)?.infEvento;
  if (!inf || typeof inf !== 'object') throw new ErroDFe('validacao', 'O XML não é de um evento do MDF-e');
  const tp = txt(inf.tpEvento);
  const titulos = Object.hasOwn(TITULOS, tp) ? TITULOS[tp] : undefined;
  if (!titulos) throw new ErroDFe('validacao', `O PDF de evento do MDF-e imprime só os 7 eventos do contribuinte, não o ${tp}`);
  const ret = proc?.retEventoMDFe?.infEvento ?? {};
  // detEvento traz um grupo só (evCancMDFe, evEncMDFe…).
  const det: NoXml = Object.entries(inf.detEvento ?? {}).find(([k]) => k !== '$' && k !== '_')?.[1] ?? {};
  const cStat = inteiro(ret.cStat);
  const mdfe = opcoes.mdfe ? lerMDFe(opcoes.mdfe, soNumeros(inf.chMDFe)) : null;
  const chave = mdfe ? soNumeros(mdfe.$?.Id) : '';

  return {
    titulo: titulos.titulo,
    linha2: titulos.linha2,
    linha3: titulos.linha3,
    homologacao: txt(inf.tpAmb) === '2',
    documento: mdfe
      ? {
        modelo: String(inteiro(mdfe.ide?.mod)),
        serie: String(inteiro(mdfe.ide?.serie)),
        numero: formatarNumero(mdfe.ide?.nMDF),
        emissao: dataHora(mdfe.ide?.dhEmi),
        chave: formatarChave(chave),
        chaveNumerica: chave,
      }
      : null,
    emitente: mdfe ? pessoa(mdfe.emit ?? {}) : null,
    evento: {
      titulo: titulos.curto,
      orgao: String(inteiro(inf.cOrgao)),
      ambiente: { 1: 'PRODUÇÃO', 2: 'HOMOLOGAÇÃO - SEM VALOR FISCAL' }[txt(inf.tpAmb)] ?? '',
      emissao: dataHora(inf.dhEvento),
      tipo: tp,
      descricao: txt(det.descEvento),
      sequencia: String(inteiro(inf.nSeqEvento)),
      status: cStat ? `${cStat} - ${txt(ret.xMotivo)}` : '',
      protocolo: `${txt(ret.nProt)} ${dataHora(ret.dhRegEvento)}`.trim(),
    },
    descricao: descricao(tp, det),
    impressao: `DATA E HORA DA IMPRESSÃO: ${pad2(agora.getDate())}/${pad2(agora.getMonth() + 1)}/${agora.getFullYear()} ` +
      `${pad2(agora.getHours())}:${pad2(agora.getMinutes())}:${pad2(agora.getSeconds())}`,
    sistema: opcoes.sistema ?? '',
  };
}

/* ------------------------------- desenho ------------------------------- */

/** Lucida Console de 11 px no .dfm: 6,6 px por caractere, 110 em 732 px. */
export const COLUNAS_DESCRICAO = 110;
const LINHA = 13;

/** Quebra cada linha da descrição em `colunas` caracteres, na última palavra que cabe (o memo do .dfm não quebra palavras). */
export function linhasDaDescricao(linhas: string[], colunas = COLUNAS_DESCRICAO): string[] {
  return linhas.flatMap((linha) => {
    const saida: string[] = [];
    let resto = linha;
    while (resto.length > colunas) {
      const corte = resto.lastIndexOf(' ', colunas);
      const n = corte > 0 ? corte : colunas;
      saida.push(resto.slice(0, n));
      resto = resto.slice(corte > 0 ? n + 1 : n);
    }
    saida.push(resto);
    return saida;
  });
}

/** Texto de uma linha só: a letra diminui (até 6 px) até caber na caixa, em vez de sair dela. */
function ajustado(conteudo: string, largura: number, altura: number, negrito = false): number {
  let h = altura;
  while (h > 6 && larguraTexto(conteudo, h) * (negrito ? 1.08 : 1) > largura) h--;
  return h;
}

const valor = (x: number, y: number, largura: number, t: string, negrito = false, alinhamento: 'left' | 'center' = 'left') =>
  texto(x, y, largura, t, { altura: ajustado(t, largura - 2, 11, negrito), negrito, alinhamento });
const secao = (x: number, y: number, t: string) => texto(x, y, null, t, { altura: 11, negrito: true });
// Quadro com moldura e o título em faixa de 15 px (as bandas do .dfm).
const quadro = (altura: number, moldura: number, vetores: No[], elementos: (Elemento | null)[]) =>
  banda(altura, { bordas: null, vetores: [caixa(0, 0, 741, moldura), ...vetores], elementos });

/** Linha centralizada em toda a largura; a letra diminui se o texto passar (a linha 3 do 110117 passa de 741 px). */
const linhaTitulo = (y: number, t: string, altura: number, negrito = false) =>
  texto(0, y, 741, t, { altura: ajustado(t, 731, altura, negrito), negrito, alinhamento: 'center' });

function bandaTitulo(d: DadosEvento): No {
  return quadro(73, 67, [], [
    linhaTitulo(2, d.titulo, 16, true),
    linhaTitulo(24, d.linha2, 13),
    linhaTitulo(45, d.linha3, 13),
  ]);
}

function bandaDocumento(doc: NonNullable<DadosEvento['documento']>): No {
  return banda(90, {
    bordas: null,
    vetores: [
      caixa(0, 1, 741, 81), horizontal(15, 1, 741), horizontal(44, 1, 346),
      vertical(50, 15, 45), vertical(100, 15, 45), vertical(236, 15, 45), vertical(345, 15, 81),
      ...codigoBarras(347, 22, 386, 49, doc.chaveNumerica),
    ],
    elementos: [
      secao(6, 2, 'MANIFESTO ELETRÔNICO DE DOCUMENTOS FISCAIS- MDF-e'),
      rotulo(5, 19, 'MODELO', { largura: 32, alinhamento: 'center' }), valor(6, 27, 30, doc.modelo, true, 'center'),
      rotulo(59, 19, 'SÉRIE', { largura: 22, alinhamento: 'center' }), valor(56, 27, 28, doc.serie, true, 'center'),
      rotulo(112, 19, 'NÚMERO', { largura: 70, alinhamento: 'center' }),
      texto(104, 27, 128, doc.numero, { altura: 13, negrito: true, alinhamento: 'center' }),
      rotulo(246, 19, 'DATA E HORA DE EMISSÃO'), valor(246, 27, 98, doc.emissao, true),
      texto(6, 46, 100, 'Chave de acesso', { altura: 8, negrito: true }),
      texto(6, 60, 335, doc.chave, { altura: 11, negrito: true, alinhamento: 'center' }),
    ],
  });
}

function bandaEmitente(p: NonNullable<DadosEvento['emitente']>): No {
  return quadro(120, 113, [
    horizontal(15), horizontal(48, 1), horizontal(80, 1),
    vertical(604, 15, 48), vertical(448, 48, 113), vertical(665, 48, 80), vertical(620, 80, 113),
  ], [
    secao(6, 2, 'EMITENTE'),
    rotulo(4, 19, 'NOME / RAZÃO SOCIAL'), valor(4, 30, 596, p.nome),
    rotulo(608, 19, 'CNPJ'), valor(608, 30, 130, p.documento),
    rotulo(4, 52, 'ENDEREÇO'), valor(4, 62, 440, p.endereco),
    rotulo(452, 52, 'BAIRRO'), valor(452, 62, 210, p.bairro),
    rotulo(669, 52, 'CEP'), valor(669, 62, 70, p.cep),
    rotulo(4, 84, 'MUNICÍPIO'), valor(4, 94, 440, p.municipio),
    rotulo(452, 84, 'FONE / FAX'), valor(452, 94, 165, p.fone),
    rotulo(624, 84, 'INSCRIÇÃO ESTADUAL'), valor(624, 94, 115, p.ie),
  ]);
}

/** cStat - xMotivo: uma linha; se não couber, até 3 linhas com a letra menor (o xMotivo chega a 255 caracteres). */
function status(t: string): Elemento[] {
  if (larguraTexto(t, 11) <= 400) return [valor(4, 94, 402, t)];
  for (let h = 8; ; h -= 0.5) {
    const linhas = quebrarTexto(t, 398, h);
    if (linhas.length <= (h <= 6 ? 3 : 2) || h <= 4) return linhas.map((l, i) => texto(4, 92 + i * h * 1.12, 402, l, { altura: h }));
  }
}

function bandaEvento(d: DadosEvento): No {
  const e = d.evento;
  return quadro(120, 113, [
    horizontal(15), horizontal(48), horizontal(80),
    vertical(43, 15, 48), vertical(590, 15, 80), vertical(68, 48, 80), vertical(410, 80, 113),
  ], [
    secao(6, 2, e.titulo),
    rotulo(4, 18, 'ORGÃO'), valor(4, 28, 38, e.orgao, false, 'center'),
    rotulo(50, 18, 'AMBIENTE'), valor(50, 28, 536, e.ambiente, true),
    rotulo(598, 18, 'DATA E HORA DE EMISSÃO DO EVENTO'), valor(598, 28, 140, e.emissao),
    rotulo(4, 51, 'EVENTO'), texto(4, 62, 62, e.tipo, { altura: 11, alinhamento: 'center' }),
    rotulo(74, 51, 'DESCRIÇÃO DO EVENTO'), valor(74, 62, 512, e.descricao),
    rotulo(598, 50, 'SEQUÊNCIA DO EVENTO'), valor(598, 60, 140, e.sequencia),
    rotulo(4, 83, 'STATUS'), ...status(e.status),
    rotulo(414, 83, 'Nº PROTOCOLO'), texto(414, 96, 322, e.protocolo, { altura: 11, alinhamento: 'center' }),
  ]);
}

/**
 * rlb_06_Descricao. O memo do ACBr tem 78 px (6 linhas); aqui o quadro é uma tabela de uma linha por linha de
 * texto: cresce com a descrição e, se não couber na página, continua na seguinte com o título repetido. A
 * tarja cinza claro de homologação fica embaixo do texto, no começo do quadro (y 43).
 */
function quadroDescricao(linhas: string[], homologacao: boolean): No[] {
  const ultima = linhas.length + 1; // índice da última linha (0 é o título, 1 o vão de 4 px)
  // O quadro do Fortes tem pelo menos 105 px: sobra no fim da última linha.
  const sobra = Math.max(8, 105 - 19 - linhas.length * LINHA);
  const tabela = {
    table: {
      widths: [pt(741)],
      headerRows: 2,
      dontBreakRows: true,
      body: [
        // Lucida Console no .dfm: monoespaçada, para alinhar os dois-pontos dos rótulos.
        [{ text: 'DESCRIÇÃO', font: TIMES, bold: true, fontSize: fonte(11), margin: [pt(6), pt(2), 0, 0] }],
        // O memo do .dfm começa em y 19 e o traço em 15: vão de 4 px, que repete nas continuações.
        [{ text: ' ', fontSize: 1, lineHeight: 1, margin: [0, pt(3), 0, 0] }],
        ...linhas.map((l) => [{
          text: paraWinAnsi(l || ' '), font: 'Courier', fontSize: fonte(11), lineHeight: 1.5, preserveLeadingSpaces: true, noWrap: true, margin: [pt(5), 0, 0, 0],
        }]),
      ],
    },
    layout: {
      hLineWidth: (i: number, no: No) => (i === 0 || i === 1 || i === no.table.body.length ? ESPESSURA : 0),
      vLineWidth: () => ESPESSURA,
      hLineColor: () => '#000000',
      vLineColor: () => '#000000',
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: (i: number) => (i === ultima ? pt(sobra) : 0),
    },
  };
  // A tarja não ocupa linha: `relativePosition` a põe 43 px abaixo do topo do quadro.
  const tarja = homologacao
    ? [texto(11, 43, 718, 'AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL', { altura: 27, negrito: true, alinhamento: 'center', cor: '#D0D0D0' })]
    : [];
  return [...tarja.map((e) => ({ ...e.no, relativePosition: { x: pt(e.x), y: pt(e.y) } })), tabela];
}

/** docDefinition do pdfmake, bandas na ordem do Top no .dfm. O tomador e a correção nunca imprimem. */
export function documentoEvento(d: DadosEvento): No {
  const content = [
    bandaTitulo(d),
    d.documento && bandaDocumento(d.documento),
    d.emitente && bandaEmitente(d.emitente),
    bandaEvento(d),
    ...quadroDescricao(linhasDaDescricao(d.descricao), d.homologacao),
  ].filter(Boolean);
  // rlb_10_Sistema (AlignToBottom): no rodapé de toda página, 7 px abaixo do quadro, como o vão do .dfm.
  const rodape = () => ({
    stack: [texto(2, 0, 340, d.impressao, { altura: 9 }), texto(352, 0, 387, d.sistema, { altura: 9, alinhamento: 'right' })]
      .map((e) => ({ ...e.no, absolutePosition: { x: MARGEM_ESQUERDA + pt(e.x), y: pt(7) } })),
  });
  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [MARGEM_ESQUERDA, MARGEM_PAGINA, MARGEM_DIREITA, MARGEM_PAGINA + pt(26)],
    info: { title: `Evento ${d.evento.tipo}`, subject: d.titulo },
    defaultStyle: { font: TIMES, fontSize: fonte(9) },
    content,
    footer: rodape,
  };
}

/* ------------------------------ entradas ------------------------------ */

/** PDF de um evento do MDF-e (`procEventoMDFe` ou `eventoMDFe`). Roda numa worker thread. */
export function gerarPDFEvento(xmlEvento: string, opcoes: OpcoesPDFEvento = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharPDFEvento', [xmlEvento, opcoes]);
}

/** O mesmo que `gerarPDFEvento`, na thread atual. É o que a worker thread roda. */
export function desenharPDFEvento(xmlEvento: string, opcoes: OpcoesPDFEvento = {}): Promise<Buffer> {
  return gerarPdf(documentoEvento(montarDadosEvento(xmlEvento, opcoes)));
}
