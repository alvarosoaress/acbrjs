import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPublicKey, verify } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { autorizarTM } from '../../src/bpe/autorizar.ts';
import { desenharDABPeTM, montarDados } from '../../src/bpe/dabpe.ts';
import { chaveDoXML, gerarBPeTM } from '../../src/bpe/gerar.ts';
import { validarBPeTM } from '../../src/bpe/xsd.ts';
import { pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { bpeReal, referencia } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));

function offline() {
  const b = referencia();
  Object.assign(b.ide, { tpEmis: '2', dhCont: new Date('2026-12-10T13:00:00Z'), xJust: 'Sem conexao com a SEFAZ' });
  return assinar(gerarBPeTM(b), 'infBPe', CERT);
}

test('BP-e TM offline: dhCont e xJust depois do CFOP, no XSD', async () => {
  const xml = offline();
  assert.equal(chaveDoXML(xml)[34], '2');
  assert.match(xml, /<\/CFOP><dhCont>2026-12-10T10:00:00-03:00<\/dhCont><xJust>Sem conexao com a SEFAZ<\/xJust><\/ide>/);
  assert.deepEqual(await validarBPeTM(xml), []);
});

test('BP-e TM offline: autorizarTM transmite o XML assinado na UF', async () => {
  const pedidos = simularSefaz('<retBPe><cStat>999</cStat><xMotivo>simulado</xMotivo></retBPe>');
  try {
    const xml = offline();
    const r = await autorizarTM(xml, { cert: CERT });
    assert.equal(r.xmlAssinado, xml);
    assert.equal(pedidos[0]!.url, urlServico('BPeTM', 'MG', '2', 'BPeRecepcaoTM', '1.00'));
  } finally {
    restaurarSefaz();
  }
});

test('DABPe offline: QR Code com sign e aviso de contingência', async () => {
  const xml = offline();
  assert.throws(() => montarDados(xml), /precisa do certificado/);
  const d = montarDados(xml, { cert: CERT });
  const sign = d.qrCode.match(/&sign=(.+)$/)![1]!;
  assert.ok(verify('sha1', Buffer.from(chaveDoXML(xml)), createPublicKey(CERT.certPEM), Buffer.from(sign, 'base64')));
  assert.equal(d.contingencia, true);
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../../saida/dabpe-contingencia-offline.pdf', import.meta.url), await desenharDABPeTM(xml, { cert: CERT }));
  // Normal: sem sign e sem aviso.
  const normal = montarDados(gerarBPeTM(referencia()));
  assert.doesNotMatch(normal.qrCode, /sign=/);
  assert.equal(normal.contingencia, false);
});

/* ------------------- real: homologação, série 888, MG ------------------- */
// Só com BPE_CONTINGENCIA=1: cria um BP-e TM de verdade. Certificado e cadastro como em autorizar.test.ts.

const PFX = process.env.BPETM_PFX ?? process.env.CTE_PFX;
const SENHA = process.env.BPETM_PFX_SENHA ?? process.env.CTE_PFX_SENHA;

test('real: BP-e TM offline impresso e transmitido depois à UF', { skip: process.env.BPE_CONTINGENCIA !== '1' }, async () => {
  const cert = lerCertificado(readFileSync(PFX!), SENHA!);
  const b = bpeReal(cert);
  Object.assign(b.ide, { tpEmis: '2', dhCont: new Date(Date.now() - 60_000), xJust: 'Teste de contingencia em homologacao' });
  assert.equal(b.ide.tpAmb, '2');
  assert.equal(b.ide.serie, 888);
  const xml = assinar(gerarBPeTM(b), 'infBPe', cert);
  const saida = new URL('../../saida/', import.meta.url);
  mkdirSync(saida, { recursive: true });
  writeFileSync(new URL(`${chaveDoXML(xml)}-dabpe-offline.pdf`, saida), await desenharDABPeTM(xml, { cert }));
  const r = await autorizarTM(xml, { cert, validarXSD: true });
  console.log(`offline ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  writeFileSync(new URL(`${r.chave}-bpeTMProc.xml`, saida), r.xmlProc!);
});
