import { ErroDFe } from '../comum/erros.ts';
import type { InfModal } from './modelModais.ts';

/** Provisório: o `infModal` entra na parte 03. */
export function gerarInfModal(_m: InfModal): string {
  throw new ErroDFe('validacao', 'infModal entra na parte 03');
}
