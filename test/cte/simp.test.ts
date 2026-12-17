import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPublicKey, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { chaveDoXML } from '../../src/cte/qrcode.ts';
import { gerarCTeSimp } from '../../src/cte/simp/gerar.ts';
import { gerarAssinadoSimp } from '../../src/cte/simp/autorizar.ts';
import { validarCTeSimp } from '../../src/cte/simp/xsd.ts';
import { validarInfModal } from '../../src/cte/xsd.ts';
import { pfxDeTeste } from '../apoio.ts';
import { comAssinatura, referenciaSimp } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
// Escrito à mão a partir de ACBrCTe.XmlWriter.pas e do XSD; os espaços entre tags são só para leitura.
const REF = readFileSync(new URL('CTeSimp-referencia.xml', import.meta.url), 'utf8').replace(/>\s+</g, '><').trim();
const XNOME_H = 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';
const validacao = (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao';

test('gera o mesmo XML da referência escrita à mão', () => {
  assert.equal(gerarCTeSimp(referenciaSimp()), REF);
});

test('referência passa no cteSimp_v4.00.xsd e o rodo no XSD do modal', async () => {
  assert.deepEqual(await validarCTeSimp(comAssinatura(REF)), []);
  assert.deepEqual(await validarInfModal(REF), []);
  // validarCTeSimp também valida o modal: um rodo inválido aparece.
  assert.notDeepEqual(await validarCTeSimp(comAssinatura(REF.replace('<RNTRC>12345678</RNTRC>', '<RNTRC>123</RNTRC>'))), []);
});

test('tpCTe 6 exige infCteSub; 5 o recusa', async () => {
  const sub = referenciaSimp();
  sub.ide.tpCTe = '6';
  assert.throws(() => gerarCTeSimp(sub), validacao);
  sub.infCteSub = { chCte: '35261211222333000181570010000000021111111114', indAlteraToma: '1' };
  const xml = gerarCTeSimp(sub);
  assert.match(xml, /<\/cobr><infCteSub><chCte>35261211222333000181570010000000021111111114<\/chCte><indAlteraToma>1<\/indAlteraToma><\/infCteSub><imp>/);
  assert.deepEqual(await validarCTeSimp(comAssinatura(xml)), []);
  const cinco = referenciaSimp();
  cinco.infCteSub = sub.infCteSub;
  assert.throws(() => gerarCTeSimp(cinco), validacao);
});

test('tpAmb 2 troca o xNome do tomador, tpAmb 1 não', () => {
  assert.match(gerarCTeSimp(referenciaSimp()), new RegExp(`<toma>.*<xNome>${XNOME_H}</xNome>`));
  const p = referenciaSimp();
  p.ide.tpAmb = '1';
  assert.match(gerarCTeSimp(p), /<toma>.*<xNome>TOMADOR FICTICIO LTDA<\/xNome>/);
});

test('tomador no exterior sai com CNPJ zerado e passa no XSD', async () => {
  const c = referenciaSimp();
  Object.assign(c.toma, { CNPJ: undefined, IE: undefined });
  c.toma.enderToma = { ...c.toma.enderToma, cPais: '0132', xPais: 'ARGENTINA', CEP: undefined };
  const xml = gerarCTeSimp(c);
  assert.match(xml, /<indIEToma>1<\/indIEToma><CNPJ>00000000000000<\/CNPJ>/);
  assert.match(xml, /<cMun>9999999<\/cMun><xMun>EXTERIOR<\/xMun><UF>EX<\/UF><cPais>0132<\/cPais>/);
  assert.deepEqual(await validarCTeSimp(comAssinatura(xml)), []);
});

test('RNTRC ISENTO sai e passa no XSD', async () => {
  const c = referenciaSimp();
  c.infModal = { rodo: { RNTRC: 'ISENTO' } };
  const xml = gerarCTeSimp(c);
  assert.match(xml, /<infModal versaoModal="4.00"><rodo><RNTRC>ISENTO<\/RNTRC><\/rodo><\/infModal>/);
  assert.deepEqual(await validarCTeSimp(comAssinatura(xml)), []);
});

test('emit/IEST sai quando informada (o ACBr não a gera no Simplificado) e passa no XSD', async () => {
  const c = referenciaSimp();
  c.emit.IEST = '123456789';
  const xml = gerarCTeSimp(c);
  assert.match(xml, /<IE>111111111111<\/IE><IEST>123456789<\/IEST><xNome>/);
  assert.deepEqual(await validarCTeSimp(comAssinatura(xml)), []);
});

test('IBS/CBS: CST 000 em det gera gIBSCBS e IBSCBSTot; CST 400 omite o grupo; IBSCBSTot ausente com IBSCBS lança', async () => {
  const xml = gerarCTeSimp(referenciaSimp());
  assert.match(xml, /<det nItem="1">.*<IBSCBS><CST>000<\/CST><cClassTrib>000001<\/cClassTrib><gIBSCBS>/);
  assert.match(xml, /<vTRec>50.00<\/vTRec><IBSCBSTot>.*<\/IBSCBSTot><vTotDFe>151.00<\/vTotDFe><\/total>/);
  assert.doesNotMatch(xml.match(/<imp>.*<\/imp>/)![0], /IBSCBS|vTotDFe/);

  const c400 = referenciaSimp();
  c400.det[0]!.IBSCBS!.CST = '400';
  const x400 = gerarCTeSimp(c400);
  assert.match(x400, /<IBSCBS><CST>400<\/CST><cClassTrib>000001<\/cClassTrib><\/IBSCBS>/);
  assert.deepEqual(await validarCTeSimp(comAssinatura(x400)), []);

  const sem = referenciaSimp();
  delete sem.total.IBSCBSTot;
  assert.throws(() => gerarCTeSimp(sem), validacao);

  // Sem IBSCBS em nenhum det: IBSCBSTot some, mesmo informado, e vTotDFe passa a opcional.
  const nenhum = referenciaSimp();
  delete nenhum.det[0]!.IBSCBS;
  const xn = gerarCTeSimp(nenhum);
  assert.doesNotMatch(xn, /IBSCBS/);
  assert.deepEqual(await validarCTeSimp(comAssinatura(xn)), []);
});

test('det: infNFe e infDocAnt juntos são recusados; nItem em sequência', () => {
  const c = referenciaSimp();
  const docs = c.det[0]!.docs as Record<string, unknown>;
  docs.infDocAnt = [{ chCTe: '35261211222333000181570010000000021111111114', tpPrest: '1' }];
  assert.throws(() => gerarCTeSimp(c), validacao);
  assert.deepEqual([...gerarCTeSimp(referenciaSimp()).matchAll(/<det nItem="(\d+)">/g)].map((m) => m[1]), ['1', '2']);
});

test('ICMSUFFim zerado com UFIni ≠ UFFim e toma.indIEToma 9', async () => {
  const c = referenciaSimp();
  c.toma.indIEToma = '9';
  delete c.toma.IE;
  const xml = gerarCTeSimp(c);
  assert.match(xml, /<\/infAdFisco><ICMSUFFim><vBCUFFim>0.00<\/vBCUFFim>.*<vICMSUFIni>0.00<\/vICMSUFIni><\/ICMSUFFim><\/imp>/);
  assert.deepEqual(await validarCTeSimp(comAssinatura(xml)), []);
  c.ide.UFFim = 'MG';
  assert.doesNotMatch(gerarCTeSimp(c), /ICMSUFFim/);
});

test('aéreo e aquaviário saem no infModal; modal tem de bater com a chave', () => {
  const c = referenciaSimp();
  c.ide.modal = '03';
  c.infModal = { aquav: { vPrest: 10, vAFRMM: 1, xNavio: 'NAVIO', direc: 'N', irin: '1234' } };
  assert.match(gerarCTeSimp(c), /<infModal versaoModal="4.00"><aquav><vPrest>10.00<\/vPrest>/);
  c.ide.modal = '01';
  assert.throws(() => gerarCTeSimp(c), validacao);
});

const DH_CONT = new Date('2026-12-10T13:00:00Z');
const XJUST = 'SEFAZ autorizadora fora do ar';

function simpEm(tpEmis: '2' | '4' | '7' | '8') {
  const c = referenciaSimp();
  Object.assign(c.ide, tpEmis === '2' ? { tpEmis, dhCont: DH_CONT, xJust: XJUST } : { tpEmis });
  return c;
}

test('tpEmis 2, 4, 7 e 8 passam no XSD; dhCont só no 2; 5 e modal 04 são recusados', async () => {
  for (const tpEmis of ['2', '4', '7', '8'] as const) {
    const xml = gerarAssinadoSimp(simpEm(tpEmis), CERT);
    assert.equal(chaveDoXML(xml)[34], tpEmis);
    if (tpEmis === '2') assert.match(xml, /<retira>0<\/retira><dhCont>2026-12-10T10:00:00-03:00<\/dhCont><xJust>SEFAZ autorizadora fora do ar<\/xJust><\/ide>/);
    else assert.doesNotMatch(xml, /dhCont|xJust/);
    assert.deepEqual(await validarCTeSimp(xml), [], `tpEmis ${tpEmis}`);
  }
  const com = simpEm('8');
  Object.assign(com.ide, { dhCont: DH_CONT, xJust: XJUST });
  assert.throws(() => gerarCTeSimp(com), validacao);

  const cinco = referenciaSimp();
  (cinco.ide as { tpEmis: string }).tpEmis = '5';
  assert.throws(() => gerarCTeSimp(cinco), validacao);
  const m4 = referenciaSimp();
  (m4.ide as { modal: string }).modal = '04';
  assert.throws(() => gerarCTeSimp(m4), validacao);
});

test('QR Code com sign no 2 e no 4, sem sign no 8', () => {
  for (const tpEmis of ['2', '4'] as const) {
    const xml = gerarAssinadoSimp(simpEm(tpEmis), CERT);
    const sign = xml.match(/&sign=([^\]]+)\]\]>/)![1]!;
    assert.ok(verify('sha1', Buffer.from(chaveDoXML(xml)), createPublicKey(CERT.certPEM), Buffer.from(sign, 'base64')));
    assert.match(xml, /<\/infCte><infCTeSupl><qrCodCTe>.*<\/qrCodCTe><\/infCTeSupl><Signature/);
  }
  assert.doesNotMatch(gerarAssinadoSimp(simpEm('8'), CERT), /sign=/);
});
