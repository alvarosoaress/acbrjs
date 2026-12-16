import { randomInt } from 'node:crypto';
import { ErroDFe } from './erros.ts';

export type UF =
  | 'AC' | 'AL' | 'AM' | 'AP' | 'BA' | 'CE' | 'DF' | 'ES' | 'GO' | 'MA' | 'MG' | 'MS' | 'MT'
  | 'PA' | 'PB' | 'PE' | 'PI' | 'PR' | 'RJ' | 'RN' | 'RO' | 'RR' | 'RS' | 'SC' | 'SE' | 'SP' | 'TO';

const UF_POR_CODIGO: Record<number, UF> = {
  11: 'RO', 12: 'AC', 13: 'AM', 14: 'RR', 15: 'PA', 16: 'AP', 17: 'TO',
  21: 'MA', 22: 'PI', 23: 'CE', 24: 'RN', 25: 'PB', 26: 'PE', 27: 'AL', 28: 'SE', 29: 'BA',
  31: 'MG', 32: 'ES', 33: 'RJ', 35: 'SP', 41: 'PR', 42: 'SC', 43: 'RS',
  50: 'MS', 51: 'MT', 52: 'GO', 53: 'DF',
};

export function codigoDaUF(uf: UF): number {
  return Number(Object.keys(UF_POR_CODIGO).find((k) => UF_POR_CODIGO[Number(k)] === uf));
}

export function ufDoCodigo(cUF: number): UF {
  const uf = UF_POR_CODIGO[cUF];
  if (!uf) throw new ErroDFe('validacao', `cUF inválido: ${cUF}`);
  return uf;
}

/**
 * Dígito verificador módulo 11, pesos 2 a 9 a partir da direita.
 * Letras valem código ASCII - 48, regra do CNPJ alfanumérico; para dígitos não muda nada.
 */
export function modulo11(valor: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = valor.length - 1; i >= 0; i--) {
    soma += (valor.charCodeAt(i) - 48) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

const CODIGOS_BLOQUEADOS = new Set([
  0, 11111111, 22222222, 33333333, 44444444, 55555555, 66666666, 77777777, 88888888, 99999999,
  12345678, 23456789, 34567890, 45678901, 56789012, 67890123, 78901234, 89012345, 90123456, 1234567,
]);

export function codigoValido(codigo: number, numero: number): boolean {
  return codigo !== numero && !CODIGOS_BLOQUEADOS.has(codigo);
}

/** Sorteia o código numérico da chave (cCT, cNF) de 8 dígitos, diferente do número do documento e fora das sequências óbvias que a SEFAZ rejeita. */
export function gerarCodigo(numero: number): number {
  let codigo: number;
  do codigo = randomInt(0, 99_999_999);
  while (!codigoValido(codigo, numero));
  return codigo;
}

// ponytail: sem horário de verão (extinto em 2019); datas anteriores saem com o fuso padrão.
export function fusoUF(uf: UF): string {
  if (uf === 'AC') return '-05:00';
  if (['AM', 'RR', 'RO', 'MT', 'MS'].includes(uf)) return '-04:00';
  return '-03:00';
}

const dois = (n: number) => String(n).padStart(2, '0');

/** Data e hora no fuso da UF, no formato `AAAA-MM-DDThh:mm:ss-03:00`. */
export function dataHoraUF(data: Date, uf: UF): string {
  const fuso = fusoUF(uf);
  const minutos = (fuso.startsWith('-') ? -1 : 1) * (Number(fuso.slice(1, 3)) * 60 + Number(fuso.slice(4)));
  const d = new Date(data.getTime() + minutos * 60_000);
  return (
    `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}` +
    `T${dois(d.getUTCHours())}:${dois(d.getUTCMinutes())}:${dois(d.getUTCSeconds())}${fuso}`
  );
}

export interface DadosChave {
  cUF: number;
  dhEmi: Date;
  cnpj: string;
  modelo: number;
  serie: number;
  /** nCT, nNF… */
  numero: number;
  tpEmis: string;
  /** cCT, cNF… */
  codigo: number;
}

/** Chave de acesso de 44 posições: cUF, AAMM, CNPJ, modelo, série, número, tpEmis, código e DV. */
export function gerarChave(d: DadosChave): string {
  const aamm = dataHoraUF(d.dhEmi, ufDoCodigo(d.cUF));
  const base =
    dois(d.cUF) +
    aamm.slice(2, 4) + aamm.slice(5, 7) +
    d.cnpj.replace(/[^0-9A-Za-z]/g, '').toUpperCase().padStart(14, '0') +
    String(d.modelo).padStart(2, '0') +
    String(d.serie).padStart(3, '0') +
    String(d.numero).padStart(9, '0') +
    d.tpEmis +
    String(d.codigo).padStart(8, '0');
  if (base.length !== 43) throw new ErroDFe('validacao', `Chave com tamanho inválido: ${base}`);
  return base + modulo11(base);
}

export interface DadosChaveContingencia {
  /** 2 primeiros dígitos do cMun da UF de referência; `'99'` no exterior. */
  uf: string;
  tpEmis: string;
  /** CNPJ ou CPF; vazio no exterior. */
  cnpjCpf: string;
  valor: number;
  icms: boolean;
  st: boolean;
  /** Dia da emissão. */
  dia: number;
}

const PESOS_CONTINGENCIA = '43298765432987654329876543298765432';

/** Chave de 36 posições do 2º código de barras do DANFE e do DACTE em contingência (`GerarChaveContingencia` do ACBr). */
export function chaveContingencia(d: DadosChaveContingencia): string {
  const base =
    d.uf.padStart(2, '0') +
    d.tpEmis +
    d.cnpjCpf.replace(/[^0-9A-Za-z]/g, '').toUpperCase().padStart(14, '0') +
    dec(d.valor, 2).replace('.', '').padStart(14, '0') +
    (d.icms ? '1' : '2') +
    (d.st ? '1' : '2') +
    dois(d.dia);
  if (base.length !== 35) throw new ErroDFe('validacao', `Chave de contingência com tamanho inválido: ${base}`);
  let soma = 0;
  for (let i = 0; i < 35; i++) soma += (base.charCodeAt(i) - 48) * Number(PESOS_CONTINGENCIA[i]);
  return base + (soma % 11 < 2 ? 0 : 11 - (soma % 11));
}

/** Valor decimal com ponto e número fixo de casas, como o XSD exige. */
export function dec(valor: number, casas = 2): string {
  const f = 10 ** casas;
  return (Math.round((valor + Number.EPSILON) * f) / f).toFixed(casas);
}

/** Tira acentos, troca caracteres fora do ASCII visível por espaço, junta espaços e apara. */
export function limparTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export interface RegrasSN {
  gIBSCBS: boolean;
  gIBSSN: boolean;
  gCBSSN: boolean;
}

/**
 * Padrão do ACBr desde r49825 (`fggSomentegIBSCBS`): gIBSCBS sempre, gTribSN nunca, porque a NT 2026/005 foi prorrogada.
 * Com `nt` (`fggPelasRegrasNT`), o CRT e o tpRegimeIBSCBS do emitente decidem se gIBSCBS sai e se gIBSSN/gCBSSN saem,
 * mesmo zerados. Fora dessas combinações, gTribSN não sai.
 */
export function regrasSN(CRT: string, tpRegimeIBSCBS = '', nt = false): RegrasSN {
  if (!nt) return { gIBSCBS: true, gIBSSN: false, gCBSSN: false };
  const sn = !tpRegimeIBSCBS && CRT === '1';
  return {
    gIBSCBS: !sn,
    gIBSSN: sn || (CRT === '3' && tpRegimeIBSCBS === '2'),
    gCBSSN: (!tpRegimeIBSCBS && (CRT === '1' || CRT === '2')) || (CRT === '3' && ['2', '3'].includes(tpRegimeIBSCBS)),
  };
}
