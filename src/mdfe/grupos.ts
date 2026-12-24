// Helpers de tag do MDF-e. Copiados de src/cte/grupos.ts: src/mdfe/ importa só de src/comum/.
import type { Documento } from './model.ts';
import { ErroDFe } from '../comum/erros.ts';
import { tag } from '../comum/xml.ts';

export const V2 = { casas: 2 };
export const V3 = { casas: 3 };
export const OB = { obrigatorio: true };
export const OB2 = { obrigatorio: true, casas: 2 };
export const OB4 = { obrigatorio: true, casas: 4 };
export const OB6 = { obrigatorio: true, casas: 6 };

export const digitos = (s: string | undefined) => s?.replace(/\D/g, '');
export const alfanum = (s: string | undefined) => s?.replace(/[^0-9A-Za-z]/g, '').toUpperCase();

/** `CNPJ`, senão `CPF`; sem nenhum dos dois, `tag` lança por campo obrigatório vazio. */
export function doc(d: Documento): string {
  if (d.CNPJ) return tag('CNPJ', alfanum(d.CNPJ), OB);
  return tag('CPF', digitos(d.CPF), OB);
}

/** Quantidade de itens de uma lista entre `min` e `max` (o `maxOccurs` do XSD); fora disso, `ErroDFe`. */
export function limite(nome: string, lista: unknown[] | undefined, min: number, max: number) {
  const n = lista?.length ?? 0;
  if (n < min || n > max) throw new ErroDFe('validacao', `${nome}: ${max === Infinity ? `ao menos ${min}` : `de ${min} a ${max}`} itens; tem ${n}`);
}
