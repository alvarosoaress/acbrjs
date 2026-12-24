import { dataHoraUF, dec, limparTexto, type UF } from './util.ts';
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

/**
 * `dhCont` e `xJust` do `ide`: obrigatórios com `exige` (por padrão, tpEmis diferente de 1) e proibidos sem ele.
 * O ACBr não confere; o XSD manda "informar apenas para tpEmis diferente de 1".
 */
export function contingencia(ide: { tpEmis: string; dhCont?: Date; xJust?: string }, uf: UF, exige = ide.tpEmis !== '1'): string {
  if (!exige) {
    if (ide.dhCont || ide.xJust) throw new ErroDFe('validacao', `dhCont e xJust não podem ser informados com tpEmis ${ide.tpEmis}`);
    return '';
  }
  const xJust = limparTexto(ide.xJust ?? '');
  if (xJust && (xJust.length < 15 || xJust.length > 256)) throw new ErroDFe('validacao', `xJust deve ter de 15 a 256 caracteres; tem ${xJust.length}`);
  return tag('dhCont', ide.dhCont && dataHoraUF(ide.dhCont, uf), { obrigatorio: true }) + tag('xJust', xJust, { obrigatorio: true });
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
  return xml.match(new RegExp(`<(?:\\w+:)?${nome}(?:\\s[^<>]*)?>([^<]*)</(?:\\w+:)?${nome}>`))?.[1];
}
