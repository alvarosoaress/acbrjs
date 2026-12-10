import { dec, limparTexto } from './util.ts';
import { ErroDFe } from './erros.ts';

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface OpcoesTag {
  obrigatorio?: boolean;
  /** Casas decimais de um number. Sem isso o number sai como inteiro. */
  casas?: number;
}

/**
 * Uma tag com texto. Opcional vazia ou com number 0 é omitida.
 * Obrigatória vazia gera erro; obrigatória com 0 sai normalmente.
 */
export function tag(nome: string, valor: string | number | undefined, { obrigatorio = false, casas }: OpcoesTag = {}): string {
  const vazio = valor === undefined || valor === '' || (typeof valor === 'string' && limparTexto(valor) === '');
  if (vazio || (!obrigatorio && valor === 0)) {
    if (obrigatorio) throw new ErroDFe('validacao', `Campo obrigatório vazio: ${nome}`);
    return '';
  }
  const texto = typeof valor === 'number' ? (casas === undefined ? String(valor) : dec(valor, casas)) : limparTexto(valor);
  return `<${nome}>${esc(texto)}</${nome}>`;
}

/** Um grupo de tags. Sem filhos, o grupo é omitido. */
export function grupo(nome: string, filhos: (string | false | undefined)[], attrs: Record<string, string> = {}): string {
  const corpo = filhos.filter(Boolean).join('');
  if (!corpo) return '';
  const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  return `<${nome}${a}>${corpo}</${nome}>`;
}

/** Texto da primeira tag com esse nome, com ou sem prefixo. Serve para respostas simples da SEFAZ. */
export function lerTag(xml: string, nome: string): string | undefined {
  return xml.match(new RegExp(`<(?:\\w+:)?${nome}(?:\\s[^>]*)?>([^<]*)</(?:\\w+:)?${nome}>`))?.[1];
}
