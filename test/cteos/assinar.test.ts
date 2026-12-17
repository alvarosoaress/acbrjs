import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { SignedXml } from 'xml-crypto';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { gerarCTeOS } from '../../src/cte/os/gerar.ts';
import { adicionarQRCode, chaveDoXML, urlQRCode } from '../../src/cte/qrcode.ts';
import { pfxDeTeste, validar } from '../apoio.ts';
import { REF, referencia } from './apoio.ts';

const PFX = pfxDeTeste('1234');
const AGORA = new Date('2026-11-11T12:00:00Z');
const CERT = lerCertificado(PFX, '1234', AGORA);

const assinado = (cte = referencia()) => adicionarQRCode(assinar(gerarCTeOS(cte), 'infCte', CERT));

test('lerCertificado devolve chave, certificado e validade', () => {
  assert.match(CERT.chavePEM, /^-----BEGIN RSA PRIVATE KEY-----/);
  assert.match(CERT.certPEM, /^-----BEGIN CERTIFICATE-----/);
  assert.equal(CERT.validade.toISOString(), '2030-01-01T00:00:00.000Z');
});

test('lerCertificado recusa senha errada e certificado vencido', () => {
  assert.throws(() => lerCertificado(PFX, 'errada', AGORA), /senha errada/);
  assert.throws(() => lerCertificado(PFX, '1234', new Date('2030-01-02T00:00:00Z')), /vencido/);
});

test('assinatura é verificável e só cobre infCte', () => {
  const xml = assinado();
  const verificar = (doc: string) => {
    const sig = new SignedXml({ publicCert: CERT.certPEM });
    sig.loadSignature(doc.match(/<Signature.*<\/Signature>/)![0]);
    return sig.checkSignature(doc);
  };
  assert.equal(verificar(xml), true);
  assert.equal(verificar(xml.replace('<vTPrest>100.00</vTPrest>', '<vTPrest>999.00</vTPrest>')), false);
});

test('DigestValue é o SHA-1 do infCte canonicalizado', () => {
  const xml = assinado();
  // C14N: o xmlns herdado entra no infCte e os atributos ficam em ordem alfabética.
  const infCte = xml.match(/<infCte versao="4.00" (Id="CTe\d{44}")>(.*<\/infCte>)/)!;
  const c14n = `<infCte xmlns="http://www.portalfiscal.inf.br/cte" ${infCte[1]} versao="4.00">${infCte[2]}`;
  const digest = createHash('sha1').update(c14n).digest('base64');
  assert.equal(xml.match(/<DigestValue>([^<]+)<\/DigestValue>/)![1], digest);
});

test('documento final tem a mesma estrutura do XML do ACBr', () => {
  const xml = assinado()
    .replace(/<qrCodCTe><!\[CDATA\[(.*)\]\]><\/qrCodCTe>/, (_, url: string) => `<qrCodCTe>${url.replace(/&/g, '&amp;')}</qrCodCTe>`)
    .replace(/<(DigestValue|SignatureValue|X509Certificate)>[^<]*<\/\1>/g, '<$1/>');
  assert.equal(xml, REF.replace(/<\?xml[^>]*\?>/, ''));
});

test('XML assinado com QR Code passa no XSD', async () => {
  const cte = referencia();
  cte.infRespTec!.email = 'email@mail.com';
  cte.infCTeNorm!.rodoOS!.veic!.prop!.IE = '12345678901234';
  assert.deepEqual(await validar(assinado(cte), 'cte/cteOS_v4.00.xsd'), []);
});

test('URL do QR Code segue o Usar= do .ini e apara espaços', () => {
  const chave = chaveDoXML(gerarCTeOS(referencia()));
  assert.equal(
    urlQRCode(chave, '2'),
    `https://homologacao.nfe.fazenda.sp.gov.br/CTeConsulta/qrCode?chCTe=${chave}&tpAmb=2`,
  );
  const chaveTO = '17' + chave.slice(2);
  assert.equal(urlQRCode(chaveTO, '1'), `https://dfe-portal.svrs.rs.gov.br/cte/qrCode?chCTe=${chaveTO}&tpAmb=1`);
});

// Para testar com um A1 real: CTEOS_PFX=caminho CTEOS_PFX_SENHA=senha npm test
// O certificado de testes só pode ser usado em homologação, com série 888.
test('certificado real', { skip: !process.env.CTEOS_PFX_SENHA }, () => {
  const cert = lerCertificado(readFileSync(process.env.CTEOS_PFX!), process.env.CTEOS_PFX_SENHA!);
  const cte = referencia();
  cte.ide.tpAmb = '2';
  cte.ide.serie = 888;
  const xml = adicionarQRCode(assinar(gerarCTeOS(cte), 'infCte', cert));
  assert.match(xml, /<serie>888<\/serie>.*<tpAmb>2<\/tpAmb>/);
  const sig = new SignedXml({ publicCert: cert.certPEM });
  sig.loadSignature(xml.match(/<Signature.*<\/Signature>/)![0]);
  assert.equal(sig.checkSignature(xml), true);
});
