import { assinarTexto } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { lerChave } from '../comum/servicos.ts';
import { ufDoCodigo } from '../comum/util.ts';

/** Chave de acesso tirada do `Id="MDFe…"` do XML. */
export function chaveDoXML(xml: string): string {
  const m = xml.match(/Id="MDFe(\d{44})"/);
  if (!m) throw new ErroDFe('validacao', 'Id="MDFe…" não encontrado no XML');
  return m[1]!;
}

/** URL do QR Code (`URL-QRCode` da seção da UF). Com `tpEmis` 2 leva o `sign`: RSA-SHA1 da chave. */
export function urlQRCode(chave: string, tpAmb: '1' | '2', cert?: Certificado): string {
  let url = lerChave('MDFe', ufDoCodigo(Number(chave.slice(0, 2))), tpAmb, 'URL-QRCode');
  if (!url.includes('?')) url += '?';
  url += `chMDFe=${chave}&tpAmb=${tpAmb}`;
  if (chave[34] !== '2') return url;
  if (!cert) throw new ErroDFe('validacao', 'MDF-e em contingência (tpEmis 2): o QR Code precisa do certificado para o sign');
  return `${url}&sign=${assinarTexto(chave, cert)}`;
}

/** Acrescenta `infMDFeSupl` entre `infMDFe` e `Signature`; `cert` só é exigido no offline (tpEmis 2). */
export function adicionarQRCode(xmlAssinado: string, cert?: Certificado): string {
  const tpAmb = xmlAssinado.match(/<tpAmb>([12])<\/tpAmb>/)?.[1] as '1' | '2' | undefined;
  if (!tpAmb) throw new ErroDFe('validacao', 'tpAmb não encontrado no XML');
  const url = urlQRCode(chaveDoXML(xmlAssinado), tpAmb, cert);
  const i = xmlAssinado.indexOf('<Signature');
  if (i < 0) throw new ErroDFe('validacao', 'O XML precisa estar assinado antes do QR Code');
  return `${xmlAssinado.slice(0, i)}<infMDFeSupl><qrCodMDFe><![CDATA[${url}]]></qrCodMDFe></infMDFeSupl>${xmlAssinado.slice(i)}`;
}
