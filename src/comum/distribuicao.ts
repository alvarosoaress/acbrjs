import { gunzipSync } from 'node:zlib';
import { ErroDFe } from './erros.ts';
import { lerTag } from './xml.ts';

/** `distDFeInt` genérico: o documento passa o namespace, a versão e o nome do grupo de consulta por chave. */
export interface PedidoDistDFeInt {
  ns: string;
  versao: string;
  tpAmb: '1' | '2';
  /** Só sai com número > 0. */
  cUFAutor?: number;
  doc: 'CNPJ' | 'CPF';
  documento: string;
  ultNSU?: string | number;
  nsu?: string | number;
  chave?: string;
  tagConsChave: string;
  tagChave: string;
}

export interface DocZip { nsu: string; schema: string; xml: string }
export interface CabecalhoDist { cStat: number; xMotivo: string; ultNSU: string; maxNSU: string; docZip: DocZip[] }

const nsu15 = (v: string | number) => {
  const s = String(v).trim();
  if (!/^\d{1,15}$/.test(s)) throw new ErroDFe('validacao', `NSU inválido: ${v}`);
  return s.padStart(15, '0');
};

export function gerarDistDFeInt(p: PedidoDistDFeInt): string {
  const informados = [p.ultNSU, p.nsu, p.chave].filter((v) => v !== undefined).length;
  if (informados > 1) throw new ErroDFe('validacao', 'Informe só um entre ultNSU, nsu e chave');
  let consulta: string;
  if (p.chave !== undefined) {
    if (!/^\d{44}$/.test(p.chave)) throw new ErroDFe('validacao', `Chave inválida: ${p.chave}`);
    consulta = `<${p.tagConsChave}><${p.tagChave}>${p.chave}</${p.tagChave}></${p.tagConsChave}>`;
  } else if (p.nsu !== undefined) consulta = `<consNSU><NSU>${nsu15(p.nsu)}</NSU></consNSU>`;
  else consulta = `<distNSU><ultNSU>${nsu15(p.ultNSU ?? 0)}</ultNSU></distNSU>`;
  const documento = p.documento.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (!documento) throw new ErroDFe('validacao', `Campo obrigatório vazio: ${p.doc}`);
  const uf = p.cUFAutor && p.cUFAutor > 0 ? `<cUFAutor>${p.cUFAutor}</cUFAutor>` : '';
  return (
    `<distDFeInt xmlns="${p.ns}" versao="${p.versao}"><tpAmb>${p.tpAmb}</tpAmb>${uf}` +
    `<${p.doc}>${documento}</${p.doc}>${consulta}</distDFeInt>`
  );
}

/** Lê o `retDistDFeInt` e abre cada `docZip` (base64 + gzip). */
export function lerRetDistDFeInt(xml: string): CabecalhoDist {
  const docZip = [...xml.matchAll(/<docZip\b([^>]*)>([^<]*)<\/docZip>/g)].map(([, attrs, b64]) => {
    const attr = (nome: string) => attrs!.match(new RegExp(`\\b${nome}="([^"]*)"`))?.[1] ?? '';
    return { nsu: attr('NSU'), schema: attr('schema'), xml: gunzipSync(Buffer.from(b64!, 'base64')).toString('utf8') };
  });
  return {
    cStat: Number(lerTag(xml, 'cStat')),
    xMotivo: lerTag(xml, 'xMotivo') ?? '',
    ultNSU: lerTag(xml, 'ultNSU') ?? '',
    maxNSU: lerTag(xml, 'maxNSU') ?? '',
    docZip,
  };
}
