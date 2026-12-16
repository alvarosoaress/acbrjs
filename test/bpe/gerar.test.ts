import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chaveDoXML, gerarBPeTM } from '../../src/bpe/gerar.ts';
import { validarBPeTM } from '../../src/bpe/xsd.ts';
import { modulo11 } from '../../src/comum/util.ts';
import { comAssinatura, referencia } from './apoio.ts';

// Escrito à mão a partir de ACBrBPeXmlWriter.pas e do XSD; os espaços entre tags são só para leitura.
const REF = readFileSync(new URL('BPeTM-referencia.xml', import.meta.url), 'utf8').replace(/>\s+</g, '><').trim();

test('gera o XML de referência', () => {
  assert.equal(gerarBPeTM(referencia()), REF);
});

test('o XML com Signature passa no XSD do BP-e TM', async () => {
  assert.deepEqual(await validarBPeTM(comAssinatura(gerarBPeTM(referencia()))), []);
});

test('mínimo: sem opcionais, ICMS45, ICMS90 e ICMSSN passam no XSD', async () => {
  const b = referencia();
  const det = b.detBPeTM[0]!.det[0]!;
  Object.assign(b.emit, { IM: undefined, CNAE: undefined, xFant: undefined });
  Object.assign(det, { cMunFim: undefined, nContInicio: undefined, nContFim: undefined });
  delete det.imp.IBSCBS;
  delete b.total.IBSCBSTot;
  delete b.total.vTotDFe;
  delete b.infAdic;
  delete b.infRespTec;
  for (const ICMS of [
    { tipo: 'ICMS45', CST: '41' },
    { tipo: 'ICMS90', CST: '90', vBC: 10, pICMS: 12, vICMS: 1.2, vICMSDeson: 1, cBenef: 'MG000001' },
    { tipo: 'ICMSSN', CST: '90', indSN: '1' },
  ] as const) {
    det.imp.ICMS = ICMS;
    const xml = gerarBPeTM(b);
    assert.deepEqual(await validarBPeTM(comAssinatura(xml)), [], ICMS.tipo);
    assert.doesNotMatch(xml, /<IM>|<cMunFim>|<nContInicio>|<IBSCBSTot>|<infAdic>/);
  }
  assert.match(gerarBPeTM(b), /<ICMSSN><CST>90<\/CST><indSN>1<\/indSN><\/ICMSSN>/);
});

test('dois detBPeTM, dois det e Comp repetido saem na ordem', async () => {
  const b = referencia();
  const eqp = b.detBPeTM[0]!;
  const viagem = eqp.det[0]!;
  eqp.det.push({ ...viagem, nViagem: 2, Comp: [{ xNome: 'A', qComp: 3 }, { xNome: 'B', qComp: 4 }, { xNome: 'C', qComp: 12345 }] });
  b.detBPeTM.push({ ...eqp, idEqpCont: 7, det: [{ ...viagem, nViagem: 5 }] });
  const xml = gerarBPeTM(b);
  const ordem = [...xml.matchAll(/idEqpCont="(\d+)"|nViagem="(\d+)"|<qComp>(\d+)</g)].map((m) => m[1] ?? m[2] ?? m[3]);
  assert.deepEqual(ordem, ['1', '1', '00001', '00009', '2', '00003', '00004', '12345', '7', '5', '00001', '00009']);
  assert.deepEqual(await validarBPeTM(comAssinatura(xml)), []);
});

test('CST 000 no IBS/CBS descarta o gIBSCBS sem erro', async () => {
  const b = referencia();
  b.detBPeTM[0]!.det[0]!.imp.IBSCBS!.CST = '000';
  const xml = gerarBPeTM(b);
  assert.match(xml, /<IBSCBS><CST>000<\/CST><cClassTrib>000001<\/cClassTrib><\/IBSCBS>/);
  assert.match(xml, /<IBSCBSTot>/);
  assert.deepEqual(await validarBPeTM(comAssinatura(xml)), []);
});

test('item com IBSCBS exige total.IBSCBSTot', () => {
  const b = referencia();
  delete b.total.IBSCBSTot;
  assert.throws(() => gerarBPeTM(b), /IBSCBSTot/);
});

test('ACBR-10278: com IBSCBSTot, vTotDFe sai 0.00 na gratuidade e é exigido', () => {
  const b = referencia();
  b.total.vTotDFe = 0;
  assert.match(gerarBPeTM(b), /<\/IBSCBSTot><vTotDFe>0.00<\/vTotDFe><\/total>/);
  delete b.total.vTotDFe;
  assert.throws(() => gerarBPeTM(b), /vTotDFe/);
});

test('NT 2026/004: tpRegimeIBSCBS e gTribSN no item e no total, na ordem do XSD', async () => {
  const b = referencia();
  // CRT 3 com regime 3: só o gCBSSN sai (NT 2026/005, r49538).
  b.emit.tpRegimeIBSCBS = '3';
  b.emit.regrasNT2026005 = true;
  const ibscbs = b.detBPeTM[0]!.det[0]!.imp.IBSCBS!;
  ibscbs.gTribSN = { gIBSSN: { pIBSSN: 0, vIBSSN: 0 }, gCBSSN: { pCBSSN: 1.5, vCBSSN: 0.15 } };
  ibscbs.gEstornoCred = { vIBSEstCred: 0.01, vCBSEstCred: 0.01 };
  b.total.IBSCBSTot!.gTribSN = { vIBSSN: 0, vCBSSN: 0.15 };
  b.total.IBSCBSTot!.gEstornoCred = { vIBSEstCred: 0.01, vCBSEstCred: 0.01 };
  const xml = gerarBPeTM(b);
  assert.match(xml, /<tpRegimeIBSCBS>3<\/tpRegimeIBSCBS><\/emit>/);
  assert.match(xml, /<\/gIBSCBS><gTribSN><gCBSSN><pCBSSN>1.5000<\/pCBSSN><vCBSSN>0.15<\/vCBSSN><\/gCBSSN><\/gTribSN><gEstornoCred>/);
  assert.match(xml, /<\/gCBS><gTribSN><vIBSSN>0.00<\/vIBSSN><vCBSSN>0.15<\/vCBSSN><\/gTribSN><gEstornoCred>/);
  assert.deepEqual(await validarBPeTM(comAssinatura(xml)), []);
});

test('chaveDoXML: 44 dígitos, modelo 63 e cBP sorteado quando ausente', () => {
  const b = referencia();
  delete b.ide.cBP;
  const xml = gerarBPeTM(b);
  const chave = chaveDoXML(xml);
  assert.match(chave, /^\d{44}$/);
  assert.equal(chave.slice(20, 22), '63');
  assert.equal(String(modulo11(chave.slice(0, 43))), chave[43]);
  assert.equal(xml.match(/<cBP>(\d{8})<\/cBP>/)![1], chave.slice(35, 43));
});
