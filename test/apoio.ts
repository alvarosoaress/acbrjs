// Apoio genérico dos testes: certificado de teste, titular, chaves reservadas e XSD. O de cada documento fica na pasta dele.
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import forge from 'node-forge';
export { validarXSD as validar } from '../src/comum/xsd.ts';

/** PFX autoassinado, válido de 2024-01-01 a 2030-01-01, com cifra 3DES como a de muitos A1. */
export function pfxDeTeste(senha: string): Buffer {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const chave = forge.pki.privateKeyFromPem(privateKey.export({ type: 'pkcs1', format: 'pem' }).toString());
  const cert = forge.pki.createCertificate();
  cert.publicKey = forge.pki.setRsaPublicKey(chave.n, chave.e);
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date('2024-01-01T00:00:00Z');
  cert.validity.notAfter = new Date('2030-01-01T00:00:00Z');
  const nome = [{ name: 'commonName', value: 'TESTE:18760500000000' }];
  cert.setSubject(nome);
  cert.setIssuer(nome);
  cert.sign(chave, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(chave, [cert], senha, { algorithm: '3des' });
  return Buffer.from(forge.asn1.toDer(p12).getBytes(), 'binary');
}

/** Razão social e CNPJ do titular, lidos do CN do certificado ("RAZAO:CNPJ"). Testes reais não gravam CNPJ no código. */
export function titular(cert: { certPEM: string }): { razao: string; cnpj: string } {
  const cn = forge.pki.certificateFromPem(cert.certPEM).subject.getField('CN').value as string;
  const [razao, cnpj] = cn.split(':') as [string, string];
  return { razao, cnpj };
}

/** Chaves que nenhum teste real pode cancelar ou inutilizar: uma por linha em `saida/reservadas.txt`, que fica fora do git. */
export function reservada(chave: string): boolean {
  try {
    return readFileSync(new URL('../saida/reservadas.txt', import.meta.url), 'utf8').split(/\s+/).includes(chave);
  } catch {
    return false;
  }
}
