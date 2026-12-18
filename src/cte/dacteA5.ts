/**
 * DACTE A5 do CT-e modelo 57: página de 210 x 148 mm em paisagem, porte do TfrmDACTeRLRetratoA5 do ACBr (Fortes).
 * Os dados são os do A4 (`montarDados`, com o grupo `a5`); coordenadas em px do .dfm.
 *
 * As bandas têm altura fixa, então a paginação é calculada aqui: cada página começa com o cabeçalho
 * (rlb_02 não tem PrintIt), a banda que não cabe passa para a página seguinte e cada página leva no
 * máximo 3 registros de documentos. Com o total conhecido, a FOLHA sai no próprio cabeçalho.
 */
import type { DadosDACTE57, DocumentoA5 } from './dacte.ts';
import { TEXTO_RECIBO_AEREO, bandaModalAereo } from './dacteLayout.ts';
import { DECLARACAO_RECIBO, MARGEM_SUPERIOR, bandaSistema, documentoBase } from './dacteBase.ts';
import {
  HELVETICA, MM, banda, codigoBarras, horizontal, pt, rotulo, texto, vertical, type Elemento, type No,
} from '../comum/pdf.ts';

const TITULO = 'Documento Auxiliar do Conhecimento de Transporte Eletrônico';
/** Registros de dois documentos por página (`Linhas > 3` em rlb_08_ItensAfterPrint, como o plano lê). */
export const REGISTROS_A5 = 3;
const LARGURA_PAGINA = 210 * MM;
const ALTURA_PAGINA = 148 * MM;
// Altura útil em px, com 1 px de folga para o arredondamento do pdfmake.
const CAPACIDADE = (ALTURA_PAGINA - 2 * MARGEM_SUPERIOR) / 0.75 - 1;
const LINHA = 12;
const memo = (x: number, y: number, largura: number, linhas: string[], alinhamento: 'left' | 'right' = 'left') =>
  linhas.map((l, i) => texto(x, y + i * LINHA, largura, l, { alinhamento }));

/* ------------------------------ bandas ------------------------------ */

// rlb_01_Recibo (56 px): só no CT-e normal, fora do aéreo.
function bandaRecibo(d: DadosDACTE57): No {
  const data = (y: number) => texto(480, y, 108, '__/__/__    __:__', { altura: 12, alinhamento: 'center', fonte: HELVETICA });
  return banda(56, {
    vetores: [horizontal(14), horizontal(32, 1, 202), vertical(202, 14, 56), vertical(473, 14, 56), vertical(593, 14, 56)],
    elementos: [
      texto(6, 1, 732, DECLARACAO_RECIBO, { alinhamento: 'center' }),
      texto(6, 18, 30, 'NOME'), texto(6, 37, 19, 'RG'),
      texto(207, 42, 262, 'ASSINATURA / CARIMBO', { alinhamento: 'center' }),
      rotulo(480, 15, 'CHEGADA DATA/HORA', { largura: 108, alinhamento: 'center' }), data(20),
      rotulo(480, 35, 'SAÍDA DATA/HORA', { largura: 108, alinhamento: 'center' }), data(40),
      texto(647, 15, null, 'CT-E', { altura: 11, negrito: true }),
      texto(605, 27, 30, 'No'), texto(638, 27, 86, d.ide.numero, { altura: 13, negrito: true, alinhamento: 'right' }),
      texto(605, 41, 30, 'SÉRIE:'), texto(655, 41, 50, d.a5.serie, { altura: 11, negrito: true, alinhamento: 'center' }),
    ],
  });
}

// rlb_01_Recibo_Aereo (146 px).
function bandaReciboAereo(): No {
  const campos = (x: number) => [texto(x, 80, 30, 'NOME'), texto(x, 109, 30, 'RG')];
  return banda(146, {
    vetores: [horizontal(15), horizontal(66), horizontal(77), vertical(367, 66, 146)],
    elementos: [
      texto(6, 2, 730, DECLARACAO_RECIBO, { alinhamento: 'center' }),
      texto(6, 17, 730, TEXTO_RECIBO_AEREO, { quebra: true }),
      rotulo(121, 68, 'EXPEDIDOR / REMETENTE'), rotulo(508, 68, 'DESTINATÁRIO / RECEBEDOR'),
      ...campos(6), ...campos(374),
      texto(206, 80, 80, 'DATA / HORA'), texto(206, 109, 80, 'ASSINATURA'),
      texto(574, 80, 80, 'DATA / HORA'), texto(574, 109, 80, 'ASSINATURA'),
    ],
  });
}

// rliLogo: TRLImage com Center e Scaled na caixa [7,34,94,62].
function elementoLogo(logo: NonNullable<DadosDACTE57['emitente']['logo']>): Elemento {
  const fator = Math.min(94 / logo.largura, 62 / logo.altura);
  const [largura, altura] = [logo.largura * fator, logo.altura * fator];
  return { x: 7 + (94 - largura) / 2, y: 34 + (62 - altura) / 2, no: { image: logo.uri, width: pt(largura), height: pt(altura) } };
}

// rlb_02_Cabecalho (148 px), em toda página. Sem QR Code e sem as barras da contingência (RLBarcode1 desligado no fim).
function bandaCabecalho(d: DadosDACTE57, folha: string): No {
  const { emitente, ide, protocolo } = d;
  return banda(148, {
    vetores: [
      vertical(332, 0, 148), vertical(627, 0, 30), horizontal(29, 332),
      vertical(366, 29, 55), vertical(390, 29, 55), vertical(464, 29, 55), vertical(508, 29, 55), vertical(614, 29, 57),
      horizontal(54, 332), horizontal(88, 332), horizontal(114),
      vertical(105, 114, 148), vertical(209, 114, 148),
      ...codigoBarras(337, 58, 398, 28, ide.chaveNumerica),
    ],
    elementos: [
      texto(7, 1, 322, emitente.nome, { altura: 11, negrito: true, alinhamento: 'center', quebra: true }),
      emitente.logo ? elementoLogo(emitente.logo) : null,
      texto(emitente.logo ? 113 : 7, 26, emitente.logo ? 216 : 322, emitente.linhas, { quebra: true }),
      texto(371, 1, 218, 'DACTE', { altura: 12, negrito: true, alinhamento: 'center' }),
      texto(344, 16, 278, TITULO, { altura: 8, negrito: true, alinhamento: 'center' }),
      texto(640, 1, 76, 'MODAL', { altura: 11, negrito: true, alinhamento: 'center' }),
      texto(633, 16, 96, ide.modal, { altura: 11, negrito: true, alinhamento: 'center' }),
      rotulo(333, 30, 'MODELO', { largura: 32, alinhamento: 'center' }),
      texto(334, 38, 30, ide.modelo, { altura: 11, negrito: true, alinhamento: 'center' }),
      rotulo(367, 30, 'SÉRIE', { largura: 22, alinhamento: 'center' }),
      texto(366, 38, 24, d.a5.serie, { altura: 11, negrito: true, alinhamento: 'center' }),
      rotulo(392, 30, 'NÚMERO', { largura: 70, alinhamento: 'center' }),
      texto(392, 38, 70, ide.numero, { altura: 11, negrito: true, alinhamento: 'center' }),
      rotulo(466, 30, 'FOLHA', { largura: 42, alinhamento: 'center' }),
      texto(466, 38, 42, folha, { altura: 11, negrito: true, alinhamento: 'center' }),
      rotulo(510, 30, 'DATA E HORA DE EMISSÃO', { largura: 95 }),
      texto(510, 38, 104, ide.emissao, { altura: 11, negrito: true }),
      rotulo(616, 30, 'INSC. SUFRAMA DO DESTINATÁRIO', { largura: 120 }),
      texto(616, 38, 120, ide.suframa),
      texto(334, 90, 100, 'Chave de acesso', { altura: 8, negrito: true }),
      texto(336, 100, 402, ide.chave, { altura: 11, negrito: true, alinhamento: 'center' }),
      rotulo(4, 116, 'TIPO DO CT-E'), texto(4, 124, 99, ide.tipoCte),
      rotulo(107, 116, 'TIPO DO SERVIÇO'), texto(107, 124, 100, ide.tipoServico),
      rotulo(212, 117, 'TOMADOR DO SERVIÇO'), texto(212, 126, 118, d.a5.tomadorServico),
      rotulo(334, 117, protocolo.descricao, { negrito: true }),
      texto(336, 126, 402, protocolo.texto, { altura: 11, negrito: true, alinhamento: 'center' }),
    ],
  });
}

type Participante = DadosDACTE57['remetente'];

// rlb_03_DadosDACTe (81 px): natureza, origem, destino, remetente e destinatário.
function bandaDados(d: DadosDACTE57): No {
  const parte = (x: number, xValor: number, largura: number, titulo: string, p: Participante, direita: boolean) => [
    rotulo(x, 25, titulo), texto(xValor, 25, largura, p.nome),
    rotulo(x, 33, 'ENDEREÇO'), texto(xValor, 33, largura, p.endereco1), texto(xValor, 41, largura, p.endereco2),
    rotulo(x, 49, 'MUNICÍPIO'), texto(xValor, 49, direita ? 225 : 234, p.municipio),
    rotulo(direita ? 660 : 284, 49, 'CEP'), texto(direita ? 677 : 301, 49, direita ? 57 : 64, p.cep),
    rotulo(x, 58, 'CNPJ/CPF'), texto(xValor, 58, direita ? 115 : 124, p.documento),
    rotulo(direita ? 551 : 174, 58, 'INSCRIÇÃO ESTADUAL'), texto(direita ? 632 : 256, 58, direita ? 102 : 109, p.ie),
    rotulo(x, 67, 'PAIS'), texto(xValor, 67, direita ? 203 : 209, p.pais),
    rotulo(direita ? 640 : 262, 68, 'FONE'), texto(direita ? 664 : 288, 67, direita ? 70 : 77, p.fone),
  ];
  return banda(81, {
    vetores: [horizontal(24), vertical(332, 0, 24), vertical(536, 0, 24), vertical(370, 24, 81)],
    elementos: [
      rotulo(4, 1, 'CFOP - NATUREZA DA OPERAÇÃO'), texto(4, 9, 325, d.natureza),
      rotulo(336, 1, 'ORIGEM DA PRESTAÇÃO'), texto(336, 9, 195, d.origem),
      rotulo(542, 1, 'DESTINO DA PRESTAÇÃO'), texto(542, 9, 195, d.destino),
      ...parte(4, 48, 318, 'REMETENTE', d.remetente, false),
      ...parte(374, 432, 303, 'DESTINATÁRIO', d.destinatario, true),
    ],
  });
}

// rlb_03_DadosRedespachoExpedidor (65 px): expedidor e recebedor, só com um dos dois.
function bandaRedespacho(d: DadosDACTE57): No {
  const parte = (x: number, xValor: number, p: Participante, direita: boolean) => [
    texto(xValor, 1, direita ? 307 : 318, p.nome),
    rotulo(x, 9, 'ENDEREÇO'), texto(xValor, 9, 307, p.endereco1), texto(xValor, 19, 307, p.endereco2),
    rotulo(x, 32, 'MUNICÍPIO'), texto(xValor, 29, 234, p.municipio),
    rotulo(direita ? 652 : 284, 29, 'CEP'), texto(direita ? 669 : 301, 27, 64, p.cep),
    rotulo(x, 40, 'CNPJ/CPF'), texto(xValor, 39, 124, p.documento),
    rotulo(direita ? 558 : 174, 40, 'INSCRIÇÃO ESTADUAL'), texto(direita ? 640 : 256, 37, direita ? 97 : 109, p.ie),
    rotulo(x, 51, 'PAIS'), texto(xValor, 49, 200, p.pais),
    rotulo(direita ? 646 : 262, 52, 'FONE'), texto(direita ? 670 : 286, 50, direita ? 68 : 77, p.fone),
  ];
  return banda(65, {
    vetores: [vertical(370, 0, 65)],
    elementos: [
      rotulo(4, 1, 'EXPEDIDOR'), ...parte(4, 48, d.expedidor, false),
      rotulo(373, 2, 'RECEBEDOR'), ...parte(373, 432, d.recebedor, true),
    ],
  });
}

// rlb_04_DadosNotaFiscal (65 px), só no normal: carga, seguro (vazio no 4.00) e ICMS. Cada memo mostra uma linha.
function bandaNotaFiscal(d: DadosDACTE57): No {
  const c = d.carga!;
  const q = c.quantidades;
  const v = d.valores;
  const coluna = (x: number, titulo: string, valor: string) => [
    rotulo(x, 24, titulo, { largura: 76, alinhamento: 'center' }), texto(x, 32, 76, valor, { alinhamento: 'right' }),
  ];
  const imposto = (x: number, largura: number, valor: string) => texto(x, 52, largura, valor, { negrito: true, alinhamento: 'right' });
  return banda(65, {
    vetores: [
      vertical(148, 0, 23), vertical(294, 0, 23), vertical(415, 0, 44), horizontal(23),
      vertical(84, 23, 44), vertical(164, 23, 44), vertical(244, 23, 44), vertical(324, 23, 44), vertical(508, 23, 44), vertical(632, 23, 44),
      horizontal(44), vertical(346, 44, 65), vertical(448, 44, 65), vertical(500, 44, 65), vertical(650, 44, 65),
    ],
    elementos: [
      rotulo(4, 1, 'PRODUTO PREDOMINANTE'), texto(4, 10, 141, c.produto),
      rotulo(152, 1, 'OUTRAS CARACTERÍSTICAS DA CARGA'), texto(152, 10, 139, c.outras),
      rotulo(298, 1, 'VALOR TOTAL DA MERCADORIA'), texto(298, 10, 110, c.valor, { negrito: true, alinhamento: 'right' }),
      rotulo(418, 1, 'NOME DA SEGURADORA'),
      ...coluna(5, 'PESO BRUTO (Kg)', q.pesoBruto[0] ?? ''),
      ...coluna(86, 'PESO BASE CÁLC. (Kg)', q.pesoBase[0] ?? ''),
      ...coluna(166, 'PESO AFERIDO (Kg)', q.pesoAferido[0] ?? ''),
      ...coluna(246, 'CUBAGEM (M3)', q.cubagem[0] ?? ''),
      rotulo(328, 24, 'QTDE. VOLUMES (Unid)', { largura: 84, alinhamento: 'center' }),
      texto(328, 32, 84, d.a5.volume, { alinhamento: 'right' }),
      rotulo(418, 24, 'RESPONSÁVEL'), rotulo(510, 24, 'NÚMERO DA APÓLICE'), rotulo(634, 24, 'NÚMERO DA AVERBAÇÃO'),
      rotulo(3, 45, 'SITUAÇÃO TRIBUTÁRIA'), texto(3, 52, 340, v.situacaoTributaria),
      rotulo(350, 45, 'BASE DE CÁLCULO'), imposto(350, 95, v.baseCalculo),
      rotulo(454, 45, 'ALÍQ. ICMS'), imposto(454, 41, v.aliquota),
      rotulo(504, 45, 'VALOR ICMS'), imposto(504, 79, v.valorIcms),
      rotulo(654, 45, '% RED.BC.CALC.'), imposto(654, 57, v.reducaoBase),
    ],
  });
}

// rlb_06_ValorPrestacao (47 px): componentes em 3 colunas (3 linhas cada) e os totais.
function bandaValores(d: DadosDACTE57): No {
  const v = d.valores;
  const colunas: { nome: string; valor: string }[][] = [[], [], []];
  v.componentes.slice(0, 9).forEach((c, i) => colunas[i % 3]!.push(c));
  const coluna = (i: number, xNome: number, xValor: number) => [
    rotulo(xNome, 1, 'NOME'), rotulo(xValor + 52, 1, 'VALOR'),
    ...memo(xNome, 10, 96, colunas[i]!.map((c) => c.nome)),
    ...memo(xValor, 10, 78, colunas[i]!.map((c) => c.valor), 'right'),
  ];
  return banda(47, {
    vetores: [vertical(186, 0, 47), vertical(372, 0, 47), vertical(556, 0, 47), horizontal(21, 557)],
    elementos: [
      ...coluna(0, 5, 104), ...coluna(1, 190, 290), ...coluna(2, 377, 476),
      rotulo(560, 1, 'VALOR TOTAL DO SERVIÇO'), texto(658, 6, 78, v.totalServico, { altura: 11, negrito: true, alinhamento: 'right' }),
      rotulo(560, 23, 'VALOR A RECEBER'), texto(658, 28, 78, v.totalReceber, { altura: 11, negrito: true, alinhamento: 'right' }),
    ],
  });
}

// rlb_09_Obs (56 px): rodoviário (RNTRC, CIOT, lotação, previsão), observações e fisco, com a tarja por cima.
function bandaObs(d: DadosDACTE57): No {
  const o = d.a5;
  const memoObs = (x: number, largura: number, linhas: string[]) =>
    texto(x, 15, largura, linhas.slice(0, 4).join('\n'), { altura: 8, entrelinha: 1.25 });
  return banda(56, {
    vetores: [
      vertical(80, 0, 20), vertical(150, 0, 20), vertical(192, 0, 20), horizontal(20, 1, 301),
      vertical(300, 0, 56), vertical(548, 0, 56), horizontal(14, 300),
    ],
    elementos: [
      // A tarja vai primeiro: o texto fica legível por cima dela.
      o.mensagem ? texto(7, 14, 718, o.mensagem, { altura: 27, negrito: true, alinhamento: 'center', cor: '#808080' }) : null,
      rotulo(6, 1, 'RNTRC DA EMPRESA'), texto(6, 8, 72, d.modal?.rntrc ?? ''),
      rotulo(84, 1, 'CIOT'),
      rotulo(154, 1, 'LOTAÇÃO'), texto(154, 8, 34, 'NÃO', { alinhamento: 'center' }),
      rotulo(196, 1, 'DATA PREVISTA DE ENTREGA'), texto(196, 8, 100, d.modal?.previsaoEntrega ?? ''),
      texto(6, 22, 292, 'ESSE CT-e DE TRANSP. ATENDE LEGISLAÇÃO DE TRANSP. RODO.EM VIGOR', { altura: 8, alinhamento: 'center', quebra: true }),
      texto(304, 1, 234, 'Observações - Informações Complementares', { alinhamento: 'center' }),
      memoObs(304, 241, o.observacao),
      texto(552, 1, 186, 'RESERVADO AO FISCO', { alinhamento: 'center' }),
      memoObs(552, 185, o.obsFisco),
    ],
  });
}

// rlb_07_HeaderItens (11 px) + rlb_08_Itens (16 px por registro).
function bandaDocumentos(registros: (DocumentoA5 | null)[][]): No {
  const vetores: No[] = [horizontal(0, 1), horizontal(11, 1), vertical(1, 0, 11), vertical(370, 0, 11)];
  const elementos: (Elemento | null)[] = [
    rotulo(5, 1, 'TP DOC.'), rotulo(80, 1, 'CNPJ/CPF EMITENTE'), rotulo(206, 1, 'SÉRIE/NRO. DOCUMENTO'),
    rotulo(373, 1, 'TP DOC.'), rotulo(448, 1, 'CNPJ/CPF EMITENTE'), rotulo(582, 1, 'SÉRIE/NRO. DOCUMENTO'),
  ];
  const coluna = (y: number, doc: DocumentoA5 | null, xTipo: number, xCnpj: number, xDoc: number, larguraDoc: number) => doc ? [
    texto(xTipo, y + 1, 74, doc.tipo),
    // Sem série/número, o CNPJ/CPF (a chave) ocupa a largura das duas colunas.
    texto(xCnpj, y + 1, doc.documento.trim() ? 128 : 290, doc.cnpj),
    texto(xDoc, y + 1, larguraDoc, doc.documento),
  ] : [];
  registros.forEach(([um, dois], i) => {
    const y = 11 + i * 16;
    vetores.push(vertical(0, y, y + 14), vertical(740, y, y + 14), vertical(370, y, y + 13), horizontal(y + 14, 0, 740));
    elementos.push(...coluna(y, um ?? null, 5, 81, 206, 162), ...coluna(y, dois ?? null, 373, 449, 582, 156));
  });
  return banda(11 + registros.length * 16, { bordas: null, vetores, elementos });
}

/* ------------------------------ páginas ------------------------------ */

interface Bloco { altura: number; no: (pagina: number, total: number) => No }
const fixo = (altura: number, no: No): Bloco => ({ altura, no: () => no });

/**
 * docDefinition do pdfmake do DACTE A5. Bandas na ordem do Top no .dfm; as da 1ª página que não cabem
 * passam para a seguinte. Documentos de 3 em 3 registros, cada grupo depois do primeiro numa página nova.
 */
export function documentoDACTEA5(dados: DadosDACTE57): No {
  const normal = dados.ide.tipoCte === 'NORMAL';
  const cabecalho: Bloco = {
    altura: 148,
    no: (pagina, total) => bandaCabecalho(dados, `${String(pagina).padStart(2, '0')}/${String(total).padStart(2, '0')}`),
  };
  const primeira: Bloco[] = [];
  if (normal && dados.reciboAereo) primeira.push(fixo(146, bandaReciboAereo()));
  else if (normal) primeira.push(fixo(56, bandaRecibo(dados)));
  primeira.push(cabecalho, fixo(81, bandaDados(dados)));
  if (dados.expedidor.nome || dados.recebedor.nome) primeira.push(fixo(65, bandaRedespacho(dados)));
  if (normal && dados.carga) primeira.push(fixo(65, bandaNotaFiscal(dados)));
  primeira.push(fixo(47, bandaValores(dados)), fixo(56, bandaObs(dados)));

  const grupos: (DocumentoA5 | null)[][][] = [];
  if (normal) for (let i = 0; i < dados.a5.documentos.length; i += REGISTROS_A5) grupos.push(dados.a5.documentos.slice(i, i + REGISTROS_A5));
  const documentos = grupos.map((g) => fixo(11 + g.length * 16, bandaDocumentos(g)));
  const finais: Bloco[] = [];
  if (dados.modalAereo) finais.push(fixo(97, bandaModalAereo(dados.modalAereo)));
  if (dados.sistema) finais.push(fixo(16, bandaSistema(dados.sistema)));

  const paginas: Bloco[][] = [[]];
  let y = 0;
  const colocar = (b: Bloco, novaPagina = false) => {
    if (novaPagina || (y > 0 && y + b.altura > CAPACIDADE)) {
      paginas.push([cabecalho]);
      y = cabecalho.altura;
    }
    paginas[paginas.length - 1]!.push(b);
    y += b.altura;
  };
  for (const b of primeira) colocar(b);
  if (documentos[0]) colocar(documentos[0]);
  for (const b of finais) colocar(b);
  for (const b of documentos.slice(1)) colocar(b, true);

  const total = paginas.length;
  const content = paginas.flatMap((blocos, i) => blocos.map((b, j) => {
    const no = b.no(i + 1, total);
    return i > 0 && j === 0 ? { ...no, pageBreak: 'before' } : no;
  }));
  return {
    ...documentoBase(dados.ide.numero, dados.ide.dataEmissao, content, {}),
    pageSize: { width: LARGURA_PAGINA, height: ALTURA_PAGINA },
    pageOrientation: 'landscape',
    footer: undefined,
  };
}
