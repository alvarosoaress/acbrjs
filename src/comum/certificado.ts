import forge from 'node-forge';
import { ErroDFe } from './erros.ts';

export interface Certificado {
  chavePEM: string;
  /** Só o certificado do titular, sem a cadeia. */
  certPEM: string;
  validade: Date;
}

/** Lê um A1 (.pfx). Usa node-forge porque o OpenSSL 3 do Node recusa PFX com cifra antiga. */
export function lerCertificado(pfx: Buffer, senha: string, agora = new Date()): Certificado {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(pfx.toString('binary')), senha);
  } catch (e) {
    throw new ErroDFe('certificado', 'Não foi possível abrir o certificado: senha errada ou arquivo inválido', { cause: e });
  }
  const { oids } = forge.pki;
  const bags = (tipo: string | undefined) => p12.getBags({ bagType: tipo! })[tipo!] ?? [];
  const chave = [...bags(oids.pkcs8ShroudedKeyBag), ...bags(oids.keyBag)][0]?.key as forge.pki.rsa.PrivateKey | undefined;
  if (!chave) throw new ErroDFe('certificado', 'O certificado não tem chave privada');

  // O PFX pode trazer a cadeia; o do titular é o que casa com a chave privada.
  const cert = bags(oids.certBag)
    .map((b) => b.cert)
    .find((c) => (c?.publicKey as forge.pki.rsa.PublicKey | undefined)?.n.equals(chave.n));
  if (!cert) throw new ErroDFe('certificado', 'O certificado do titular não foi encontrado no arquivo');

  const { notBefore, notAfter } = cert.validity;
  if (agora > notAfter) throw new ErroDFe('certificado', `Certificado vencido em ${notAfter.toISOString()}`);
  if (agora < notBefore) throw new ErroDFe('certificado', `Certificado só é válido a partir de ${notBefore.toISOString()}`);

  return { chavePEM: forge.pki.privateKeyToPem(chave), certPEM: forge.pki.certificateToPem(cert), validade: notAfter };
}
