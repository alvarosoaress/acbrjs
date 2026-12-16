import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarDPS, idDPS } from '../../src/nfse/gerar.ts';
import { validarDPS } from '../../src/nfse/xsd.ts';
import { minima, referencia } from './apoio.ts';

// Escrita à mão pelo writer do ACBr e pelo XSD; os espaços entre tags são só para leitura.
const REF = readFileSync(new URL('DPS-referencia.xml', import.meta.url), 'utf8').replace(/>\s+</g, '><').trim();

test('gera a DPS de referência (produção restrita, NT 009)', async () => {
  const xml = gerarDPS(referencia());
  assert.equal(xml, REF);
  assert.deepEqual(await validarDPS(xml, '2'), []);
});

test('produção usa o leiaute anterior à NT 009 e passa no XSD de produção', async () => {
  const d = referencia();
  d.tpAmb = '1';
  const xml = gerarDPS(d);
  assert.deepEqual(await validarDPS(xml, '1'), []);
  assert.match(xml, /<tpEmit>1<\/tpEmit><cLocEmi>/);
  assert.match(xml, /<\/toma><serv>/);
  assert.match(xml, /<cTribMun>001<\/cTribMun><xDescServ>.*<\/xDescServ><cNBS>/);
  assert.match(xml, /<IBSCBS><finNFSe>0<\/finNFSe><indFinal>0<\/indFinal><cIndOp>100301<\/cIndOp><indDest>1<\/indDest><dest><NIF>/);
  assert.match(xml, /<valores><trib><gIBSCBS><CST>200<\/CST><cClassTrib>200001<\/cClassTrib><gTribRegular>/);
  // O XML de um leiaute reprova no XSD do outro.
  assert.notDeepEqual(await validarDPS(xml, '2'), []);
});

test('mínima (prestador CNPJ, tomador CPF, ISSQN) passa nos dois XSD', async () => {
  for (const tpAmb of ['1', '2'] as const) {
    const xml = gerarDPS(minima(tpAmb));
    assert.deepEqual(await validarDPS(xml, tpAmb), [], tpAmb);
    assert.match(xml, /<toma><CPF>12345678909<\/CPF><xNome>TOMADOR<\/xNome><\/toma>/);
    assert.match(xml, /<totTrib><vTotTrib><vTotTribFed>0.00<\/vTotTribFed><vTotTribEst>0.00<\/vTotTribEst><vTotTribMun>0.00<\/vTotTribMun><\/vTotTrib><\/totTrib>/);
    assert.doesNotMatch(xml, /<subst>|<IBSCBS>|<tribFed>|<infoCompl>|<dest>/);
  }
  assert.match(gerarDPS(minima('2')), /<\/toma><indDest>0<\/indDest><serv>/);
  assert.match(gerarDPS(minima('1')), /<dhEmi>2026-12-03T10:00:00-03:00<\/dhEmi>/);
});

test('completa: tomador no exterior, tribFed, subst e IBS/CBS nos dois XSD', async () => {
  for (const tpAmb of ['1', '2'] as const) {
    const d = referencia();
    d.tpAmb = tpAmb;
    d.toma = { NIF: 'X123', xNome: 'TOMADOR', end: { endExt: { cPais: 'AR', cEndPost: 'C1000', xCidade: 'Buenos Aires', xEstProvReg: 'BA' }, xLgr: 'Calle', nro: '1', xBairro: 'Centro' } };
    d.serv.locPrest = { cPaisPrestacao: 'AR' };
    d.valores.trib.tribMun = { tribISSQN: '3', cPaisResult: 'AR', tpRetISSQN: '1' };
    d.valores.trib.tribFed = { piscofins: { CST: '08' }, vRetCP: 1, vRetIRRF: 2, vRetCSLL: 3 };
    d.valores.trib.totTrib = { vTotTrib: { vTotTribFed: 1, vTotTribEst: 2, vTotTribMun: 3 } };
    const xml = gerarDPS(d);
    assert.deepEqual(await validarDPS(xml, tpAmb), [], tpAmb);
    assert.match(xml, /<piscofins><CST>08<\/CST><\/piscofins><vRetCP>1.00<\/vRetCP>/);
    assert.match(xml, /<locPrest><cPaisPrestacao>AR<\/cPaisPrestacao><\/locPrest>/);
  }
});

test('Simples Nacional: MEI sem tribFed e com indTotTrib; ME/EPP com regApTribSN e pTotTribSN', async () => {
  const mei = referencia();
  mei.prest.regTrib = { opSimpNac: '2', regApTribSN: '1', regEspTrib: '0' };
  mei.valores.trib.totTrib = { indTotTrib: '0', pTotTribSN: 5 };
  let xml = gerarDPS(mei);
  assert.doesNotMatch(xml, /<tribFed>|<regApTribSN>/);
  assert.match(xml, /<totTrib><indTotTrib>0<\/indTotTrib><\/totTrib>/);
  assert.deepEqual(await validarDPS(xml, '2'), []);

  const epp = referencia();
  epp.prest.regTrib = { opSimpNac: '3', regApTribSN: '1', regEspTrib: '0' };
  epp.valores.trib.totTrib = { indTotTrib: '0', pTotTribSN: 5 };
  xml = gerarDPS(epp);
  assert.match(xml, /<opSimpNac>3<\/opSimpNac><regApTribSN>1<\/regApTribSN>/);
  assert.match(xml, /<totTrib><pTotTribSN>5.00<\/pTotTribSN><\/totTrib>/);
  assert.deepEqual(await validarDPS(xml, '2'), []);
});

test('imunidade leva tpImunidade; outra tributação a descarta', () => {
  const d = referencia();
  d.valores.trib.tribMun = { tribISSQN: '2', tpImunidade: '3', tpRetISSQN: '1' };
  assert.match(gerarDPS(d), /<tribISSQN>2<\/tribISSQN><tpImunidade>3<\/tpImunidade>/);
  d.valores.trib.tribMun.tribISSQN = '1';
  assert.doesNotMatch(gerarDPS(d), /tpImunidade/);
});

test('NT 009: CST sem detalhe leva gIBSCBS vazio só nos CST do ACBr', async () => {
  const d = referencia();
  delete d.IBSCBS!.gTribRegular;
  delete d.IBSCBS!.gDif;
  let xml = gerarDPS(d);
  assert.match(xml, /<cClassTrib>200001<\/cClassTrib><gIBSCBS><\/gIBSCBS><\/trib>/);
  assert.deepEqual(await validarDPS(xml, '2'), []);
  d.IBSCBS!.CST = '410';
  xml = gerarDPS(d);
  assert.match(xml, /<cClassTrib>200001<\/cClassTrib><\/trib>/);
  // Produção: gIBSCBS é obrigatório e carrega o CST.
  d.tpAmb = '1';
  assert.deepEqual(await validarDPS(gerarDPS(d), '1'), []);
});

test('cIndOp é obrigatório só em produção; dest em produção exige IBSCBS', async () => {
  const d = referencia();
  delete d.IBSCBS!.cIndOp;
  assert.deepEqual(await validarDPS(gerarDPS(d), '2'), []);
  d.tpAmb = '1';
  assert.throws(() => gerarDPS(d), /Campo obrigatório vazio: cIndOp/);
  delete d.IBSCBS;
  assert.throws(() => gerarDPS(d), /dest exige IBSCBS/);
});

test('idDPS: CNPJ, CPF com zeros à esquerda, série e número no tamanho certo', () => {
  const d = minima('2');
  assert.equal(idDPS(d), 'DPS3131901' + '2' + '11222333000181' + '00001' + '000000000000001');
  d.prest = { CPF: '012.345.678-90', regTrib: d.prest.regTrib };
  d.serie = 12345;
  d.nDPS = 999999999999999;
  const id = idDPS(d);
  assert.equal(id, 'DPS3131901' + '1' + '00001234567890' + '12345' + '999999999999999');
  assert.equal(id.length, 45);
  assert.match(gerarDPS(d), new RegExp(`<infDPS Id="${id}">`));
});

test('o Id nunca é lido do objeto', () => {
  const d = { ...minima('2'), Id: 'DPS0000000000000000000000000000000000000000000' } as never;
  assert.match(gerarDPS(d), /Id="DPS3131901211222333000181/);
});

test('obrigatório vazio lança Campo obrigatório vazio', () => {
  const d = minima('2');
  d.serv.cServ.xDescServ = '  ';
  assert.throws(() => gerarDPS(d), /Campo obrigatório vazio: xDescServ/);
  const e = minima('2');
  e.toma = { xNome: 'SEM DOCUMENTO' };
  assert.throws(() => gerarDPS(e), /Campo obrigatório vazio: cNaoNIF/);
});

test('versao da DPS: 1.02 na produção restrita (NT 009), 1.01 na produção', () => {
  assert.match(gerarDPS(minima('2')), /^<DPS [^>]*versao="1.02">/);
  assert.match(gerarDPS(minima('1')), /^<DPS [^>]*versao="1.01">/);
});
