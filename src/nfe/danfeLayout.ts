/**
 * Desenho do DANFE (retrato A4), porte do TfrlDANFeRLRetrato da ACBr (Fortes
 * Report). Só desenha: os dados chegam formatados de danfe.ts; as primitivas
 * vêm de comum/pdf.ts. Coordenadas em px do .dfm.
 *
 * Páginas: o emitente vai no fundo de toda página, em posição fixa; o canhoto
 * e os dados adicionais, só no da primeira. "FOLHA n/total" sai no cabeçalho.
 * Os outros quadros e os itens correm no conteúdo.
 */
import type { DadosDANFE } from './danfe.ts';
import {
  ESPESSURA, MM, TIMES, banda, bloco, caixa, celula, codigoBarras, fonte, horizontal, larguras, linha, paraWinAnsi, pt,
  quebrarTexto, rotulo, texto, vertical, type Elemento, type Estilo, type No,
} from '../comum/pdf.ts';

const CINZA = '#DDDDDD';
const LARGURA = 740;
// Margens do .dfm: 7 mm em toda a volta.
const MARGEM = 7 * MM;
const MARGEM_DIREITA = 595.28 - MARGEM - pt(742);

const ALTURA_CANHOTO = 57 + 16;
const ALTURA_EMITENTE = 188;
const ALTURA_FAIXA = 30;
const ALTURA_CONTINGENCIA = 36;
const ALTURA_CABECALHO_ITENS = 31;
const ALTURA_ADICIONAIS = 169;
// Linhas de 9 px que cabem nos 120 px do memo dos dados adicionais.
const ENTRELINHA_MEMO = 1.1;
const LINHAS_ADICIONAIS = 10;

const solta = (altura: number, vetores: No[], elementos: (Elemento | null)[]) => banda(altura, { bordas: null, vetores, elementos });
const titulo = (y: number, t: string) => texto(0, y, null, t, { altura: 8, negrito: true });
/** Valor de um campo: 11 px em negrito (Tag 703 do .dfm). */
const campo = (x: number, y: number, largura: number, t: string, estilo: Estilo = {}) =>
  texto(x, y, largura, t, { altura: 11, negrito: true, ...estilo });
const direita = (x: number, y: number, largura: number, t: string) => campo(x, y, largura, t, { alinhamento: 'right' });

/** Memo já quebrado em linhas: o pdfmake não decide nada. */
function memo(x: number, y: number, largura: number, linhas: string[]): Elemento {
  return {
    x,
    y,
    no: {
      columns: [{
        width: pt(largura),
        stack: linhas.map((l) => ({ text: l || ' ', noWrap: true, font: TIMES, fontSize: fonte(9), lineHeight: ENTRELINHA_MEMO })),
      }],
      columnGap: 0,
    },
  };
}

/* ------------------------- cabeçalho de página ------------------------- */

function bandaCanhoto(dados: DadosDANFE): No[] {
  return [
    solta(57, [caixa(0, 0, LARGURA, 57), linha(0, 25, 603, 25), vertical(102, 25, 57), vertical(602, 0, 57)], [
      rotulo(4, 4, dados.canhoto.recebemos, { largura: 596 }),
      texto(4, 14, 596, dados.canhoto.resumo, { altura: 8, alinhamento: 'center' }),
      rotulo(3, 28, 'DATA DE RECEBIMENTO'),
      rotulo(105, 28, 'IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR'),
      texto(608, 2, 128, 'NF-e', { altura: 15, alinhamento: 'center' }),
      texto(604, 20, 136, dados.numero, { altura: 13, negrito: true, alinhamento: 'center' }),
      texto(604, 37, 136, dados.serie, { altura: 13, alinhamento: 'center' }),
    ]),
    solta(16, [linha(0, 10, 741, 10, true)], []),
  ];
}

// rliLogo: TRLImage com Center e Scaled na caixa [8,48,67,63].
function elementoLogo(logo: NonNullable<DadosDANFE['emitente']['logo']>): Elemento {
  const fator = Math.min(67 / logo.largura, 63 / logo.altura);
  const largura = logo.largura * fator;
  const altura = logo.altura * fator;
  return { x: 8 + (67 - largura) / 2, y: 48 + (63 - altura) / 2, no: { image: logo.uri, width: pt(largura), height: pt(altura) } };
}

function bandaEmitente(dados: DadosDANFE): No {
  const { emitente, ide, protocolo } = dados;
  const centro = (y: number, t: string, estilo: Estilo) => texto(263, y, 92, t, { alinhamento: 'center', negrito: true, ...estilo });
  const consulta = (y: number, t: string) => (protocolo.consulta ? texto(360, y, 376, t, { alinhamento: 'center' }) : null);
  return solta(ALTURA_EMITENTE, [
    caixa(0, 0, 262, 117), caixa(0, 116, LARGURA, 61), caixa(357, 0, 383, 117), linha(261, 0, LARGURA, 0),
    horizontal(146, 0, LARGURA), vertical(429, 116, 147), vertical(247, 146, 177), vertical(493, 146, 177),
    caixa(322, 53, 20, 19), linha(358, 48, LARGURA, 48), linha(358, 78, LARGURA, 78),
    // O ACBr imprime o aviso por cima do código de barras; aqui ele o substitui.
    ...(protocolo.aviso ? [] : codigoBarras(364, 7, 367, 40, ide.chaveNumerica)),
    // rlbCodigoBarrasFS: FS-IA e FS-DA, no lugar do texto de consulta.
    ...(protocolo.barrasContingencia ? codigoBarras(405, 81, 286, 33, protocolo.barrasContingencia) : []),
  ], [
    rotulo(3, 3, 'IDENTIFICAÇÃO DO EMITENTE'),
    texto(8, 18, 248, emitente.nome, { altura: 11, negrito: true, alinhamento: 'center', quebra: true, entrelinha: 1.1 }),
    emitente.logo ? elementoLogo(emitente.logo) : null,
    texto(emitente.logo ? 81 : 8, 50, emitente.logo ? 175 : 248, emitente.linhas, { negrito: true, quebra: true, entrelinha: 1.1 }),

    centro(6, 'DANFE', { altura: 13 }),
    centro(22, 'DOCUMENTO AUXILIAR', { altura: 7 }), centro(32, 'DA NOTA FISCAL', { altura: 7 }), centro(40, 'ELETRÔNICA', { altura: 7 }),
    texto(263, 53, 58, '0 - ENTRADA', { altura: 8 }), texto(263, 63, 58, '1 - SAÍDA', { altura: 8 }),
    texto(324, 56, 16, ide.tipo, { altura: 11, negrito: true, alinhamento: 'center' }),
    centro(78, dados.numero, { altura: 13 }),
    texto(263, 99, 48, dados.serie, { negrito: false }),

    protocolo.aviso ? texto(360, 14, 376, protocolo.aviso, { altura: 19, negrito: true, alinhamento: 'center', cor: '#FF0000' }) : null,
    rotulo(361, 52, 'CHAVE DE ACESSO'),
    campo(360, 62, 376, ide.chave, { alinhamento: 'center' }),
    consulta(80, 'Consulta de autenticidade no portal nacional da NF-e'),
    consulta(91, 'www.nfe.fazenda.gov.br/portal'),
    consulta(103, 'ou no site da Sefaz Autorizadora'),

    rotulo(3, 119, 'NATUREZA DE OPERAÇÃO'), campo(7, 129, 410, ide.natOp),
    rotulo(432, 119, protocolo.descricao), campo(436, 129, 300, protocolo.texto),
    rotulo(3, 149, 'INSCRIÇÃO ESTADUAL'), campo(7, 159, 234, emitente.ie),
    rotulo(250, 149, 'INSCRIÇÃO ESTADUAL DO SUBST. TRIB.'), campo(254, 159, 233, emitente.iest),
    rotulo(496, 149, 'CNPJ / CPF'), campo(499, 159, 223, emitente.documento),
  ]);
}

// rlbCanceladaDenegada: rótulo branco sobre cinza.
const bandaFaixa = (t: string) => solta(ALTURA_FAIXA, [bloco(240, 3, 260, 21, '#808080')], [
  texto(240, 5, 260, t, { altura: 16, negrito: true, alinhamento: 'center', cor: '#FFFFFF' }),
]);

// rlbAvisoContingencia: aviso branco sobre cinza e, abaixo, entrada e motivo da contingência.
const bandaContingencia = (c: NonNullable<DadosDANFE['protocolo']['contingencia']>) => solta(ALTURA_CONTINGENCIA, [bloco(0, 0, LARGURA, 19, '#808080')], [
  texto(0, 1, LARGURA, c.aviso, { altura: 16, negrito: true, alinhamento: 'center', cor: '#FFFFFF' }),
  c.linha ? texto(0, 22, LARGURA, c.linha, { altura: 8, alinhamento: 'center' }) : null,
]);

// Divisórias das colunas dos itens (Left das rlsDivProd).
const COLUNAS = [0, 54, 243, 282, 307, 330, 359, 404, 455, 508, 554, 609, 650, 690, 714, LARGURA];

function bandaCabecalhoItens(dados: DadosDANFE, continuacao: boolean): No {
  const col = (x: number, largura: number, y: number, t: string) => rotulo(x, y, t, { largura, alinhamento: 'center' });
  const duas = (x: number, largura: number, a: string, b: string) => [col(x, largura, 14, a), col(x, largura, 21, b)];
  return solta(ALTURA_CABECALHO_ITENS, [
    bloco(1, 13, 738, 17, CINZA), caixa(0, 12, LARGURA, 19),
    ...COLUNAS.slice(1, -2).map((x) => vertical(x, 12, 31)), vertical(714, 21, 31), linha(690, 21, LARGURA, 21),
  ], [
    titulo(0, continuacao ? 'CONTINUAÇÃO DOS DADOS DO PRODUTO / SERVIÇOS' : 'DADOS DO PRODUTO / SERVIÇOS'),
    texto(1, 14, 52, 'CÓDIGO DO\nPROD. / SERV.', { altura: 7, alinhamento: 'center', entrelinha: 1 }),
    col(56, 186, 18, 'DESCRIÇÃO DO PRODUTO / SERVIÇO'),
    col(244, 38, 18, 'NCM / SH'),
    ...(dados.csosn ? duas(283, 24, 'CSOSN', '/ CST') : [col(283, 24, 18, 'CST')]),
    col(308, 22, 18, 'CFOP'), col(331, 27, 18, 'UNID.'), col(359, 46, 18, 'QUANT.'),
    ...duas(405, 50, 'VALOR', 'UNITÁRIO'), ...duas(455, 52, 'VALOR', 'TOTAL'), col(509, 44, 18, 'DESCONTO'),
    ...duas(556, 52, 'BASE', 'CÁLC. ICMS'), ...duas(611, 38, 'VALOR', 'I.C.M.S.'), ...duas(652, 38, 'VALOR', 'I.P.I.'),
    col(692, 46, 13, 'ALÍQUOTAS'), col(692, 22, 22, 'ICMS'), col(716, 22, 22, 'IPI'),
  ]);
}

/* ------------------------- quadros da 1ª página ------------------------- */

function bandaDestinatario({ destinatario: d, ide }: DadosDANFE): No {
  return solta(108, [
    caixa(0, 12, LARGURA, 91), horizontal(42, 0, LARGURA), horizontal(72, 0, LARGURA),
    vertical(522, 12, 43), vertical(647, 12, 103), vertical(410, 42, 73), vertical(574, 42, 73),
    vertical(316, 72, 103), vertical(473, 72, 103), vertical(522, 72, 103),
  ], [
    titulo(1, 'DESTINATÁRIO / REMETENTE'),
    rotulo(3, 15, 'NOME / RAZÃO SOCIAL'), campo(7, 25, 510, d.nome),
    rotulo(525, 15, 'CNPJ / CPF'), campo(523, 25, 125, d.documento, { alinhamento: 'center' }),
    rotulo(650, 15, 'DATA DA EMISSÃO'), campo(654, 25, 83, ide.emissao),
    rotulo(3, 45, 'ENDEREÇO'), campo(7, 55, 400, d.endereco),
    rotulo(413, 45, 'BAIRRO / DISTRITO'), campo(417, 55, 152, d.bairro),
    rotulo(577, 45, 'CEP'), campo(575, 55, 73, d.cep, { alinhamento: 'center' }),
    rotulo(650, 45, 'DATA SAÍDA / ENTRADA'), campo(654, 55, 83, ide.saida),
    rotulo(3, 75, 'MUNICÍPIO'), campo(7, 85, 298, d.municipio),
    rotulo(319, 75, 'FONE / FAX'), campo(323, 85, 146, d.fone),
    rotulo(476, 75, 'UF'), campo(480, 85, 40, d.uf),
    rotulo(525, 75, 'INSCRIÇÃO ESTADUAL'), campo(529, 85, 116, d.ie),
    rotulo(650, 75, 'HORA DA SAÍDA'), campo(654, 85, 83, ide.horaSaida),
  ]);
}

// rlbRetirada e rlbEntrega têm o mesmo desenho.
function bandaLocal(nome: string, l: NonNullable<DadosDANFE['entrega']>): No {
  return solta(112, [
    caixa(0, 16, LARGURA, 90), horizontal(46, 0, LARGURA), horizontal(76, 0, LARGURA),
    vertical(523, 16, 46), vertical(647, 16, 106), vertical(480, 46, 76), vertical(610, 76, 106),
  ], [
    titulo(1, `INFORMAÇÕES DO LOCAL DE ${nome}`),
    rotulo(3, 18, 'NOME / RAZÃO SOCIAL'), campo(7, 28, 513, l.nome),
    rotulo(526, 18, 'CNPJ / CPF'), campo(526, 28, 118, l.documento, { alinhamento: 'center' }),
    rotulo(650, 18, 'INSCRIÇÃO ESTADUAL'), campo(650, 28, 87, l.ie),
    rotulo(3, 48, 'ENDEREÇO'), campo(7, 58, 471, l.endereco),
    rotulo(482, 48, 'BAIRRO / DISTRITO'), campo(486, 58, 155, l.bairro),
    rotulo(650, 48, 'CEP'), campo(650, 58, 87, l.cep),
    rotulo(5, 78, 'MUNICÍPIO'), campo(7, 88, 600, l.municipio),
    rotulo(612, 78, 'UF'), campo(617, 88, 28, l.uf),
    rotulo(650, 78, 'TELEFONE / FAX'), campo(650, 88, 87, l.fone),
  ]);
}

// O .pas move os títulos (264, 439, 541, 652) e deixa os valores onde estavam; aqui o valor fica sob o título.
function bandaFatura(f: NonNullable<DadosDANFE['fatura']>): No {
  const coluna = (x: number, largura: number, t: string, v: string) =>
    [rotulo(x, 15, t, { largura, alinhamento: 'right' }), texto(x, 26, largura, v, { alinhamento: 'right' })];
  return solta(46, [bloco(1, 13, 738, 10, CINZA), caixa(0, 12, LARGURA, 30), horizontal(23, 0, LARGURA)], [
    titulo(1, 'FATURA'),
    texto(7, 26, 150, 'DADOS DA FATURA'),
    rotulo(264, 15, 'NÚMERO'), texto(264, 26, 160, f.numero),
    ...coluna(430, 80, 'VALOR ORIGINAL', f.original),
    ...coluna(535, 80, 'VALOR DESCONTO', f.desconto),
    ...coluna(640, 80, 'VALOR LÍQUIDO', f.liquido),
  ]);
}

/** AjustaQuadro: 4 colunas, 13 px por linha, quadro de 27 px com uma linha. */
function quadro4(nome: string, quantidade: number, divisorias: number[], elementos: (linhaY: (i: number) => number) => Elemento[]): No {
  const altura = 27 + (Math.ceil(quantidade / 4) - 1) * 13;
  return solta(12 + altura + 5, [
    bloco(1, 13, 738, 10, CINZA), caixa(0, 12, LARGURA, altura), horizontal(23, 0, LARGURA),
    ...divisorias.map((x) => vertical(x, 12, 12 + altura)),
  ], [titulo(1, nome), ...elementos((i) => 26 + Math.floor(i / 4) * 13)]);
}

function bandaDuplicatas(dups: DadosDANFE['duplicatas']): No {
  const x0 = (c: number) => [3, 188, 373, 558][c]!;
  return quadro4('DUPLICATAS', dups.length, [185, 370, 555], (y) => [
    ...[0, 1, 2, 3].flatMap((c) => [
      rotulo(x0(c) + 4, 15, 'Nº DUPLICATA'),
      rotulo(x0(c) + 67, 15, 'VENC.', { largura: 53, alinhamento: 'right' }),
      rotulo(x0(c) + 122, 15, 'VALOR', { largura: 58, alinhamento: 'right' }),
    ]),
    ...dups.flatMap((d, i) => [
      texto(x0(i % 4), y(i), 66, d.numero),
      texto(x0(i % 4) + 67, y(i), 53, d.vencimento, { alinhamento: 'right' }),
      texto(x0(i % 4) + 122, y(i), 58, d.valor, { alinhamento: 'right' }),
    ]),
  ]);
}

function bandaPagamento(pags: DadosDANFE['pagamentos']): No {
  const x0 = (c: number) => [5, 192, 377, 562][c]!;
  const xValor = (c: number) => [106, 289, 475, 656][c]!;
  return quadro4('PAGAMENTO', pags.length, [189, 372, 558], (y) => [
    ...[0, 1, 2, 3].flatMap((c) => [rotulo(x0(c), 15, 'DESCRIÇÃO'), rotulo(xValor(c), 15, 'VALOR', { largura: 80, alinhamento: 'right' })]),
    ...pags.flatMap((p, i) => [
      texto(x0(i % 4), y(i), 118, p.descricao),
      texto(xValor(i % 4), y(i), 80, p.valor, { alinhamento: 'right' }),
    ]),
  ]);
}

function bandaImposto({ imposto: i }: DadosDANFE): No {
  // DefinirImposto: com o valor dos tributos são 5 campos de 115 px; sem ele, 4 de 143 px.
  const passo = i.tributos ? 116 : 144;
  const d3 = (i.tributos ? 460 : 573) - passo;
  const [d1, d2] = [d3 - 2 * passo, d3 - passo];
  const fim = i.tributos ? 460 : 573;
  const linha1 = (x: number, proximo: number, t: string, v: string) => [rotulo(x + 3, 15, t), direita(x + 7, 25, proximo - x - 14, v)];
  const linha2 = (x: number, largura: number, t: string, v: string) => [rotulo(x + 3, 45, t), direita(x + 7, 55, largura, v)];
  return solta(79, [
    bloco(574, 43, 165, 29, CINZA), caixa(0, 12, LARGURA, 61), horizontal(42, 0, LARGURA),
    ...[d1, d2, d3, ...(i.tributos ? [460] : []), 573].map((x) => vertical(x, 12, 42)),
    ...[112, 228, 344, 460, 573].map((x) => vertical(x, 42, 73)),
  ], [
    titulo(1, 'CÁLCULO DO IMPOSTO'),
    ...linha1(0, d1, 'BASE DE CÁLCULO DO ICMS', i.baseIcms),
    ...linha1(d1, d2, 'VALOR DO ICMS', i.valorIcms),
    ...linha1(d2, d3, 'BASE CÁLC. ICMS SUBST.', i.baseSt),
    ...linha1(d3, fim, 'VALOR DO ICMS SUBST.', i.valorSt),
    ...(i.tributos ? linha1(460, 573, 'VALOR APROX. DOS TRIBUTOS', i.tributos) : []),
    ...linha1(573, LARGURA, 'VALOR TOTAL DOS PRODUTOS', i.totalProdutos),
    ...linha2(0, 101, 'VALOR DO FRETE', i.frete),
    ...linha2(112, 106, 'VALOR DO SEGURO', i.seguro),
    ...linha2(228, 106, 'DESCONTO', i.desconto),
    ...linha2(344, 106, 'OUTRAS DESP. ACESS.', i.outras),
    ...linha2(460, 103, 'VALOR DO IPI', i.ipi),
    ...linha2(573, 157, 'VALOR TOTAL DA NOTA', i.totalNota),
  ]);
}

function bandaTransporte({ transporte: t }: DadosDANFE): No {
  // O Fortes empilha os volumes extras fora do quadro; aqui o quadro cresce 14 px por volume.
  const extra = Math.max(0, t.volumes.length - 1) * 14;
  const fim = 103 + extra;
  return solta(110 + extra, [
    caixa(0, 12, LARGURA, 91 + extra), horizontal(42, 0, LARGURA), horizontal(72, 0, LARGURA),
    vertical(316, 12, 43), vertical(424, 12, 43), vertical(501, 12, 43), vertical(581, 12, 73), vertical(614, 12, fim),
    vertical(380, 42, 73), ...[91, 226, 356, 487].map((x) => vertical(x, 72, fim)),
  ], [
    titulo(1, 'TRANSPORTADOR / VOLUMES TRANSPORTADOS'),
    rotulo(3, 15, 'RAZÃO SOCIAL'), campo(7, 25, 306, t.nome),
    rotulo(319, 15, 'FRETE POR CONTA'), campo(323, 25, 98, t.frete),
    rotulo(427, 15, 'CÓDIGO ANTT'), campo(431, 25, 66, t.antt),
    rotulo(504, 15, 'PLACA DO VEÍCULO'), campo(508, 25, 70, t.placa),
    rotulo(584, 15, 'UF'), campo(588, 25, 25, t.ufPlaca),
    rotulo(618, 15, 'CNPJ / CPF'), campo(615, 25, 124, t.documento, { alinhamento: 'center' }),
    rotulo(3, 45, 'ENDEREÇO'), campo(7, 55, 370, t.endereco),
    rotulo(383, 45, 'MUNICÍPIO'), campo(387, 55, 192, t.municipio),
    rotulo(584, 45, 'UF'), campo(588, 55, 25, t.uf),
    rotulo(618, 45, 'INSCRIÇÃO ESTADUAL'), campo(621, 55, 116, t.ie),
    rotulo(3, 75, 'QUANTIDADE'), rotulo(94, 75, 'ESPÉCIE'), rotulo(229, 75, 'MARCA'), rotulo(359, 75, 'NUMERAÇÃO'),
    rotulo(490, 75, 'PESO BRUTO (Kg)'), rotulo(618, 75, 'PESO LÍQUIDO (Kg)'),
    ...t.volumes.flatMap((v, i) => [
      direita(7, 85 + i * 14, 79, v.quantidade), campo(98, 85 + i * 14, 124, v.especie), campo(233, 85 + i * 14, 120, v.marca),
      campo(363, 85 + i * 14, 118, v.numeracao), direita(495, 85 + i * 14, 114, v.pesoBruto), direita(620, 85 + i * 14, 114, v.pesoLiquido),
    ]),
  ]);
}

/* ------------------------------- itens ------------------------------- */

const layoutItem = {
  hLineWidth: (i: number) => (i === 0 ? 0 : ESPESSURA), // a linha de cima é a de baixo do item anterior
  vLineWidth: () => ESPESSURA,
  hLineColor: () => '#000000',
  vLineColor: () => '#000000',
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};
const LARGURAS_ITEM = larguras(COLUNAS.slice(1).map((x, i) => x - COLUNAS[i]!), LARGURA);

/** rlbItens: uma tabela de uma linha por item, que cresce com a descrição. */
function linhaItem(i: DadosDANFE['itens'][number]): No {
  const c = (t: string, alinhamento: Estilo['alinhamento'] = 'right') => celula(t, { altura: 8, alinhamento, entrelinha: 1.1 }, [1, 1, 1, 1]);
  return {
    unbreakable: true,
    table: {
      widths: LARGURAS_ITEM,
      heights: pt(12),
      body: [[
        c(i.codigo, 'left'), c(i.descricao, 'left'), c(i.ncm, 'center'), c(i.cst, 'center'), c(i.cfop, 'center'), c(i.unidade, 'center'),
        c(i.quantidade), c(i.valorUnitario), c(i.total), c(i.desconto), c(i.baseIcms), c(i.valorIcms), c(i.valorIpi),
        c(i.aliqIcms), c(i.aliqIpi),
      ]],
    },
    layout: layoutItem,
  };
}

/* ---------------------------- dados adicionais ---------------------------- */

function bandaDadosAdicionais(dados: DadosDANFE, linhas: string[]): No {
  const b = solta(ALTURA_ADICIONAIS, [caixa(0, 20, LARGURA, 136), vertical(468, 20, 156)], [
    titulo(8, 'DADOS ADICIONAIS'),
    rotulo(3, 23, 'INFORMAÇÕES COMPLEMENTARES'),
    rotulo(471, 23, 'RESERVADO AO FISCO'),
    // A tarja cinza vem antes do texto, que fica legível por cima.
    dados.protocolo.homologacao
      ? texto(4, 78, 462, dados.protocolo.homologacao, { altura: 14, negrito: true, alinhamento: 'center', cor: '#B0B0B0' })
      : null,
    memo(8, 34, 458, linhas),
    memo(475, 34, 261, quebrarTexto(dados.fisco, 261, 9).slice(0, LINHAS_ADICIONAIS)),
    dados.sistema ? rotulo(440, 158, dados.sistema, { largura: 299, alinhamento: 'right' }) : null,
  ]);
  // No pé da página não sobra altura depois do canvas, e o pdfmake descarta a linha do memo que não cabe:
  // aqui os textos vêm antes do canvas, medidos a partir do topo.
  const [canvas, ...textos] = b.stack as No[];
  const desce = (t: No) => ({ ...t, relativePosition: { x: t.relativePosition.x, y: t.relativePosition.y + pt(ALTURA_ADICIONAIS) } });
  return { ...b, stack: [...textos.map(desce), canvas] };
}

// rlbContinuacaoInformacoesComplementares: cresce com o texto e pode quebrar de página.
function bandaContinuacao(linhas: string[]): No {
  return {
    margin: [0, pt(10), 0, 0],
    table: {
      widths: [pt(LARGURA) - 2 * ESPESSURA],
      body: [[{
        stack: [
          { text: paraWinAnsi('CONTINUAÇÃO DAS INFORMAÇÕES COMPLEMENTARES'), font: TIMES, fontSize: fonte(7), margin: [pt(3), pt(3), 0, pt(4)] },
          ...linhas.map((l) => ({ text: l || ' ', noWrap: true, font: TIMES, fontSize: fonte(9), lineHeight: ENTRELINHA_MEMO, margin: [pt(8), 0, 0, 0] })),
        ],
        margin: [0, 0, 0, pt(2)],
      }]],
    },
    layout: { ...layoutItem, hLineWidth: () => ESPESSURA },
  };
}

/* ------------------------------ documento ------------------------------ */

// Marca o fim de cada bloco: é pelo topo dela que se sabe onde o bloco terminou.
const fim = (): No => ({ id: 'fim', canvas: [{ type: 'rect', x: 0, y: 0, w: 1, h: 0, color: '#ffffff', fillOpacity: 0 }] });

/** docDefinition do pdfmake, bandas na ordem do Top no .dfm. */
export function documentoDANFE(dados: DadosDANFE): No {
  const faixa = dados.protocolo.faixa;
  const contingencia = dados.protocolo.contingencia;
  const topo = ALTURA_EMITENTE + (faixa ? ALTURA_FAIXA : 0) + (contingencia ? ALTURA_CONTINGENCIA : 0) + ALTURA_CABECALHO_ITENS;
  // Column headers do Fortes, na ordem do .dfm: faixa, contingência, cabeçalho dos itens.
  const cabecalhos = (continuacao: boolean) =>
    [...(faixa ? [bandaFaixa(faixa)] : []), ...(contingencia ? [bandaContingencia(contingencia)] : []), bandaCabecalhoItens(dados, continuacao)];

  // DefinirObservacoes: o que não cabe no quadro vai para a continuação, depois dos itens.
  const adicionais = quebrarTexto(dados.dadosAdicionais, 458, 9);
  const resto = adicionais.slice(LINHAS_ADICIONAIS).join(' ');

  const blocos: No[] = [
    // A margem superior reserva emitente + faixa + cabeçalho dos itens (páginas 2 em diante).
    // Na 1ª página o cabeçalho de página tem canhoto + emitente: falta a diferença.
    // Com faixa e contingência o topo passa do canhoto + emitente: a margem negativa sobe o fluxo.
    { canvas: [], margin: [0, pt(ALTURA_CANHOTO + ALTURA_EMITENTE - topo), 0, 0] },
    bandaDestinatario(dados),
    ...(dados.retirada ? [bandaLocal('RETIRADA', dados.retirada)] : []),
    ...(dados.entrega ? [bandaLocal('ENTREGA', dados.entrega)] : []),
    ...(dados.fatura ? [bandaFatura(dados.fatura)] : []),
    ...(dados.duplicatas.length ? [bandaDuplicatas(dados.duplicatas.slice(0, 60))] : []),
    ...(dados.pagamentos.length ? [bandaPagamento(dados.pagamentos)] : []),
    bandaImposto(dados),
    bandaTransporte(dados),
    // Faixa e cabeçalho dos itens não se separam do primeiro item.
    { unbreakable: true, stack: [...cabecalhos(false), linhaItem(dados.itens[0] ?? vazio)] },
    ...dados.itens.slice(1).map(linhaItem),
    ...(resto ? [bandaContinuacao(quebrarTexto(resto, 673, 9))] : []),
  ];

  const fixo = (y: number, stack: No[]): No => ({ stack, absolutePosition: { x: MARGEM, y } });

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [MARGEM, MARGEM + pt(topo), MARGEM_DIREITA, MARGEM],
    info: { title: dados.ide.chaveNumerica },
    defaultStyle: { font: TIMES, fontSize: fonte(9) },
    content: blocos.flatMap((b) => [{ ...b, id: 'bloco' }, fim()]),
    // O fundo aceita desenho na página inteira; o cabeçalho do pdfmake corta o que passa da margem superior.
    background: (pagina: number, tamanho: { height: number }) => (pagina === 1
      ? [
        fixo(MARGEM, [...bandaCanhoto(dados), bandaEmitente(dados)]),
        fixo(tamanho.height - MARGEM - pt(ALTURA_ADICIONAIS), [bandaDadosAdicionais(dados, adicionais.slice(0, LINHAS_ADICIONAIS))]),
      ]
      : fixo(MARGEM, [bandaEmitente(dados), ...cabecalhos(true)])),
    // "FOLHA n/total": só o cabeçalho conhece o total de páginas.
    header: (pagina: number, total: number) => ({
      columns: [{ width: pt(44), text: `FOLHA ${pagina}/${total}`, font: TIMES, fontSize: fonte(9), alignment: 'right', noWrap: true }],
      absolutePosition: { x: MARGEM + pt(311), y: MARGEM + pt((pagina === 1 ? ALTURA_CANHOTO : 0) + 99) },
    }),
    // Na 1ª página os dados adicionais ocupam o pé: o bloco que os invadiria vai para a página seguinte.
    pageBreakBefore: (no: No, vizinhos: { getFollowingNodesOnPage(): No[] }) => {
      if (no.id !== 'bloco' || no.pageNumbers[0] !== 1) return false;
      const marca = vizinhos.getFollowingNodesOnPage().find((n) => n.id === 'fim');
      const limite = no.startPosition.pageInnerHeight + MARGEM + pt(topo) - pt(ALTURA_ADICIONAIS);
      return !marca || marca.startPosition.top > limite + 0.5;
    },
  };
}

const vazio: DadosDANFE['itens'][number] = {
  codigo: '', descricao: '', ncm: '', cst: '', cfop: '', unidade: '', quantidade: '', valorUnitario: '', total: '', desconto: '',
  baseIcms: '', valorIcms: '', valorIpi: '', aliqIcms: '', aliqIpi: '',
};
