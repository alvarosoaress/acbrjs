// Contingência do CT-e modelo 57: o tomador do XML (chave de contingência do DACTE e EPEC) e a chave de 36 posições.
import { ErroDFe } from '../comum/erros.ts';
import { chaveContingencia } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';

export const grupoDe = (xml: string, nome: string) => xml.match(new RegExp(`<${nome}>[\\s\\S]*?</${nome}>`))?.[0] ?? '';

const PARTES = [['rem', 'enderReme'], ['exped', 'enderExped'], ['receb', 'enderReceb'], ['dest', 'enderDest']] as const;

export interface TomadorXML {
  /** `0` a `3` (`toma3`) ou `4`. */
  toma: string;
  UF: string;
  cMun: string;
  /** CNPJ ou CPF; 14 zeros se o XML não tem nenhum. */
  CNPJ?: string;
  CPF?: string;
  IE?: string;
}

/** Tomador como o ACBr o acha (`ACBrCTe.pas:637-709`): o `toma4`, senão a parte que o `toma3` aponta. */
export function tomadorDoXML(xml: string): TomadorXML {
  // Simplificado: o grupo `toma` fica na raiz, com o código e o endereço dentro.
  const simp = xml.match(/<toma>\s*<toma>[\s\S]*?<\/enderToma>/)?.[0];
  if (simp) {
    const e = grupoDe(simp, 'enderToma');
    return {
      toma: lerTag(simp, 'toma') ?? '', UF: lerTag(e, 'UF') ?? '', cMun: lerTag(e, 'cMun') ?? '',
      CNPJ: lerTag(simp, 'CNPJ'), CPF: lerTag(simp, 'CPF'), IE: lerTag(simp, 'IE'),
    };
  }
  const ide = grupoDe(xml, 'ide');
  const toma4 = grupoDe(ide, 'toma4');
  const toma = toma4 ? '4' : lerTag(grupoDe(ide, 'toma3'), 'toma');
  const [parte, ender] = toma4 ? ['toma4', 'enderToma'] : PARTES[Number(toma)] ?? [];
  const g = toma4 || (parte ? grupoDe(xml, parte) : '');
  if (!g || !parte || !ender) throw new ErroDFe('validacao', `Tomador não encontrado no CT-e (toma ${toma ?? '?'})`);
  const e = grupoDe(g, ender);
  return {
    toma: toma!, UF: lerTag(e, 'UF') ?? '', cMun: lerTag(e, 'cMun') ?? '',
    CNPJ: lerTag(g, 'CNPJ'), CPF: lerTag(g, 'CPF'), IE: lerTag(g, 'IE'),
  };
}

/**
 * Chave de contingência (36 dígitos) do 2º código de barras do DACTE do 57 (`GerarChaveContingencia`, ramo do 57).
 * Aceita `CTe` ou `cteProc`. O `tpEmis` tem de ser 2 ou 4 (o ACBr põe `0` nos outros, que ele chama de erro).
 */
export function chaveContingenciaCTe(xml: string): string {
  const ide = grupoDe(xml, 'ide');
  const tpEmis = lerTag(ide, 'tpEmis');
  if (tpEmis !== '2' && tpEmis !== '4') throw new ErroDFe('validacao', `Chave de contingência só para tpEmis 2 ou 4; o CT-e tem ${tpEmis}`);
  const t = tomadorDoXML(xml);
  const exterior = t.UF === 'EX';
  const icms = Number(lerTag(grupoDe(xml, 'ICMS00'), 'vICMS') ?? 0);
  const st = Number(lerTag(grupoDe(xml, 'ICMSOutraUF'), 'vICMSOutraUF') ?? 0);
  return chaveContingencia({
    uf: exterior ? '99' : t.cMun.slice(0, 2),
    tpEmis: '2',
    cnpjCpf: exterior ? '' : t.CNPJ ?? t.CPF ?? '',
    // No Simplificado o total da prestação fica em `total`.
    valor: Number(lerTag(grupoDe(xml, 'vPrest'), 'vTPrest') ?? lerTag(grupoDe(xml, 'total'), 'vTPrest') ?? 0),
    icms: icms !== 0,
    st: st !== 0,
    dia: Number((lerTag(ide, 'dhEmi') ?? '').slice(8, 10)),
  });
}
