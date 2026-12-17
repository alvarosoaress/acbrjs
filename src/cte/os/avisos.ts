// Alertas que o ACBr só registra (wAlerta) e que não impedem a geração. A SEFAZ decide se rejeita.
import type { CTeOS } from './model.ts';
import type { Documento } from '../tipos.ts';
import { chaveValida, cnpjValido, cpfValido, municipioValido } from '../../comum/validadores.ts';

export { chaveValida, cnpjValido, cpfValido, municipioValido };

/** Avisos sobre o CT-e OS. Lista vazia: nada a avisar. A IE não é conferida. */
export function verificar(cte: CTeOS): string[] {
  const avisos: string[] = [];
  const mun = (campo: string, v: string | undefined) => v && !municipioValido(v) && avisos.push(`${campo} inválido: ${v}`);
  const ch = (campo: string, v: string | undefined) => v && !chaveValida(v) && avisos.push(`${campo} inválida: ${v}`);
  const doc = (campo: string, d: Documento | undefined) => {
    if (d?.CNPJ && !cnpjValido(d.CNPJ)) avisos.push(`${campo}/CNPJ inválido: ${d.CNPJ}`);
    if (d?.CPF && !cpfValido(d.CPF)) avisos.push(`${campo}/CPF inválido: ${d.CPF}`);
  };
  const { ide, emit, toma, infCTeNorm: n } = cte;

  mun('ide/cMunEnv', ide.cMunEnv);
  mun('ide/cMunIni', ide.cMunIni);
  mun('ide/cMunFim', ide.cMunFim);
  mun('emit/enderEmit/cMun', emit.enderEmit.cMun);
  if (toma?.enderToma.UF !== 'EX') mun('toma/enderToma/cMun', toma?.enderToma.cMun);

  doc('emit', { CNPJ: emit.CNPJ });
  // Tomador estrangeiro vai com CNPJ zerado.
  if (toma?.enderToma.UF !== 'EX') doc('toma', toma);
  doc('veic/prop', n?.rodoOS?.veic?.prop);
  cte.autXML?.forEach((a, i) => doc(`autXML[${i}]`, a));
  doc('infRespTec', cte.infRespTec && { CNPJ: cte.infRespTec.CNPJ });

  n?.infDocRef?.forEach((d, i) => 'chBPe' in d && ch(`infDocRef[${i}]/chBPe`, d.chBPe));
  ch('infCteSub/chCte', n?.infCteSub?.chCte);
  ch('refCTeCanc', n?.refCTeCanc);
  n?.infGTVe?.forEach((g, i) => ch(`infGTVe[${i}]/chCTe`, g.chCTe));
  cte.infCteComp?.forEach((c, i) => ch(`infCteComp[${i}]`, c));
  ide.gPagAntecipado?.forEach((c, i) => ch(`gPagAntecipado[${i}]`, c));
  return avisos;
}
