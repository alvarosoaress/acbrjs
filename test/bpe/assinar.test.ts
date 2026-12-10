import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SignedXml } from 'xml-crypto';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { gerarBPeTM } from '../../src/bpe/gerar.ts';
import { validarBPeTM } from '../../src/bpe/xsd.ts';
import { pfxDeTeste } from '../apoio.ts';
import { referencia } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-16T12:00:00Z'));
const assinado = () => assinar(gerarBPeTM(referencia()), 'infBPe', CERT);

test('assinatura do BP-e TM é verificável, só cobre infBPe e fecha a raiz', () => {
  const xml = assinado();
  const verificar = (doc: string) => {
    const sig = new SignedXml({ publicCert: CERT.certPEM });
    sig.loadSignature(doc.match(/<Signature.*<\/Signature>/)![0]);
    return sig.checkSignature(doc);
  };
  assert.equal(verificar(xml), true);
  assert.equal(verificar(xml.replace('<vBP>100.00</vBP>', '<vBP>999.00</vBP>')), false);
  assert.match(xml, /<Reference URI="#BPe\d{44}">/);
  assert.match(xml, /<\/infBPe><Signature xmlns="http:\/\/www\.w3\.org\/2000\/09\/xmldsig#">.*<\/Signature><\/BPeTM>$/);
});

test('BP-e TM assinado passa no XSD', async () => {
  assert.deepEqual(await validarBPeTM(assinado()), []);
});
