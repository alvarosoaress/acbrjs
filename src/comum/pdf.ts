/**
 * Primitivas de desenho dos documentos auxiliares (DACTE, DANFE) em pdfmake.
 *
 * Coordenadas em px do .dfm do Fortes (96 dpi), relativas ao canto da banda,
 * convertidas para pt aqui. Uma "banda" é uma TRLBand: um canvas que reserva
 * a altura no fluxo, com os textos em relativePosition.
 */
import { createRequire } from 'node:module';
import pdfmake from 'pdfmake';
import QRCode from 'qrcode';

// Nós do docDefinition do pdfmake, que não publica tipos na 0.3.
export type No = Record<string, any>;
export interface Elemento { x: number; y: number; no: No }
export type Familia = 'Times' | 'Helvetica' | 'Courier';
export interface Estilo {
  altura?: number;
  negrito?: boolean;
  alinhamento?: 'left' | 'center' | 'right';
  fonte?: Familia;
  cor?: string;
  quebra?: boolean;
  entrelinha?: number;
  largura?: number | null;
  colSpan?: number;
}

export const LARGURA_BANDA = 742;
export const ESPESSURA = 0.75;
export const TIMES = 'Times';
export const HELVETICA = 'Helvetica';
export const MM = 72 / 25.4;

// A altura de linha do AFM das fontes padrão não tem espaçamento; o Fortes
// usa a métrica do Windows (~1,1 em). Sem o fator, memos se sobrepõem.
export const ENTRELINHA: Record<Familia, number> = { Times: 1.25, Helvetica: 1.2, Courier: 1.4 };

export const pt = (px: number) => px * 0.75;
// Font.Height do .dfm: altura do caractere em px.
export const fonte = (altura: number) => Math.abs(altura) * 0.75;

// As fontes padrão do PDF só codificam WinAnsi (cp1252); o resto vira '?'.
const CP1252_EXTRAS = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
export function paraWinAnsi(valor: unknown): string {
  return String(valor ?? '').replace(/[^\n\x20-\x7E\xA0-\xFF]/gu, (c) => {
    if (CP1252_EXTRAS.includes(c)) return c;
    return c === '\t' ? ' ' : '?';
  });
}

/* --------------------------- primitivas --------------------------- */

/** TRLLabel/TRLMemo numa caixa de largura fixa; largura null = até a borda direita. */
export function texto(x: number, y: number, largura: number | null, conteudo: string | string[], estilo: Estilo = {}): Elemento {
  const linhas = Array.isArray(conteudo) ? conteudo.join('\n') : conteudo;
  const familia = estilo.fonte ?? TIMES;
  const variasLinhas = estilo.quebra === true || String(linhas ?? '').includes('\n');
  return {
    x,
    y,
    no: {
      columns: [{
        width: pt(largura ?? LARGURA_BANDA - x - 2),
        text: paraWinAnsi(linhas),
        font: familia,
        fontSize: fonte(estilo.altura ?? 9),
        bold: Boolean(estilo.negrito),
        alignment: estilo.alinhamento ?? 'left',
        color: estilo.cor ?? '#000000',
        lineHeight: estilo.entrelinha ?? (variasLinhas ? ENTRELINHA[familia] : 1),
        // noWrap do pdfmake também ignora '\n': memo nunca usa.
        noWrap: !variasLinhas,
        preserveLeadingSpaces: true,
      }],
      columnGap: 0,
    },
  };
}

export const rotulo = (x: number, y: number, conteudo: string, estilo: Estilo = {}) =>
  texto(x, y, estilo.largura ?? null, conteudo, { altura: 7, ...estilo });

export function linha(x1: number, y1: number, x2: number, y2: number, pontilhada = false): No {
  const vetor: No = { type: 'line', x1: pt(x1), y1: pt(y1), x2: pt(x2), y2: pt(y2), lineWidth: ESPESSURA, lineColor: '#000000' };
  if (pontilhada) vetor.dash = { length: 1, space: 2 };
  return vetor;
}
export const horizontal = (y: number, x1 = 0, x2 = LARGURA_BANDA, pontilhada = false) => linha(x1, y, x2, y, pontilhada);
export const vertical = (x: number, y1: number, y2: number) => linha(x, y1, x, y2);
/** Retângulo preenchido. */
export const bloco = (x: number, y: number, largura: number, altura: number, cor = '#000000'): No =>
  ({ type: 'rect', x: pt(x), y: pt(y), w: pt(largura), h: pt(altura), color: cor });
/** Retângulo só com o contorno (TRLDraw sem DrawKind). */
export const caixa = (x: number, y: number, largura: number, altura: number): No =>
  ({ type: 'rect', x: pt(x), y: pt(y), w: pt(largura), h: pt(altura), lineWidth: ESPESSURA, lineColor: '#000000' });

export interface Bordas { esquerda: boolean; topo: boolean; direita: boolean; base: boolean }
const TODAS: Bordas = { esquerda: true, topo: true, direita: true, base: true };

export function banda(altura: number, { bordas = TODAS as Bordas | null, vetores = [] as No[], elementos = [] as (Elemento | null)[] } = {}): No {
  const h = pt(altura);
  // Retângulo invisível: reserva a altura da banda no fluxo.
  const canvas: No[] = [{ type: 'rect', x: 0, y: 0, w: pt(LARGURA_BANDA), h, color: '#ffffff', fillOpacity: 0 }];
  if (bordas?.topo) canvas.push(horizontal(0));
  if (bordas?.base) canvas.push(horizontal(altura));
  if (bordas?.esquerda) canvas.push(vertical(0, 0, altura));
  if (bordas?.direita) canvas.push(vertical(LARGURA_BANDA, 0, altura));
  canvas.push(...vetores);
  return {
    unbreakable: true,
    stack: [
      { canvas },
      // Depois do canvas o cursor está na base: y volta a altura inteira.
      ...elementos.filter((e) => e !== null).map((e) => ({ ...e.no, relativePosition: { x: pt(e.x), y: pt(e.y) - h } })),
    ],
  };
}

/* ------------- tabelas com moldura (bandas que crescem) ------------- */

export const layoutMoldura = {
  hLineWidth: (_i?: number) => ESPESSURA,
  vLineWidth: () => ESPESSURA,
  hLineColor: () => '#000000',
  vLineColor: () => '#000000',
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};

/** Rótulo e valor de um campo dividem a caixa no Fortes: some a linha entre eles. */
export const semLinhaInterna = (semTraco: number[]) =>
  ({ ...layoutMoldura, hLineWidth: (i?: number) => (semTraco.includes(i ?? -1) ? 0 : ESPESSURA) });

/** Larguras em px; as linhas verticais entram na conta para fechar em `total` px. */
export function larguras(colunasPx: number[], total = LARGURA_BANDA): number[] {
  const linhas = (colunasPx.length + 1) * ESPESSURA;
  const soma = colunasPx.reduce((s, c) => s + c, 0);
  const fator = (pt(total) - linhas) / pt(soma);
  return colunasPx.map((c) => pt(c) * fator);
}

export function celula(conteudo: string | string[], estilo: Estilo = {}, margem = [3, 2, 3, 2]): No {
  const familia = estilo.fonte ?? TIMES;
  return {
    text: paraWinAnsi(Array.isArray(conteudo) ? conteudo.join('\n') : conteudo),
    font: familia,
    fontSize: fonte(estilo.altura ?? 9),
    lineHeight: estilo.entrelinha ?? ENTRELINHA[familia],
    bold: Boolean(estilo.negrito),
    alignment: estilo.alinhamento ?? 'left',
    color: estilo.cor ?? '#000000',
    preserveLeadingSpaces: true,
    margin: margem.map(pt),
    colSpan: estilo.colSpan,
  };
}

/* ----------------------------- Code 128 ----------------------------- */

const CODE128 = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

/** Símbolos Code 128 com checksum e STOP: subconjunto C para dígitos em par (a chave), B no resto. */
export function simbolosCode128(valor: string): number[] {
  const simbolos: number[] = [];
  if (/^\d+$/.test(valor) && valor.length % 2 === 0) {
    simbolos.push(105);
    for (let i = 0; i < valor.length; i += 2) simbolos.push(Number(valor.slice(i, i + 2)));
  } else {
    simbolos.push(104);
    for (const c of valor) {
      const codigo = c.charCodeAt(0);
      simbolos.push(codigo >= 32 && codigo <= 127 ? codigo - 32 : 0);
    }
  }
  const soma = simbolos.reduce((s, sim, i) => s + sim * (i || 1), 0);
  simbolos.push(soma % 103, 106);
  return simbolos;
}

/** Barras encaixadas na caixa, com 1 px de margem lateral como o TRLBarcode. */
export function codigoBarras(x: number, y: number, largura: number, altura: number, conteudo: string): No[] {
  if (!conteudo) return [];
  const modulos = simbolosCode128(conteudo).map((s) => CODE128[s]!).join('').split('').map(Number);
  const modulo = (largura - 2) / modulos.reduce((s, l) => s + l, 0);
  const vetores: No[] = [];
  let cursor = x + 1;
  modulos.forEach((l, i) => {
    if (i % 2 === 0) vetores.push(bloco(cursor, y, l * modulo, altura)); // pares são barras
    cursor += l * modulo;
  });
  return vetores;
}

/** QR Code vetorial, centralizado na caixa; módulos vizinhos da linha viram um retângulo. */
export function qrCode(x: number, y: number, largura: number, altura: number, conteudo: string): No[] {
  const qr = QRCode.create(conteudo, { errorCorrectionLevel: 'M' });
  const tamanho = qr.modules.size;
  const lado = Math.min(largura, altura);
  const modulo = lado / tamanho;
  const x0 = x + (largura - lado) / 2;
  const y0 = y + (altura - lado) / 2;
  const vetores: No[] = [];
  for (let l = 0; l < tamanho; l++) {
    let inicio = -1;
    for (let c = 0; c <= tamanho; c++) {
      const escuro = c < tamanho && Boolean(qr.modules.get(l, c));
      if (escuro && inicio < 0) inicio = c;
      if (!escuro && inicio >= 0) {
        // 2% a mais na altura evita frestas brancas entre linhas.
        vetores.push(bloco(x0 + inicio * modulo, y0 + l * modulo, (c - inicio) * modulo, modulo * 1.02));
        inicio = -1;
      }
    }
  }
  return vetores;
}

/* ------------------------------ fontes ------------------------------ */

// Fontes padrão do PDF (o PDFKit já as conhece), as mesmas do filtro PDF do Fortes.
const FONTES = {
  Times: { normal: 'Times-Roman', bold: 'Times-Bold', italics: 'Times-Italic', bolditalics: 'Times-BoldItalic' },
  Helvetica: { normal: 'Helvetica', bold: 'Helvetica-Bold', italics: 'Helvetica-Oblique', bolditalics: 'Helvetica-BoldOblique' },
  Courier: { normal: 'Courier', bold: 'Courier-Bold', italics: 'Courier-Oblique', bolditalics: 'Courier-BoldOblique' },
};
const NOMES_FONTES = new Set(Object.values(FONTES).flatMap((f) => Object.values(f)));
pdfmake.setFonts(FONTES);
// O pdfmake passa o nome da fonte padrão pela política de disco. Fora isso,
// nada de rede ou disco: o logo vai como data URI.
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((caminho) => NOMES_FONTES.has(caminho));

/** PDF de um docDefinition do pdfmake. */
export const gerarPdf = (documento: No): Promise<Buffer> => pdfmake.createPdf(documento).getBuffer();

// O pdfkit do próprio pdfmake mede o texto com a mesma métrica (AFM) do PDF.
let medidor: { font(nome: string): unknown; fontSize(t: number): unknown; widthOfString(s: string): number } | undefined;

function medir(altura: number, familia: Familia) {
  if (!medidor) {
    const exigir = createRequire(createRequire(import.meta.url).resolve('pdfmake'));
    const PDFDocument = exigir('pdfkit');
    medidor = new (PDFDocument.default ?? PDFDocument)({ autoFirstPage: false });
  }
  medidor!.font(FONTES[familia].normal);
  medidor!.fontSize(fonte(altura));
  return medidor!;
}

/** Largura do texto em px, na fonte normal. */
export const larguraTexto = (conteudo: string, altura: number, familia: Familia = TIMES) =>
  medir(altura, familia).widthOfString(paraWinAnsi(conteudo)) / 0.75;

/**
 * Quebra o texto em linhas que cabem em `larguraPx`, na última palavra que cabe.
 * Serve para dividir um memo entre duas caixas, o que o pdfmake não faz.
 */
export function quebrarTexto(conteudo: string, larguraPx: number, altura: number, familia: Familia = TIMES): string[] {
  const m = medir(altura, familia);
  const limite = pt(larguraPx);
  const cabe = (s: string) => m.widthOfString(s) <= limite;
  const linhas: string[] = [];
  for (const paragrafo of paraWinAnsi(conteudo).split('\n')) {
    let atual = '';
    for (let palavra of paragrafo.split(' ')) {
      const junto = atual ? `${atual} ${palavra}` : palavra;
      if (cabe(junto)) { atual = junto; continue; }
      if (atual) linhas.push(atual);
      // Palavra maior que a linha: corta nos caracteres.
      while (!cabe(palavra) && palavra.length > 1) {
        // Maior prefixo que cabe (mínimo 1), achado do começo: dobra o tamanho e depois busca binária.
        let n = 1, passo = 1, hi = palavra.length - 1;
        while (n + passo <= hi && cabe(palavra.slice(0, n + passo))) { n += passo; passo *= 2; }
        hi = Math.min(hi, n + passo - 1);
        while (n < hi) {
          const meio = Math.ceil((n + hi) / 2);
          if (cabe(palavra.slice(0, meio))) n = meio; else hi = meio - 1;
        }
        linhas.push(palavra.slice(0, n));
        palavra = palavra.slice(n);
      }
      atual = palavra;
    }
    linhas.push(atual);
  }
  return linhas;
}
