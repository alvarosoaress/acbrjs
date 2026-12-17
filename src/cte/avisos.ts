// Alertas que o ACBr só registra (wAlerta) e que não impedem a geração. A SEFAZ decide se rejeita.
import type { CTe } from './model.ts';
import type { Documento } from './tipos.ts';
import { chaveValida, cnpjValido, cpfValido, municipioValido } from '../comum/validadores.ts';

/** Avisos sobre o CT-e modelo 57. Lista vazia: nada a avisar. A IE não é conferida. */
export function verificar(cte: CTe): string[] {
  const avisos: string[] = [];
  const mun = (campo: string, v: string | undefined, uf?: string) =>
    v && uf !== 'EX' && !municipioValido(v) && avisos.push(`${campo} inválido: ${v}`);
  const ch = (campo: string, v: string | undefined) => v && !chaveValida(v) && avisos.push(`${campo} inválida: ${v}`);
  const doc = (campo: string, d: Documento | undefined) => {
    if (d?.CNPJ && !cnpjValido(d.CNPJ)) avisos.push(`${campo}/CNPJ inválido: ${d.CNPJ}`);
    if (d?.CPF && !cpfValido(d.CPF)) avisos.push(`${campo}/CPF inválido: ${d.CPF}`);
  };
  const { ide, emit, infCTeNorm: n } = cte;
  // Tomador estrangeiro vai com CNPJ zerado.
  const toma = ide.toma.toma === '4' ? ide.toma : undefined;

  if (ide.indGlobalizado === '1') avisos.push('ide/indGlobalizado: a NT 2026.004 eliminou o CT-e globalizado');
  mun('ide/cMunEnv', ide.cMunEnv);
  mun('ide/cMunIni', ide.cMunIni, ide.UFIni);
  mun('ide/cMunFim', ide.cMunFim, ide.UFFim);
  mun('emit/enderEmit/cMun', emit.enderEmit.cMun, emit.enderEmit.UF);
  doc('emit', emit);
  if (toma) {
    mun('toma4/enderToma/cMun', toma.enderToma.cMun, toma.enderToma.UF);
    if (toma.enderToma.UF !== 'EX') doc('toma4', toma);
  }
  for (const [nome, p] of [['rem', cte.rem], ['exped', cte.exped], ['receb', cte.receb], ['dest', cte.dest]] as const) {
    if (!p) continue;
    mun(`${nome}/ender/cMun`, p.ender.cMun, p.ender.UF);
    if (p.ender.UF !== 'EX') doc(nome, p);
  }
  cte.autXML?.forEach((a, i) => doc(`autXML[${i}]`, a));
  doc('infRespTec', cte.infRespTec && { CNPJ: cte.infRespTec.CNPJ });

  n?.infDoc?.infNFe?.forEach((d, i) => ch(`infNFe[${i}]/chave`, d.chave));
  n?.infDoc?.infDCe?.forEach((c, i) => ch(`infDCe[${i}]`, c));
  n?.docAnt?.forEach((d, i) => d.idDocAnt.forEach((a) => a.idDocAntEle?.forEach((c) => ch(`docAnt[${i}]/idDocAntEle`, c))));
  ch('infCteSub/chCte', n?.infCteSub?.chCte);
  cte.infCteComp?.forEach((c, i) => ch(`infCteComp[${i}]`, c.chCTe));
  ide.gPagAntecipado?.forEach((c, i) => ch(`gPagAntecipado[${i}]`, c));
  return avisos;
}
