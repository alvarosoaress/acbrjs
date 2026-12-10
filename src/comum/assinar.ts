import { sign } from 'node:crypto';
import { SignedXml } from 'xml-crypto';
import type { Certificado } from './certificado.ts';

const C14N = 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315';

/**
 * Assina o elemento com Id (`infCte` no CT-e, `infEvento` no evento) com RSA-SHA1 e C14N inclusivo.
 * A Signature, sem prefixo, entra como último filho da raiz.
 */
export function assinar(xml: string, elemento: string, cert: Certificado): string {
  const sig = new SignedXml({
    privateKey: cert.chavePEM,
    publicCert: cert.certPEM,
    signatureAlgorithm: 'http://www.w3.org/2000/09/xmldsig#rsa-sha1',
    canonicalizationAlgorithm: C14N,
  });
  sig.addReference({
    xpath: `//*[local-name()='${elemento}']`,
    transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature', C14N],
    digestAlgorithm: 'http://www.w3.org/2000/09/xmldsig#sha1',
  });
  sig.computeSignature(xml, { location: { reference: '/*', action: 'append' } });
  return sig.getSignedXml();
}

/** RSA-SHA1 do texto com a chave do emitente, em base64: o `sign` do QR Code na contingência. */
export function assinarTexto(texto: string, cert: Certificado): string {
  return sign('sha1', Buffer.from(texto), cert.chavePEM).toString('base64');
}
