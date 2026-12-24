// Validadores de documento, município e chave, usados nos avisos de cada documento.
import { modulo11 } from './util.ts';

const UFS_IBGE = new Set([11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 35, 41, 42, 43, 50, 51, 52, 53]);

export function cnpjValido(cnpj: string): boolean {
  const c = cnpj.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
  const dv1 = modulo11(c.slice(0, 12));
  return `${dv1}${modulo11(c.slice(0, 12) + dv1)}` === c.slice(12);
}

export function cpfValido(cpf: string): boolean {
  const c = cpf.replace(/\D/g, '');
  if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

/** Código IBGE de município, como ACBrDFeUtil.ValidarMunicipio. */
export function municipioValido(cMun: string): boolean {
  // O JSON das rotas pode trazer o código como number.
  cMun = String(cMun);
  if (cMun === '9999999') return true;
  // Municípios com código fora da regra do dígito, listados no ACBr.
  const excecoes = ['2201919', '2202251', '2201988', '2611533', '3117836', '3152131', '4305871', '5203939', '5203962'];
  if (excecoes.some((e) => e.slice(0, 6) === cMun.slice(0, 6))) return excecoes.includes(cMun);
  if (!/^\d{7}$/.test(cMun) || !UFS_IBGE.has(Number(cMun.slice(0, 2))) || cMun.slice(2, 6) === '0000') return false;
  let soma = 0;
  for (let i = 0; i < 6; i++) {
    const v = Number(cMun[i]) * (i % 2 === 0 ? 1 : 2);
    soma += v > 9 ? Math.floor(v / 10) + (v % 10) : v;
  }
  return (soma % 10 === 0 ? 0 : 10 - (soma % 10)) === Number(cMun[6]);
}

/** Chave de DF-e: dígito, UF, mês e CNPJ/CPF do emitente, como ACBrDFeUtil.ValidarChave. */
export function chaveValida(chave: string): boolean {
  if (!/^\d{6}[0-9A-Z]{12}\d{26}$/.test(chave)) return false;
  if (modulo11(chave.slice(0, 43)) !== Number(chave[43])) return false;
  const mes = Number(chave.slice(4, 6));
  if (!UFS_IBGE.has(Number(chave.slice(0, 2))) || mes < 1 || mes > 12) return false;
  const doc = chave.slice(6, 20);
  // CPF de emitente (produtor rural) vem com 000 na frente.
  return doc.startsWith('000') && cpfValido(doc.slice(3)) ? true : cnpjValido(doc);
}
