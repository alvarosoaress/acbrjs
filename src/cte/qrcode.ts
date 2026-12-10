import { lerChave } from '../comum/servicos.ts';
import { ufDoCodigo } from '../comum/util.ts';
import { ErroDFe } from '../comum/erros.ts';

/** Chave de acesso tirada do `Id="CTe…"` do XML. */
export function chaveDoXML(xml: string): string {
  const m = xml.match(/Id="CTe(\d{44})"/);
  if (!m) throw new ErroDFe('validacao', 'Id="CTe…" não encontrado no XML');
  return m[1]!;
}

/** URL do QR Code. A URL vem da seção do CT-e (`CTe_<UF>_<P|H>`), não da do OS. */
export function urlQRCode(chave: string, tpAmb: '1' | '2'): string {
  let url = lerChave('CTe', ufDoCodigo(Number(chave.slice(0, 2))), tpAmb, 'URL-QRCode');
  // Como no ACBr: se a URL já tem '?', os parâmetros são concatenados direto.
  if (!url.includes('?')) url += '?';
  return `${url}chCTe=${chave}&tpAmb=${tpAmb}`;
}

/** Acrescenta `infCTeSupl` entre `infCte` e `Signature`. Pode ser feito depois de assinar, porque fica fora de `infCte`. */
export function adicionarQRCode(xmlAssinado: string): string {
  const tpAmb = xmlAssinado.match(/<tpAmb>([12])<\/tpAmb>/)?.[1] as '1' | '2' | undefined;
  if (!tpAmb) throw new ErroDFe('validacao', 'tpAmb não encontrado no XML');
  const url = urlQRCode(chaveDoXML(xmlAssinado), tpAmb);
  const i = xmlAssinado.indexOf('<Signature');
  if (i < 0) throw new ErroDFe('validacao', 'O XML precisa estar assinado antes do QR Code');
  return `${xmlAssinado.slice(0, i)}<infCTeSupl><qrCodCTe><![CDATA[${url}]]></qrCodCTe></infCTeSupl>${xmlAssinado.slice(i)}`;
}
