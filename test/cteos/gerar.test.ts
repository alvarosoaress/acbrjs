import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarCTeOS } from '../../src/cte/os/gerar.ts';
import type { CTeOS } from '../../src/cte/os/model.ts';
import { validar } from '../apoio.ts';
import { comAssinatura, REF, referencia } from './apoio.ts';

test('gera o mesmo XML do ACBr, sem infCTeSupl e Signature', () => {
  const esperado = REF
    .replace(/<\?xml[^>]*\?>/, '')
    .replace(/<infCTeSupl>.*<\/infCTeSupl>/, '')
    .replace(/<Signature.*<\/Signature>/, '');
  assert.equal(gerarCTeOS(referencia()), esperado);
});

test('XML gerado passa no XSD do CT-e OS e do rodoOS', async () => {
  const cte = referencia();
  cte.infRespTec!.email = 'email@mail.com';
  cte.infCTeNorm!.rodoOS!.veic!.prop!.IE = '12345678901234';
  cte.infCTeNorm!.rodoOS!.infFretamento = { tpFretamento: '1', dhViagem: new Date('2024-01-27T08:00:00-03:00') };
  const xml = gerarCTeOS(cte);
  assert.match(xml, /<infFretamento><tpFretamento>1<\/tpFretamento><dhViagem>2024-01-27T08:00:00-03:00<\/dhViagem><\/infFretamento>/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cteOS_v4.00.xsd'), []);
  const rodoOS = xml.match(/<rodoOS>.*<\/rodoOS>/)![0].replace('<rodoOS>', '<rodoOS xmlns="http://www.portalfiscal.inf.br/cte">');
  assert.deepEqual(await validar(rodoOS, 'cte/cteModalRodoviarioOS_v4.00.xsd'), []);
});

test('transporte de valores não tem infModal e leva refCTeCanc', async () => {
  const cte = referencia();
  cte.infRespTec!.email = 'email@mail.com';
  cte.ide.tpServ = '7';
  delete cte.infCTeNorm!.rodoOS;
  cte.infCTeNorm!.refCTeCanc = '35240118760500000000670010000000021434778690';
  const xml = gerarCTeOS(cte);
  assert.doesNotMatch(xml, /infModal/);
  assert.match(xml, /<\/seg><refCTeCanc>35240118760500000000670010000000021434778690<\/refCTeCanc><cobr>/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cteOS_v4.00.xsd'), []);
});

test('cCT ausente é sorteado e a chave fecha com Id e cDV', () => {
  const cte = referencia();
  delete cte.ide.cCT;
  const xml = gerarCTeOS(cte);
  const chave = xml.match(/Id="CTe(\d{44})"/)![1]!;
  assert.equal(xml.match(/<cCT>(\d{8})<\/cCT>/)![1], chave.slice(35, 43));
  assert.equal(xml.match(/<cDV>(\d)<\/cDV>/)![1], chave.at(-1));
});

test('campo obrigatório vazio gera erro', () => {
  const cte = referencia();
  cte.emit.xNome = ' ';
  assert.throws(() => gerarCTeOS(cte), /xNome/);
});

const comIBSCBS = (): CTeOS => {
  const cte = referencia();
  cte.infRespTec!.email = 'email@mail.com';
  cte.imp.IBSCBS = {
    CST: '000',
    cClassTrib: '000001',
    gIBSCBS: {
      vBC: 100,
      gIBSUF: { pIBSUF: 0.1, vIBSUF: 0.1 },
      gIBSMun: { pIBSMun: 0, vIBSMun: 0 },
      vIBS: 0.1,
      gCBS: { pCBS: 0.9, vCBS: 0.9 },
    },
  };
  cte.imp.vTotDFe = 100;
  return cte;
};

test('IBS/CBS com CST 000 passa no XSD', async () => {
  const xml = gerarCTeOS(comIBSCBS());
  assert.match(xml, /<\/infTribFed><IBSCBS><CST>000<\/CST><cClassTrib>000001<\/cClassTrib><gIBSCBS><vBC>100.00<\/vBC><gIBSUF><pIBSUF>0.1000<\/pIBSUF><vIBSUF>0.10<\/vIBSUF><\/gIBSUF><gIBSMun><pIBSMun>0.0000<\/pIBSMun><vIBSMun>0.00<\/vIBSMun><\/gIBSMun><vIBS>0.10<\/vIBS><gCBS><pCBS>0.9000<\/pCBS><vCBS>0.90<\/vCBS><\/gCBS><\/gIBSCBS><\/IBSCBS><vTotDFe>100.00<\/vTotDFe><\/imp>/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cteOS_v4.00.xsd'), []);
});

test('todos os grupos opcionais da reforma passam no XSD', async () => {
  const cte = comIBSCBS();
  const ch = '35240118760500000000550010000000011434778690';
  cte.ide.gCompraGov = { tpEnteGov: '1', pRedutor: 10, tpOperGov: '1', refDFeAnt: [ch] };
  cte.ide.tpPagAnt = '1';
  cte.ide.gPagAntecipado = [ch];
  const g = cte.imp.IBSCBS!.gIBSCBS!;
  g.gIBSUF.gDif = { pDif: 1, vDif: 0.01 };
  g.gIBSUF.gDevTrib = { vDevTrib: 0.01 };
  g.gIBSUF.gRed = { pRedAliq: 10, pAliqEfet: 0.09 };
  g.gIBSMun.gRed = { pRedAliq: 10, pAliqEfet: 0 };
  g.gCBS.gRed = { pRedAliq: 10, pAliqEfet: 0.81 };
  g.gCBS.gALCZFMCBS = { pAliqEfetRegCBS: 0.9, vTribRegCBS: 0.9 };
  g.gTribRegular = {
    CSTReg: '000', cClassTribReg: '000001', pAliqEfetRegIBSUF: 0.1, vTribRegIBSUF: 0.1,
    pAliqEfetRegIBSMun: 0, vTribRegIBSMun: 0, pAliqEfetRegCBS: 0.9, vTribRegCBS: 0.9,
  };
  g.gTribCompraGov = { pAliqIBSUF: 0.1, vTribIBSUF: 0.1, pAliqIBSMun: 0, vTribIBSMun: 0, pAliqCBS: 0.9, vTribCBS: 0.9 };
  cte.imp.IBSCBS!.indDoacao = true;
  cte.imp.IBSCBS!.gEstornoCred = { vIBSEstCred: 0.1, vCBSEstCred: 0.9 };
  cte.pgtoVinc = [{ nPag: 1, idTransacao: 'TX1', tpMeioPgto: '01', CNPJReceb: '18760500000000', CNPJBasePSP: '18760500' }];
  const xml = gerarCTeOS(cte);
  assert.match(xml, /<\/vTotDFe><\/imp><pgtoVinc><pgto nPag="1" idTransacao="TX1">/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cteOS_v4.00.xsd'), []);
});

test('NT 2026/004: gMultaJuros, tpRegimeIBSCBS e gTribSN na ordem do XSD', async () => {
  const cte = comIBSCBS();
  cte.ide.gMultaJuros = { chCTeRef: '35240118760500000000670010000000011434778690' };
  cte.emit.tpRegimeIBSCBS = '2';
  cte.emit.regrasNT2026005 = true;
  cte.imp.IBSCBS!.gTribSN = { gIBSSN: { pIBSSN: 0.5, vIBSSN: 0.5 }, gCBSSN: { pCBSSN: 0, vCBSSN: 0 } };
  cte.imp.IBSCBS!.gEstornoCred = { vIBSEstCred: 0.1, vCBSEstCred: 0.9 };
  const xml = gerarCTeOS(cte);
  assert.match(xml, /<gMultaJuros><chCTeRef>35240118760500000000670010000000011434778690<\/chCTeRef><\/gMultaJuros><\/ide>/);
  assert.match(xml, /<tpRegimeIBSCBS>2<\/tpRegimeIBSCBS><\/emit>/);
  // CRT 3 com regime 2: gIBSSN e gCBSSN saem, o zerado também (NT 2026/005, r49538).
  assert.match(xml, /<\/gIBSCBS><gTribSN><gIBSSN><pIBSSN>0.5000<\/pIBSSN><vIBSSN>0.50<\/vIBSSN><\/gIBSSN><gCBSSN><pCBSSN>0.0000<\/pCBSSN><vCBSSN>0.00<\/vCBSSN><\/gCBSSN><\/gTribSN><gEstornoCred>/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cteOS_v4.00.xsd'), []);
});

test('padrão do ACBr r49825: gIBSCBS sempre, gTribSN nunca', async () => {
  const cte = comIBSCBS();
  cte.imp.IBSCBS!.gTribSN = { gIBSSN: { pIBSSN: 0.5, vIBSSN: 0.5 } };
  cte.emit.CRT = '1';
  const xml = gerarCTeOS(cte);
  assert.match(xml, /<gIBSCBS>/);
  assert.doesNotMatch(xml, /gTribSN/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cteOS_v4.00.xsd'), []);
});

test('NT 2026/005 (regrasNT2026005): CRT e tpRegimeIBSCBS decidem gIBSCBS e gTribSN', async () => {
  const cte = comIBSCBS();
  cte.emit.regrasNT2026005 = true;
  cte.imp.IBSCBS!.gTribSN = { gIBSSN: { pIBSSN: 0.5, vIBSSN: 0.5 } };
  // CRT 3 sem regime: o gTribSN informado é descartado.
  assert.doesNotMatch(gerarCTeOS(cte), /gTribSN/);
  // CRT 3 com regime 3: só o gCBSSN, zerado.
  cte.emit.tpRegimeIBSCBS = '3';
  assert.match(gerarCTeOS(cte), /<\/gIBSCBS><gTribSN><gCBSSN><pCBSSN>0.0000<\/pCBSSN><vCBSSN>0.00<\/vCBSSN><\/gCBSSN><\/gTribSN>/);
  // Simples sem regime: gIBSCBS some e os dois subgrupos saem.
  cte.emit.CRT = '1';
  delete cte.emit.tpRegimeIBSCBS;
  const xml = gerarCTeOS(cte);
  assert.doesNotMatch(xml, /gIBSCBS/);
  assert.match(xml, /<gTribSN><gIBSSN><pIBSSN>0.5000<\/pIBSSN><vIBSSN>0.50<\/vIBSSN><\/gIBSSN><gCBSSN><pCBSSN>0.0000<\/pCBSSN><vCBSSN>0.00<\/vCBSSN><\/gCBSSN><\/gTribSN>/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cteOS_v4.00.xsd'), []);
});

test('IBSCBS sem vTotDFe gera erro', () => {
  const cte = comIBSCBS();
  delete cte.imp.vTotDFe;
  assert.throws(() => gerarCTeOS(cte), /vTotDFe/);
});

test('gIBSCBS é descartado com CST fora de 000, 200 e 222', async () => {
  const cte = comIBSCBS();
  cte.imp.IBSCBS!.CST = '410';
  const xml = gerarCTeOS(cte);
  assert.match(xml, /<IBSCBS><CST>410<\/CST><cClassTrib>000001<\/cClassTrib><\/IBSCBS>/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cteOS_v4.00.xsd'), []);
});
