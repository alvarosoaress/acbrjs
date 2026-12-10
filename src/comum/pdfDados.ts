/**
 * Leitura do XML e máscaras do ACBr para os documentos auxiliares (DACTE, DANFE).
 * O desenho fica em pdf.ts.
 */
import { DOMParser } from '@xmldom/xmldom';
import { ErroDFe } from './erros.ts';

// Mesmo formato do xml2js com explicitArray:false: texto puro vira string;
// com atributo, { _, $ }; repetido, array.
export type No = any;

function paraObjeto(el: Element): No {
  const filhos: Element[] = [];
  for (let i = 0; i < el.childNodes.length; i++) {
    const n = el.childNodes.item(i);
    if (n?.nodeType === 1) filhos.push(n as Element);
  }
  const attrs: Record<string, string> = {};
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes.item(i);
    if (a) attrs[a.name] = a.value;
  }
  const temAttrs = Object.keys(attrs).length > 0;
  if (!filhos.length && !temAttrs) return el.textContent ?? '';
  const o: No = {};
  if (temAttrs) o.$ = attrs;
  if (!filhos.length) o._ = el.textContent ?? '';
  for (const f of filhos) {
    const v = paraObjeto(f);
    const k = f.localName;
    o[k] = k in o ? [].concat(o[k], v) : v;
  }
  return o;
}

/** O XML como objeto, com a raiz na chave do nome dela. `erro` é a mensagem para XML malformado. */
export function lerRaiz(xml: string, erro: string): No {
  try {
    const doc = new DOMParser({ errorHandler: { error: (m: string) => { throw new Error(m); }, fatalError: (m: string) => { throw new Error(m); } } })
      .parseFromString(xml, 'text/xml');
    const el = doc.documentElement;
    return el ? { [el.localName]: paraObjeto(el) } : {};
  } catch (causa) {
    throw new ErroDFe('validacao', erro, { cause: causa });
  }
}

export const comoArray = (v: No): No[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
export const texto = (v: No): string => (v === undefined || v === null ? '' : typeof v === 'object' ? texto(v._) : String(v));
export const numero = (v: No) => { const n = Number(texto(v).trim()); return Number.isFinite(n) ? n : 0; };
export const inteiro = (v: No) => { const n = parseInt(texto(v).trim(), 10); return Number.isFinite(n) ? n : 0; };

/* -------------- formatação (máscaras da ACBr) -------------- */

export const soNumeros = (v: No) => texto(v).replace(/\D/g, '');
export const valor = (v: No, casas = 2) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(numero(v));
// FormatFloat('000,000,000', n)
export const formatarNumero = (v: No) => String(inteiro(v)).padStart(9, '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const formatarChave = (v: No) => soNumeros(v).replace(/(\d{4})(?=\d)/g, '$1 ').trim();

/** Mantém o horário e o fuso do XML, como a ACBr (não converte para o fuso local). */
export function dataHora(iso: No, comHora = true): string {
  const v = texto(iso).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}:\d{2}))?/.exec(v);
  if (!m) return v;
  return `${m[3]}/${m[2]}/${m[1]}` + (comHora && m[4] ? ` ${m[4]}` : '');
}

export function cep(v: No): string {
  let d = soNumeros(v);
  if (!d) return '';
  if (d.length < 5) d = d.padStart(5, '0');
  d = d.length === 5 ? d.padEnd(8, '0') : d.padStart(8, '0');
  return `${d.slice(0, 5)}-${d.slice(5, 8)}`;
}

export function cnpjCpf(v: No): string {
  const d = soNumeros(v);
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  return texto(v);
}

/** FormatarFone da ACBr: a máscara depende da quantidade de dígitos. */
export function formatarFone(v: No): string {
  let fone = soNumeros(v);
  const comecaComZero = fone.startsWith('0');
  fone = fone.replace(/^0+/, '');
  if (!fone) return '';
  if (fone.length > 12) fone = fone.slice(0, 2) + fone.slice(2).replace(/^0+/, '');
  const mascara =
    fone.length === 9 ? '*****-****'
    : fone.length === 10 ? (comecaComZero && fone.slice(1, 3) === '00' ? '****-***-****' : '(**)****-****')
    : fone.length === 11 ? '(**)*****-****'
    : fone.length === 12 ? '+**(**)****-****'
    : fone.length > 12 ? '+**(**)*****-****'
    : '****-****';
  // Preenche da direita; para no primeiro '*' sem dígito, mas os literais
  // antes dele (o "(" do DDD) entram.
  const digitos = fone.split('');
  let r = '';
  for (let i = mascara.length - 1; i >= 0; i--) {
    if (mascara[i] !== '*') r = mascara[i] + r;
    else if (digitos.length) r = digitos.pop() + r;
    else break;
  }
  return digitos.join('') + r;
}

// Quebras que a ACBr reconhece em texto livre: <BR> e '|'.
export const quebraLinhas = (v: No) => texto(v).replace(/&lt;BR&gt;|<BR>/gi, '\n').replace(/\|/g, '\n').replace(/\r\n?/g, '\n');

/* ------------------------------- logo ------------------------------- */

function dimensoesImagem(b: Buffer): { tipo: string; largura: number; altura: number } | null {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { tipo: 'png', largura: b.readUInt32BE(16), altura: b.readUInt32BE(20) };
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marcador = b[i + 1]!;
      if (marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador)) {
        return { tipo: 'jpeg', largura: b.readUInt16BE(i + 7), altura: b.readUInt16BE(i + 5) };
      }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

/** PNG ou JPEG, em Buffer ou base64 (com ou sem `data:`), como data URI com as dimensões. Inválido vira null. */
export function normalizarLogo(logo: Uint8Array | string | undefined) {
  if (!logo) return null;
  let buffer: Buffer;
  if (typeof logo === 'string') {
    const base64 = logo.trim().replace(/^data:image\/[a-z]+;base64,/i, '').replace(/\s/g, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
    buffer = Buffer.from(base64, 'base64');
  // Vindo de outra thread, o Buffer chega como Uint8Array.
  } else buffer = Buffer.from(logo.buffer, logo.byteOffset, logo.byteLength);
  const d = dimensoesImagem(buffer);
  if (!d || !d.largura || !d.altura) return null;
  return { uri: `data:image/${d.tipo};base64,${buffer.toString('base64')}`, largura: d.largura, altura: d.altura };
}
