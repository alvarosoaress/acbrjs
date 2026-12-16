/**
 * Desenho do DANFE da reforma tributária (retrato A4), porte do
 * TfrlDANFeRLRetratoRTC do ACBr (Fortes Report). Só desenha: os dados chegam
 * formatados de danfe.ts. Coordenadas em px do .dfm; fonte Arial = Helvetica.
 *
 * Páginas: canhoto e emitente vão no fundo da 1ª página; nas outras, o emitente,
 * a faixa e o cabeçalho dos itens. Os dados adicionais ficam no pé da 1ª e o
 * rodapé no de todas. Os quadros e os itens correm no conteúdo.
 */
import type { DadosDANFE, Tributo } from './danfe.ts';
import {
  ESPESSURA, HELVETICA, MM, banda, bloco, caixa, codigoBarras, fonte, horizontal, larguraTexto, linha, pt, qrCode,
  quebrarTexto, texto, vertical, type Elemento, type Estilo, type No,
} from '../comum/pdf.ts';

const CINZA = '#DDDDDD';
const LARGURA = 742;
const MARGEM = 7 * MM;
const MARGEM_DIREITA = 595.28 - MARGEM - pt(LARGURA);

const ALTURA_CANHOTO = 58 + 12;
const ALTURA_EMITENTE = 160;
const ALTURA_FAIXA = 24;
/** rlbAvisoContingencia: 37 px com a linha de entrada e motivo, 24 px sem ela. */
const alturaContingencia = (c: { linha: string }) => (c.linha ? 37 : 24);
const ALTURA_CABECALHO_ITENS = 37;
const ALTURA_ADICIONAIS = 102;
const ALTURA_RODAPE = 12;
// Memo com Arial 7: 9 px por linha, como o TRLMemo.
const LINHA = 9;
// Dados adicionais em Arial 9 desde r49825: 11 px por linha (o GDI arredonda ascendente e descendente para cima),
// 6 linhas no memo de 74 px.
const FONTE_ADICIONAIS = 9;
const LINHA_ADICIONAIS = 11;
const LINHAS_ADICIONAIS = 6;

// O GDI deixa ~0,15 em acima das maiúsculas do Arial; o pdfkit as encosta no topo da linha.
const t = (x: number, y: number, largura: number, conteudo: string | string[], altura: number, estilo: Estilo = {}) =>
  texto(x, y + altura * 0.15, largura, conteudo, { altura, fonte: HELVETICA, ...estilo });
/** Memo de várias linhas, 9 px por linha. */
const memo = (x: number, y: number, largura: number, linhas: string[], altura: number, estilo: Estilo = {}) =>
  t(x, y, largura, linhas.join('\n'), altura, { entrelinha: LINHA / altura, ...estilo });

interface Partes { vetores: No[]; elementos: (Elemento | null)[] }
const juntar = (partes: Partes[]): Partes =>
  ({ vetores: partes.flatMap((p) => p.vetores), elementos: partes.flatMap((p) => p.elementos) });
const solta = (altura: number, p: Partes) => banda(altura, { bordas: null, ...p });

/** TRLPanel de 24 px: título em 7 px e valor em 10 px. Sem `topo`, a linha de cima não sai (rlpFCP e afins). */
function celula(x: number, y: number, largura: number, titulo: string, valor: string, estilo: Estilo & { topo?: boolean } = {}): Partes {
  const { topo = true, ...e } = estilo;
  return {
    vetores: topo
      ? [caixa(x, y, largura, 24)]
      : [vertical(x, y, y + 24), vertical(x + largura, y, y + 24), horizontal(y + 24, x, x + largura)],
    elementos: [t(x + 2, y + 1, largura - 4, titulo, 7), t(x + 3, y + 10, largura - 6, valor, 10, e)],
  };
}

/** Título cinza da seção (rllSec*). */
const secao = (titulo: string, largura = LARGURA, y = 2): Partes => ({
  vetores: [bloco(0, y, largura, 14, CINZA), caixa(0, y, largura, 14)],
  elementos: [t(0, y + 2, largura, ` ${titulo}`, 9, { negrito: true })],
});

/* ------------------------- cabeçalho de página ------------------------- */

function bandaCanhoto(d: DadosDANFE): No[] {
  return [
    solta(58, {
      vetores: [caixa(0, 0, 621, 30), caixa(0, 29, 176, 29), caixa(175, 29, 446, 29), caixa(620, 0, 122, 58)],
      elementos: [
        t(3, 3, 615, d.reforma.recebemos, 7, { negrito: true }),
        t(3, 16, 615, d.canhoto.resumo, 7),
        t(2, 30, 172, 'DATA DE RECEBIMENTO', 7),
        t(177, 30, 442, 'IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR', 7),
        t(623, 8, 116, 'NF-e', 13, { negrito: true, alinhamento: 'center' }),
        t(623, 27, 116, d.numero, 9, { alinhamento: 'center' }),
        t(623, 39, 116, d.serie, 9, { alinhamento: 'center' }),
      ],
    }),
    solta(12, { vetores: [linha(0, 6, LARGURA, 6, true)], elementos: [] }),
  ];
}

// rliLogo: Center e Scaled na caixa [4,9,70,70].
function elementoLogo(logo: NonNullable<DadosDANFE['emitente']['logo']>): Elemento {
  const fator = Math.min(70 / logo.largura, 70 / logo.altura);
  const largura = logo.largura * fator;
  const altura = logo.altura * fator;
  return { x: 4 + (70 - largura) / 2, y: 9 + (70 - altura) / 2, no: { image: logo.uri, width: pt(largura), height: pt(altura) } };
}

function bandaEmitente(d: DadosDANFE): No {
  const { emitente, ide, protocolo, reforma: r } = d;
  const [x, largura] = emitente.logo ? [78, 152] : [4, 226];
  const consulta = ['Consulta de autenticidade no portal nacional da NF-e', 'www.nfe.fazenda.gov.br/portal ou no site da Sefaz Autorizadora'];
  return solta(ALTURA_EMITENTE, juntar([
    {
      vetores: [
        caixa(0, 0, 234, 88), caixa(233, 0, 120, 88), caixa(282, 36, 22, 18), caixa(352, 0, 390, 88),
        horizontal(35, 352, LARGURA), horizontal(61, 352, LARGURA),
        // O ACBr imprime o aviso por cima do código de barras; aqui ele o substitui.
        ...(protocolo.aviso ? [] : codigoBarras(354, 3, 386, 30, ide.chaveNumerica)),
      ],
      elementos: [
        emitente.logo ? elementoLogo(emitente.logo) : null,
        // Os memos não passam do quadro do emitente.
        memo(x, 8, largura, quebrarTexto(emitente.nome, largura, 11, HELVETICA).slice(0, 2), 11,
          { negrito: true, alinhamento: 'center', entrelinha: 13 / 11 }),
        memo(x, 38, largura, r.endereco.flatMap((l) => quebrarTexto(l, largura, 8, HELVETICA)).slice(0, 5), 8, { alinhamento: 'center' }),

        t(235, 2, 116, 'DANFE', 14, { negrito: true, alinhamento: 'center' }),
        memo(235, 19, 116, ['DOCUMENTO AUXILIAR DA', 'NOTA FISCAL ELETRÔNICA'], 7, { alinhamento: 'center', entrelinha: 8 / 7 }),
        t(283, 38, 20, ide.tipo, 11, { negrito: true, alinhamento: 'center' }),
        t(235, 57, 116, '0 - ENTRADA   1 - SAÍDA', 7, { alinhamento: 'center' }),
        t(235, 67, 116, d.numero, 8, { negrito: true, alinhamento: 'center' }),
        t(235, 77, 48, d.serie, 8, { alinhamento: 'right' }),

        protocolo.aviso ? t(354, 7, 386, protocolo.aviso, 19, { negrito: true, alinhamento: 'center', cor: '#FF0000' }) : null,
        t(354, 37, 386, 'CHAVE DE ACESSO', 7),
        t(354, 47, 386, ide.chave, 9, { negrito: true, alinhamento: 'center' }),
        protocolo.consulta ? memo(355, 63, 384, consulta, 7, { alinhamento: 'center', entrelinha: 10 / 7 }) : null,
      ],
    },
    celula(0, 87, 353, 'NATUREZA DA OPERAÇÃO', ide.natOp),
    celula(352, 87, 390, protocolo.descricao || 'PROTOCOLO DE AUTORIZAÇÃO DE USO', protocolo.substitui ?? r.protocolo, { alinhamento: 'right' }),
    celula(0, 110, 291, 'INSCRIÇÃO ESTADUAL', emitente.ie),
    celula(290, 110, 245, 'INSCRIÇÃO ESTADUAL DO SUBSTITUTO TRIBUTÁRIO', emitente.iest),
    celula(534, 110, 208, 'CNPJ / CPF', emitente.documento, { alinhamento: 'right' }),
    celula(0, 133, 403, 'CÓDIGO DO REGIME TRIBUTÁRIO', r.crt),
    celula(402, 133, 340, 'TIPO DE REGIME DE APURAÇÃO DO IBS E DA CBS', r.regime),
  ]));
}

// rlbCanceladaDenegada: branco sobre cinza.
const bandaFaixa = (titulo: string) => solta(ALTURA_FAIXA, {
  vetores: [bloco(0, 3, LARGURA, 20, '#808080')],
  elementos: [t(0, 4, LARGURA, titulo, 16, { negrito: true, alinhamento: 'center', cor: '#FFFFFF' })],
});

const bandaContingencia = (c: NonNullable<DadosDANFE['protocolo']['contingencia']>) => solta(alturaContingencia(c), {
  vetores: [bloco(0, 3, LARGURA, 20, '#808080')],
  elementos: [
    t(0, 4, LARGURA, c.aviso, 16, { negrito: true, alinhamento: 'center', cor: '#FFFFFF' }),
    c.linha ? t(0, 24, LARGURA, c.linha, 9, { alinhamento: 'center' }) : null,
  ],
});

// Divisórias das colunas dos itens (rliItemColuna*).
const COLUNAS = [0, 149, 195, 251, 314, 378, 472, 593, LARGURA];

function bandaCabecalhoItens(continuacao: boolean): No {
  const titulos = ['DESCRIÇÃO DO PRODUTO / SERVIÇO', 'CST /\nCFOP', 'QTD / UN', 'VLR UNIT', 'VLR TOTAL', 'BASES DE CÁLCULO', 'ALÍQUOTAS', 'VALOR DOS TRIBUTOS'];
  return solta(ALTURA_CABECALHO_ITENS, juntar([
    secao(continuacao ? 'CONTINUAÇÃO DOS DADOS DOS PRODUTOS / SERVIÇOS' : 'DADOS DOS PRODUTOS / SERVIÇOS'),
    {
      vetores: COLUNAS.slice(0, -1).map((x, i) => caixa(x, 15, COLUNAS[i + 1]! - x + (i === 7 ? 0 : 1), 22)),
      elementos: titulos.map((s, i) => {
        const x = COLUNAS[i]!;
        const w = COLUNAS[i + 1]! - x;
        return memo(x + 2, s.includes('\n') ? 17 : 21, w - 4, s.split('\n'), 7, { negrito: true, alinhamento: 'center' });
      }),
    },
  ]));
}

/* ------------------------- quadros da 1ª página ------------------------- */

function bandaDestinatario({ destinatario: d, ide }: DadosDANFE): No {
  return solta(85, juntar([
    secao('DESTINATÁRIO / REMETENTE'),
    celula(0, 15, 420, 'NOME / RAZÃO SOCIAL', d.nome),
    celula(419, 15, 180, 'CNPJ / CPF', d.documento),
    celula(598, 15, 144, 'DATA DE EMISSÃO', ide.emissao),
    celula(0, 38, 360, 'ENDEREÇO', d.endereco),
    celula(359, 38, 160, 'BAIRRO / DISTRITO', d.bairro),
    celula(518, 38, 81, 'CEP', d.cep),
    celula(598, 38, 144, 'DATA DE ENTRADA / SAÍDA', ide.saida),
    celula(0, 61, 225, 'MUNICÍPIO', d.municipio),
    celula(224, 61, 125, 'FONE / FAX', d.fone),
    celula(348, 61, 40, 'UF', d.uf),
    celula(387, 61, 212, 'INSCRIÇÃO ESTADUAL', d.ie),
    celula(598, 61, 144, 'HORA DE SAÍDA', ide.horaSaida),
  ]));
}

function bandaLocal(nome: string, l: NonNullable<DadosDANFE['entrega']>): No {
  return solta(85, juntar([
    secao(`INFORMAÇÕES DO LOCAL DE ${nome}`),
    celula(0, 15, 420, 'NOME / RAZÃO SOCIAL', l.nome),
    celula(419, 15, 180, 'CNPJ / CPF', l.documento),
    celula(598, 15, 144, 'INSCRIÇÃO ESTADUAL', l.ie),
    celula(0, 38, 360, 'ENDEREÇO', l.endereco),
    celula(359, 38, 240, 'BAIRRO / DISTRITO', l.bairro),
    celula(598, 38, 144, 'CEP', l.cep),
    celula(0, 61, 360, 'MUNICÍPIO', l.municipio),
    celula(359, 61, 180, 'FONE / FAX', l.fone),
    celula(538, 61, 204, 'UF', l.uf),
  ]));
}

// DefinirFatura: a linha da fatura (com nFat, mesmo sem duplicatas) e 3 duplicatas por linha, em grupos de 246 px.
function bandaFatura(fat: DadosDANFE['fatura'], dups: DadosDANFE['duplicatas']): No {
  const topo = fat ? 15 + 23 : 15;
  return solta(topo + Math.ceil(dups.length / 3) * 23 + 1, juntar([
    secao('FATURA / DUPLICATAS'),
    ...(fat ? [
      celula(0, 15, 186, 'DADOS DA FATURA - NÚMERO', fat.numero),
      celula(185, 15, 185, 'VALOR ORIGINAL', fat.original),
      celula(369, 15, 185, 'VALOR DESCONTO', fat.desconto),
      celula(553, 15, LARGURA - 553, 'VALOR LÍQUIDO', fat.liquido),
    ] : []),
    ...dups.flatMap((d, i) => {
      const x = (i % 3) * 246;
      const y = topo + Math.floor(i / 3) * 23;
      return [
        celula(x, y, 98, 'FATURA/DUPLICATA', d.numero),
        celula(x + 97, y, 70, 'VENCIMENTO', d.vencimento),
        // A última da linha vai até a borda.
        celula(x + 166, y, i % 3 === 2 ? LARGURA - x - 166 : 81, 'VALOR', d.valor),
      ];
    }),
  ]));
}

/** Linha de 4 ou 5 células; `secaoTitulo` ausente = linha colada no quadro de cima (sem a linha de topo). */
function linhaCelulas(secaoTitulo: string | null, colunas: [number, number, string][], valores: string[]): No {
  const y = secaoTitulo ? 15 : 0;
  return solta(y + 24, juntar([
    ...(secaoTitulo ? [secao(secaoTitulo)] : []),
    ...colunas.map(([x, w, titulo], i) => celula(x, y, w, titulo, valores[i] ?? '', { topo: Boolean(secaoTitulo) })),
  ]));
}

function quadrosTotais(r: DadosDANFE['reforma']): No[] {
  const [produtos, frete, seguro, desconto, outras, nota] = r.totalNota;
  return [
    solta(62, juntar([
      secao('TOTAL DOS PRODUTOS E TOTAL DA NOTA'),
      celula(0, 15, 165, 'VALOR TOTAL DOS PRODUTOS', produtos!),
      celula(164, 15, 147, 'VALOR DO FRETE', frete!),
      celula(310, 15, 147, 'VALOR DO SEGURO', seguro!),
      celula(456, 15, 137, 'DESCONTO', desconto!),
      celula(592, 15, 150, 'OUTRAS DESPESAS', outras!),
      celula(0, 38, LARGURA, 'VALOR TOTAL DA NOTA', nota!),
    ])),
    linhaCelulas('TOTAL DO ICMS / IPI', [
      [0, 165, 'BASE DE CÁLCULO DO ICMS'], [164, 147, 'VALOR DO ICMS'], [310, 147, 'BASE DE CÁLCULO DO ICMS ST'],
      [456, 137, 'VALOR DO ICMS ST'], [592, 150, 'VALOR DO IPI'],
    ], r.totalICMSIPI),
    ...(r.fcpDifal ? [linhaCelulas(null, [
      [0, 185, 'VALOR DO FCP'], [184, 166, 'VALOR DO FCP RETIDO POR ST'],
      [349, 185, 'VALOR DO DIFAL NA UF DE DESTINO'], [533, 209, 'VALOR DO FCP NA UF DE DESTINO'],
    ], r.fcpDifal)] : []),
    ...(r.icmsMonofasico ? [linhaCelulas(null, [
      [0, 185, 'BC DO ICMS MONOFÁSICO'], [184, 166, 'VALOR DO ICMS MONOFÁSICO'],
      [349, 185, 'BC DO ICMS MONOFÁSICO POR RETENÇÃO'], [533, 209, 'VALOR DO ICMS MONOFÁSICO POR RETENÇÃO'],
    ], r.icmsMonofasico)] : []),
    linhaCelulas('TOTAL DO IBS / CBS / IS', [
      [0, 200, 'VALOR DA CBS'], [199, 181, 'VALOR DO IBS UF'], [379, 184, 'VALOR DO IBS MUNICÍPIO'], [562, 180, 'VALOR DO IMPOSTO SELETIVO'],
    ], r.totalIBSCBSIS),
    ...(r.ibscbsMonofasico ? [linhaCelulas(null, [
      [0, 185, 'VALOR DO IBS MONOFÁSICO'], [184, 128, 'VALOR DA CBS MONOFÁSICA'],
      [311, 244, 'VALOR DO IBS MONOFÁSICO POR RETENÇÃO'], [554, 188, 'VALOR DA CBS MONOFÁSICA POR RETENÇÃO'],
    ], r.ibscbsMonofasico)] : []),
    ...(r.issqn ? [linhaCelulas('CÁLCULO DO ISSQN', [
      [0, 208, 'INSCRIÇÃO MUNICIPAL'], [207, 178, 'VALOR TOTAL DOS SERVIÇOS'], [384, 178, 'BASE DE CÁLCULO DO ISSQN'], [561, 181, 'VALOR DO ISSQN'],
    ], [r.issqn.im, r.issqn.servicos, r.issqn.base, r.issqn.valor])] : []),
  ];
}

function bandaTransporte({ transporte: tr }: DadosDANFE): No {
  // Os memos dos volumes crescem 12 px por volume.
  const linhas = Math.max(1, tr.volumes.length);
  const alturaVol = 10 + linhas * 12 + 1;
  const volume = (x: number, w: number, titulo: string, valores: string[], alinhamento: Estilo['alinhamento'] = 'left'): Partes => ({
    vetores: [caixa(x, 61, w, alturaVol)],
    elementos: [t(x + 2, 62, w - 4, titulo, 7), memo(x + 3, 71, w - 6, valores, 10, { alinhamento, entrelinha: 12 / 10 })],
  });
  const v = tr.volumes;
  return solta(61 + alturaVol + 1, juntar([
    secao('TRANSPORTADOR / VOLUMES TRANSPORTADOS'),
    celula(0, 15, 223, 'RAZÃO SOCIAL', tr.nome),
    celula(222, 15, 103, 'FRETE POR CONTA', tr.frete),
    celula(324, 15, 104, 'CÓDIGO ANTT', tr.antt),
    celula(427, 15, 103, 'PLACA DO VEÍCULO', tr.placa),
    celula(529, 15, 61, 'UF', tr.ufPlaca),
    celula(589, 15, 153, 'CNPJ / CPF', tr.documento),
    celula(0, 38, 297, 'ENDEREÇO', tr.endereco),
    celula(296, 38, 179, 'MUNICÍPIO', tr.municipio),
    celula(474, 38, 58, 'UF', tr.uf),
    celula(531, 38, 211, 'INSCRIÇÃO ESTADUAL', tr.ie),
    volume(0, 119, 'QUANTIDADE', v.map((x) => x.quantidade), 'right'),
    volume(118, 148, 'ESPÉCIE', v.map((x) => x.especie)),
    volume(265, 119, 'MARCA', v.map((x) => x.marca)),
    volume(383, 133, 'NUMERAÇÃO', v.map((x) => x.numeracao)),
    volume(515, 111, 'PESO BRUTO', v.map((x) => x.pesoBruto), 'right'),
    volume(625, 117, 'PESO LÍQUIDO', v.map((x) => x.pesoLiquido), 'right'),
  ]));
}

/* ------------------------------- itens ------------------------------- */

/** DefinirTributo: rótulo, pontos até o valor e o valor encostado à direita. */
function tributo(x: number, y: number, largura: number, [rotulo, valor]: Tributo): Elemento[] {
  const ponto = larguraTexto('.', 7, HELVETICA);
  const pontos = Math.max(0, Math.floor((largura - larguraTexto(rotulo, 7, HELVETICA) - larguraTexto(valor, 7, HELVETICA) - 2) / ponto));
  return [t(x, y, largura, rotulo + '.'.repeat(pontos), 7), t(x, y, largura, valor, 7, { alinhamento: 'right' })];
}

/** rlbItem: altura mínima de 38 px, cresce com a descrição. */
function bandaItem(i: DadosDANFE['reforma']['itens'][number]): No {
  const descricao = quebrarTexto(i.descricao, 140, 8, HELVETICA);
  const infAd = i.infAd ? quebrarTexto(i.infAd, 140, 7, HELVETICA) : [];
  const topoInfAd = 1 + descricao.length * LINHA;
  const topoClassificacao = Math.max(topoInfAd + infAd.length * LINHA, 38 - LINHA - 1);
  const altura = Math.max(38, topoClassificacao + LINHA + 1, 1 + i.quantidade.length * LINHA + 1);
  const linhas = [0, 1, 2];
  return solta(altura, {
    vetores: [...COLUNAS.map((x) => vertical(x, 0, altura)), horizontal(altura)],
    elementos: [
      memo(2, 1, 140, descricao, 8),
      infAd.length ? memo(2, topoInfAd, 140, infAd, 7) : null,
      t(2, topoClassificacao, 146, i.classificacao, 7, { alinhamento: 'right' }),
      t(151, 1, 43, i.cst, 7),
      t(151, 10, 43, i.cfop, 7),
      memo(197, 1, 53, i.quantidade, 7, { alinhamento: 'center' }),
      t(253, 1, 60, i.valorUnitario, 7, { alinhamento: 'right' }),
      t(316, 1, 61, i.total, 7, { alinhamento: 'right' }),
      ...i.bases.flatMap((b, l) => tributo(380, 1 + l * LINHA, 91, b)),
      ...linhas.flatMap((l) => [
        ...tributo(474, 1 + l * LINHA, 56, i.aliquotas[l]![0]), t(530, 1 + l * LINHA, 6, '/', 7, { alinhamento: 'center' }),
        ...tributo(536, 1 + l * LINHA, 56, i.aliquotas[l]![1]),
        ...tributo(595, 1 + l * LINHA, 69, i.valores[l]![0]), t(664, 1 + l * LINHA, 6, '/', 7, { alinhamento: 'center' }),
        ...tributo(670, 1 + l * LINHA, 69, i.valores[l]![1]),
      ]),
    ],
  });
}

/* ---------------------------- dados adicionais ---------------------------- */

function bandaDadosAdicionais(d: DadosDANFE, linhas: string[]): No {
  const qr = d.reforma.qrCode;
  // DefinirQRCode: sem QR Code, o quadro do fisco vai até a borda.
  const larguraFisco = qr ? 245 : LARGURA - 366;
  const adicional = { entrelinha: LINHA_ADICIONAIS / FONTE_ADICIONAIS };
  const b = solta(ALTURA_ADICIONAIS, juntar([
    secao('DADOS ADICIONAIS', qr ? 611 : LARGURA),
    {
      vetores: [
        caixa(0, 15, 367, 86), caixa(366, 15, larguraFisco, 86),
        ...(qr ? [caixa(616, 2, 126, 99), bloco(617, 3, 124, 13, CINZA), horizontal(16, 616, LARGURA), ...qrCode(636, 18, 86, 80, qr)] : []),
      ],
      elementos: [
        t(2, 16, 363, 'INFORMAÇÕES COMPLEMENTARES', 7),
        memo(3, 25, 361, linhas, FONTE_ADICIONAIS, adicional),
        t(368, 16, larguraFisco - 4, 'RESERVADO AO FISCO', 7),
        memo(369, 25, larguraFisco - 6,
          quebrarTexto(d.fisco, larguraFisco - 6, FONTE_ADICIONAIS, HELVETICA).slice(0, LINHAS_ADICIONAIS), FONTE_ADICIONAIS, adicional),
        qr ? t(617, 4, 124, 'QR CODE', 9, { negrito: true, alinhamento: 'center' }) : null,
        d.protocolo.homologacao ? t(0, 49, LARGURA, d.protocolo.homologacao, 19, { negrito: true, alinhamento: 'center' }) : null,
      ],
    },
  ]));
  // No pé da página não sobra altura depois do canvas e o pdfmake descarta o texto que não cabe:
  // os textos vêm antes do canvas, medidos a partir do topo.
  const [canvas, ...textos] = b.stack as No[];
  const desce = (n: No) => ({ ...n, relativePosition: { x: n.relativePosition.x, y: n.relativePosition.y + pt(ALTURA_ADICIONAIS) } });
  return { ...b, stack: [...textos.map(desce), canvas] };
}

const bandaRodape = (sistema: string) => solta(ALTURA_RODAPE, {
  vetores: [],
  elementos: [sistema ? t(372, 1, 370, sistema, 6, { alinhamento: 'right' }) : null],
});

// rlbContinuacao: começa na 2ª página e quebra com o texto.
function bandaContinuacao(linhas: string[]): No {
  return {
    stack: [
      solta(15, secao('CONTINUAÇÃO DAS INFORMAÇÕES COMPLEMENTARES')),
      {
        table: {
          widths: [pt(LARGURA) - 2 * ESPESSURA],
          body: [[{
            stack: linhas.map((l) => ({
              text: l || ' ', noWrap: true, font: HELVETICA, fontSize: fonte(FONTE_ADICIONAIS), lineHeight: LINHA_ADICIONAIS / FONTE_ADICIONAIS,
              margin: [pt(3), 0, 0, 0],
            })),
            margin: [0, pt(2), 0, pt(2)],
          }]],
        },
        layout: {
          hLineWidth: () => ESPESSURA, vLineWidth: () => ESPESSURA, hLineColor: () => '#000000', vLineColor: () => '#000000',
          paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0,
        },
      },
    ],
  };
}

/* ------------------------------ documento ------------------------------ */

const fim = (): No => ({ id: 'fim', canvas: [{ type: 'rect', x: 0, y: 0, w: 1, h: 0, color: '#ffffff', fillOpacity: 0 }] });

/** docDefinition do pdfmake, bandas na ordem do Top no .dfm. */
export function documentoDANFEReforma(d: DadosDANFE): No {
  const faixa = d.protocolo.faixa;
  const contingencia = d.protocolo.contingencia;
  const r = d.reforma;
  const topo = ALTURA_EMITENTE + (faixa ? ALTURA_FAIXA : 0) + (contingencia ? alturaContingencia(contingencia) : 0) + ALTURA_CABECALHO_ITENS;
  // Column headers do Fortes, na ordem do .dfm: faixa, contingência, cabeçalho dos itens.
  const cabecalhos = (continuacao: boolean) =>
    [...(faixa ? [bandaFaixa(faixa)] : []), ...(contingencia ? [bandaContingencia(contingencia)] : []), bandaCabecalhoItens(continuacao)];

  // DefinirDadosAdicionais: o que não cabe no memo vai para a continuação.
  const adicionais = quebrarTexto(d.dadosAdicionais, 361, FONTE_ADICIONAIS, HELVETICA);
  const resto = adicionais.slice(LINHAS_ADICIONAIS).join(' ');
  const [primeiro, ...outros] = r.itens;

  const blocos: No[] = [
    // A margem superior reserva emitente + faixa + cabeçalho dos itens (páginas 2 em diante).
    // Na 1ª página o fundo tem canhoto + emitente: falta a diferença.
    // Com a faixa de contingência o topo passa do canhoto + emitente: a margem negativa sobe o fluxo.
    { canvas: [], margin: [0, pt(ALTURA_CANHOTO + ALTURA_EMITENTE - topo), 0, 0] },
    bandaDestinatario(d),
    ...(d.retirada ? [bandaLocal('RETIRADA', d.retirada)] : []),
    ...(d.entrega ? [bandaLocal('ENTREGA', d.entrega)] : []),
    ...(d.fatura || d.duplicatas.length ? [bandaFatura(d.fatura, d.duplicatas)] : []),
    ...quadrosTotais(r),
    ...(r.exibeTransporte ? [bandaTransporte(d)] : []),
    // Faixa e cabeçalho dos itens não se separam do primeiro item.
    { unbreakable: true, stack: [...cabecalhos(false), ...(primeiro ? [bandaItem(primeiro)] : [])] },
    ...outros.map(bandaItem),
    ...(resto ? [bandaContinuacao(quebrarTexto(resto, 736, FONTE_ADICIONAIS, HELVETICA))] : []),
  ];

  const fixo = (y: number, stack: No[]): No => ({ stack, absolutePosition: { x: MARGEM, y } });
  const rodape = (altura: number) => fixo(altura - MARGEM - pt(ALTURA_RODAPE), [bandaRodape(d.sistema)]);

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [MARGEM, MARGEM + pt(topo), MARGEM_DIREITA, MARGEM + pt(ALTURA_RODAPE)],
    info: { title: d.ide.chaveNumerica },
    defaultStyle: { font: HELVETICA, fontSize: fonte(9) },
    // A continuação é sempre o último bloco.
    content: blocos.flatMap((b, i) => [{ ...b, id: resto && i === blocos.length - 1 ? 'continuacao' : 'bloco' }, fim()]),
    background: (pagina: number, tamanho: { height: number }) => (pagina === 1
      ? [
        fixo(MARGEM, [...bandaCanhoto(d), bandaEmitente(d)]),
        fixo(tamanho.height - MARGEM - pt(ALTURA_RODAPE + ALTURA_ADICIONAIS),
          [bandaDadosAdicionais(d, adicionais.slice(0, LINHAS_ADICIONAIS))]),
        rodape(tamanho.height),
      ]
      : [
        fixo(MARGEM, [bandaEmitente(d), ...cabecalhos(true)]),
        rodape(tamanho.height),
      ]),
    // "FOLHA n/total" (rlsPagina e rlsUltimaPagina): só o cabeçalho conhece o total.
    header: (pagina: number, total: number) => ({
      columns: [
        { width: pt(40), text: `FOLHA ${pagina}`, font: HELVETICA, fontSize: fonte(8), alignment: 'right', noWrap: true },
        { width: pt(26), text: `/${total}`, font: HELVETICA, fontSize: fonte(8), noWrap: true },
      ],
      columnGap: 0,
      absolutePosition: { x: MARGEM + pt(285), y: MARGEM + pt((pagina === 1 ? ALTURA_CANHOTO : 0) + 77) },
    }),
    pageBreakBefore: (no: No, vizinhos: { getFollowingNodesOnPage(): No[] }) => {
      if (no.pageNumbers[0] !== 1) return false;
      // rlbContinuacaoBeforePrint: na 1ª página pede página nova.
      if (no.id === 'continuacao') return true;
      if (no.id !== 'bloco') return false;
      // Na 1ª página os dados adicionais ocupam o pé: o bloco que os invadiria vai para a página seguinte.
      const marca = vizinhos.getFollowingNodesOnPage().find((n) => n.id === 'fim');
      const limite = no.startPosition.pageInnerHeight + MARGEM + pt(topo) - pt(ALTURA_ADICIONAIS);
      return !marca || marca.startPosition.top > limite + 0.5;
    },
  };
}
