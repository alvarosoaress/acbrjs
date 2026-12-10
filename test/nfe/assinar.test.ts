import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SignedXml } from 'xml-crypto';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { chaveDoXML, gerarNFe } from '../../src/nfe/gerar.ts';
import { validarNFe } from '../../src/nfe/xsd.ts';
import { pfxDeTeste } from '../apoio.ts';
import { CHAVE, referencia } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const assinado = () => assinar(gerarNFe(referencia()), 'infNFe', CERT);

test('assinatura da NF-e é verificável, só cobre infNFe e fecha a raiz', () => {
  const xml = assinado();
  const verificar = (doc: string) => {
    const sig = new SignedXml({ publicCert: CERT.certPEM });
    sig.loadSignature(doc.match(/<Signature.*<\/Signature>/)![0]);
    return sig.checkSignature(doc);
  };
  assert.equal(verificar(xml), true);
  assert.equal(verificar(xml.replace('<vNF>100.00</vNF>', '<vNF>999.00</vNF>')), false);
  assert.match(xml, /<\/infNFe><Signature xmlns="http:\/\/www\.w3\.org\/2000\/09\/xmldsig#">.*<\/Signature><\/NFe>$/);
});

test('NF-e assinada passa no XSD', async () => {
  assert.deepEqual(await validarNFe(assinado()), []);
});

test('chaveDoXML devolve os 44 dígitos', () => {
  assert.equal(chaveDoXML(assinado()), CHAVE);
  assert.throws(() => chaveDoXML('<NFe/>'), /não encontrado/);
});
