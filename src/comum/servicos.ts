import { readFileSync } from 'node:fs';
import { ufDoCodigo, type UF } from './util.ts';
import { ErroDFe } from './erros.ts';

/** Seções do .ini; nomes de chave em minúsculas, porque o INI do Delphi ignora maiúsculas. */
type Ini = Map<string, Map<string, string>>;

/** Prefixo das seções do .ini (`<modelo>_<UF>_<P|H>`) e o arquivo de cada um. */
export type Modelo = 'CTe' | 'CTeOS' | 'NFe' | 'BPe' | 'BPeTM' | 'MDFe';
const ARQUIVO: Record<Modelo, string> = {
  CTe: 'ACBrCTeServicos.ini',
  CTeOS: 'ACBrCTeServicos.ini',
  NFe: 'ACBrNFeServicos.ini',
  BPe: 'ACBrBPeServicos.ini',
  BPeTM: 'ACBrBPeServicos.ini',
  MDFe: 'ACBrMDFeServicos.ini',
};

/** UF ou autorizador sem UF: ambiente nacional (`AN`), SEFAZ virtual do RS (`SVRS`) e as de contingência (`SVC-*`). */
export type Autorizador = UF | 'AN' | 'SVRS' | 'SVC-AN' | 'SVC-RS' | 'SVC-SP';

/** tpEmis de autorização em SVC (`TACBrTipoEmissao`: teSVCAN, teSVCRS, teSVCSP), igual em todo documento. */
const SVC: Record<string, Autorizador> = { '6': 'SVC-AN', '7': 'SVC-RS', '8': 'SVC-SP' };

/**
 * Quem atende a chave: a UF dela ou, com `svc`, o SVC do tpEmis (35ª posição).
 * Depois que a SEFAZ desativa o SVC, consultas e eventos voltam à UF; por isso o `svc` é escolha de quem chama.
 */
export function autorizadorDaChave(chave: string, svc = false): Autorizador {
  const uf = ufDoCodigo(Number(chave.slice(0, 2)));
  if (!svc) return uf;
  const s = SVC[chave[34] ?? ''];
  if (!s) throw new ErroDFe('validacao', `A chave não é de emissão em SVC (tpEmis ${chave[34]})`);
  return s;
}

const cache = new Map<string, Ini>();

function lerIni(arquivo: string): Ini {
  const lido = cache.get(arquivo);
  if (lido) return lido;
  const ini: Ini = new Map();
  let secao: Map<string, string> | undefined;
  const texto = readFileSync(new URL(`../../data/${arquivo}`, import.meta.url), 'latin1');
  for (const linha of texto.split(/\r?\n/)) {
    const l = linha.trim();
    if (!l || l.startsWith(';')) continue;
    const s = l.match(/^\[(.+)\]$/);
    if (s) {
      secao = ini.get(s[1]!) ?? new Map();
      ini.set(s[1]!, secao);
      continue;
    }
    const i = l.indexOf('=');
    const k = l.slice(0, i).trim().toLowerCase();
    if (secao && i > 0 && !secao.has(k)) secao.set(k, l.slice(i + 1).trim());
  }
  cache.set(arquivo, ini);
  return ini;
}

/**
 * Procura na seção `<modelo>_<UF>_<P|H>`. Se `achar` não encontra, segue os `Usar=`,
 * como o ACBr (ACBrDFe.pas, LerServicoDeParams).
 */
function procurar(modelo: Modelo, uf: Autorizador, tpAmb: '1' | '2', oQue: string, achar: (s: Map<string, string>) => string | undefined): string {
  const ini = lerIni(ARQUIVO[modelo]);
  const visitadas: string[] = [];
  let nome = `${modelo}_${uf}_${tpAmb === '1' ? 'P' : 'H'}`;
  for (;;) {
    if (visitadas.includes(nome)) throw new ErroDFe('validacao', `Redirecionamento circular no .ini: ${[...visitadas, nome].join(' -> ')}`);
    visitadas.push(nome);
    const secao = ini.get(nome);
    if (!secao) throw new ErroDFe('validacao', `Seção ${nome} não encontrada no .ini`);
    const valor = achar(secao);
    if (valor) return valor;
    const usar = secao.get('usar');
    if (!usar) throw new ErroDFe('validacao', `${oQue} não encontrado na seção ${nome}`);
    nome = usar;
  }
}

export function lerChave(modelo: Modelo, uf: Autorizador, tpAmb: '1' | '2', chave: string): string {
  return procurar(modelo, uf, tpAmb, chave, (s) => s.get(chave.toLowerCase()));
}

/**
 * URL de um serviço do modelo, pela chave `<servico>_<versao>` (ex.: `CTeRecepcaoOS_4.00`).
 * Sem a versão exata, usa a maior versão da mesma seção que não passe da pedida.
 */
export function urlServico(modelo: Modelo, uf: Autorizador, tpAmb: '1' | '2', servico: string, versao = '4.00'): string {
  const base = `${servico.toLowerCase()}_`;
  return procurar(modelo, uf, tpAmb, `Serviço ${servico}_${versao}`, (secao) => {
    let melhor: { v: number; url: string } | undefined;
    for (const [k, url] of secao) {
      if (!k.startsWith(base) || !url) continue;
      const v = Number(k.slice(base.length));
      if (v <= Number(versao) && v > (melhor?.v ?? 0)) melhor = { v, url };
    }
    return melhor?.url;
  });
}
