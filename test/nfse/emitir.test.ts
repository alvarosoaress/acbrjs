import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import forge from 'node-forge';
import { SignedXml } from 'xml-crypto';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { emitir, lerRetorno } from '../../src/nfse/emitir.ts';
import { gerarDPS } from '../../src/nfse/gerar.ts';
import { validarDPS } from '../../src/nfse/xsd.ts';
import { pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz } from '../nfe/apoio.ts';
import { minima, referencia, simularSefin } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-12-03T12:00:00Z'));
// NFS-e 1.00 de PadraoNacional_01-nfse.xml do ACBr, com a DPS dentro.
const NFSE = readFileSync(new URL('NFSe-exemplo.xml', import.meta.url), 'utf8');
const CHAVE = '14001591299999999999999000000000000022097579757684';
const autorizada = { chaveAcesso: CHAVE, idDps: 'DPS140015929999999999999900900000001559999999', dataHoraProcessamento: '2022-09-23T10:20:19-03:00',
  nfseXmlGZipB64: gzipSync(Buffer.from(NFSE, 'utf8')).toString('base64'), alertas: [] };

test('DPS assinada: Signature no fim de <DPS>, verificável, passa no XSD dos dois ambientes', async () => {
  for (const tpAmb of ['1', '2'] as const) {
    const xml = assinar(gerarDPS(minima(tpAmb)), 'infDPS', CERT);
    assert.match(xml, /<\/infDPS><Signature xmlns="http:\/\/www\.w3\.org\/2000\/09\/xmldsig#">.*<\/Signature><\/DPS>$/);
    assert.doesNotMatch(xml, /\n|<\?xml/);
    const sig = new SignedXml({ publicCert: CERT.certPEM });
    sig.loadSignature(xml.match(/<Signature.*<\/Signature>/)![0]);
    assert.equal(sig.checkSignature(xml), true);
    assert.deepEqual(await validarDPS(xml, tpAmb), []);
  }
  const digest = (x: string) => x.match(/<DigestValue>([^<]+)</)![1];
  const xml = gerarDPS(referencia());
  assert.equal(digest(assinar(xml, 'infDPS', CERT)), digest(assinar(xml, 'infDPS', CERT)));
});

test('emitir manda a DPS assinada em gzip + base64 ao POST /nfse e lê a NFS-e', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefin(201, autorizada);
  const enviados: string[] = [];
  const r = await emitir(referencia(), { cert: CERT, validarXSD: true, antesDeEnviar: (x) => enviados.push(x) });
  assert.equal(pedidos.length, 1);
  assert.equal(pedidos[0]!.url, 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional/nfse');
  assert.equal(pedidos[0]!.method, 'POST');
  const corpo = JSON.parse(pedidos[0]!.corpo!) as Record<string, string>;
  assert.deepEqual(Object.keys(corpo), ['dpsXmlGZipB64']);
  assert.equal(gunzipSync(Buffer.from(corpo.dpsXmlGZipB64!, 'base64')).toString('utf8'), r.xmlAssinado);
  assert.deepEqual(enviados, [r.xmlAssinado]);
  assert.deepEqual(
    [r.autorizado, r.chave, r.idDPS, r.nNFSe, r.dhProc, r.xmlNFSe, r.erros, r.alertas],
    [true, CHAVE, 'DPS140015929999999999999900900000001559999999', '25', '2022-09-23T10:20:19-03:00', NFSE, [], []],
  );
});

test('lerRetorno: sem chaveAcesso, a chave sai do Id; NFS-e em texto é aceita', () => {
  const xml = assinar(gerarDPS(referencia()), 'infDPS', CERT);
  const r = lerRetorno({ nfseXmlGZipB64: NFSE }, xml);
  assert.deepEqual([r.autorizado, r.chave, r.idDPS], [true, CHAVE, 'DPS140015929999999999999900900000001559999999']);
});

test('400 com erros é resultado, nas duas grafias e como objeto único', async (t) => {
  t.after(restaurarSefaz);
  simularSefin(400, {
    idDPS: 'DPS1', dataHoraProcessamento: '2026-12-03T10:00:00-03:00',
    erros: [{ Codigo: 'E0001', Descricao: 'Falha', Complemento: 'x' }, { codigo: 'E0002', descricao: 'Outra' }, { Descricao: 'sem código' }],
    Alertas: { codigo: 'A1', descricao: 'Aviso' },
  });
  const r = await emitir(referencia(), { cert: CERT });
  assert.deepEqual([r.autorizado, r.chave, r.idDPS, r.xmlNFSe, r.dhProc], [false, undefined, 'DPS140015929999999999999900900000001559999999', undefined, '2026-12-03T10:00:00-03:00']);
  assert.deepEqual(r.erros, [
    { codigo: 'E0001', descricao: 'Falha', complemento: 'x' },
    { codigo: 'E0002', descricao: 'Outra', complemento: undefined },
  ]);
  assert.deepEqual(r.alertas, [{ codigo: 'A1', descricao: 'Aviso', complemento: undefined }]);
});

test('500, corpo sem JSON e JSON sem NFS-e nem erros lançam ErroDFe sefaz', async (t) => {
  t.after(restaurarSefaz);
  const sefaz = (e: unknown) => e instanceof ErroDFe && e.tipo === 'sefaz';
  for (const [status, corpo] of [[500, { erro: 'interno' }], [200, '<html>manutenção</html>'], [201, { chaveAcesso: CHAVE }]] as const) {
    restaurarSefaz();
    simularSefin(status, corpo);
    await assert.rejects(emitir(referencia(), { cert: CERT }), sefaz);
  }
});

test('validarXSD com DPS inválida lança ErroDFe validacao sem enviar', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefin(201, autorizada);
  const d = referencia();
  d.serv.cServ.cTribNac = '1';
  await assert.rejects(emitir(d, { cert: CERT, validarXSD: true }), (e) => e instanceof ErroDFe && e.tipo === 'validacao' && /cTribNac/.test(e.message));
  assert.equal(pedidos.length, 0);
});

/**
 * Emissão real na produção restrita. Só com NFSE_EMITIR=1, nunca em loop:
 * `NFSE_EMITIR=1 node --env-file=.env --test --test-name-pattern=emite test/nfse/emitir.test.ts`.
 * Certificado em NFSE_PFX; o prestador é o titular (CNPJ do CN). Município em NFSE_CMUN, IM opcional em NFSE_IM.
 */
test('emite NFS-e na produção restrita', { skip: process.env.NFSE_EMITIR !== '1' }, async () => {
  const cert = lerCertificado(readFileSync(process.env.NFSE_PFX!), process.env.NFSE_PFX_SENHA!);
  const cn = forge.pki.certificateFromPem(cert.certPEM).subject.getField('CN').value as string;
  const cMun = process.env.NFSE_CMUN!;
  const d = minima('2');
  const agora = new Date();
  // Relógio local adiantado em relação à Sefin dá E0008 (dhEmi depois do dhProc).
  Object.assign(d, { serie: 888, nDPS: Math.floor(agora.getTime() / 1000), dhEmi: new Date(agora.getTime() - 60_000), dCompet: agora.toISOString().slice(0, 10), cLocEmi: cMun });
  d.prest = { ...d.prest, CNPJ: cn.split(':')[1]!, IM: process.env.NFSE_IM };
  d.serv.locPrest = { cLocPrestacao: cMun };

  assert.equal(d.tpAmb, '2');
  assert.equal(d.serie, 888);
  const r = await emitir(d, { cert, validarXSD: true });
  console.log(`autorizado=${r.autorizado} chave=${r.chave ?? '-'} nNFSe=${r.nNFSe ?? '-'} idDPS=${r.idDPS}`);
  for (const m of [...r.erros, ...r.alertas]) console.log(`${m.codigo} ${m.descricao} ${m.complemento ?? ''}`);
  assert.equal(r.autorizado, true);
  assert.match(r.idDPS, /^DPS\d{42}$/);
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../../saida/${r.chave}-nfse.xml`, import.meta.url), r.xmlNFSe!);
});
