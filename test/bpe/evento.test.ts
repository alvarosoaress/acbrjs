import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { validarXSD } from '../../src/comum/xsd.ts';
import { cancelar, gerarEventoCancelamento, lerRetornoEvento } from '../../src/bpe/cancelar.ts';
import { consultar, gerarConsSit, lerConsulta } from '../../src/bpe/consultar.ts';
import { ambiente, pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-16T12:00:00Z'));
const CHAVE = '31261111444777000161638887948791971460231939';
const NS = 'http://www.portalfiscal.inf.br/bpe';
const pedido = {
  chave: CHAVE, nProt: '131260000000003', xJust: 'Cancelamento de teste em homologação', tpAmb: '2' as const,
  dhEvento: new Date('2026-11-16T13:30:00Z'),
};

test('consSitBPe passa no XSD', async () => {
  assert.deepEqual(await validarXSD(gerarConsSit(CHAVE, '2'), 'bpe/consSitBPe_v1.00.xsd'), []);
});

test('consulta lê 100 e 101 com protBPe e eventos', () => {
  const prot = '<protBPe versao="1.00"><infProt><nProt>131260000000003</nProt><cStat>100</cStat></infProt></protBPe>';
  const ok = lerConsulta(`<retConsSitBPe versao="1.00"><tpAmb>2</tpAmb><cStat>100</cStat><xMotivo>Autorizado o uso do BP-e</xMotivo>${prot}</retConsSitBPe>`);
  assert.deepEqual([ok.cStat, ok.nProt, ok.eventos.length], [100, '131260000000003', 0]);
  const canc = lerConsulta(
    `<retConsSitBPe versao="1.00"><tpAmb>2</tpAmb><cStat>101</cStat><xMotivo>Cancelamento de BP-e homologado</xMotivo>${prot}` +
    '<procEventoBPe versao="1.00"><x/></procEventoBPe></retConsSitBPe>',
  );
  assert.deepEqual([canc.cStat, canc.xMotivo, canc.nProt, canc.eventos.length], [101, 'Cancelamento de BP-e homologado', '131260000000003', 1]);
});

test('evento de cancelamento tem Id, CNPJ e cOrgao da chave e passa no XSD', async () => {
  const xml = gerarEventoCancelamento(pedido);
  assert.match(xml, new RegExp(`^<eventoBPe xmlns="${NS}" versao="1.00"><infEvento Id="ID110111${CHAVE}01"><cOrgao>31</cOrgao><tpAmb>2</tpAmb><CNPJ>11444777000161</CNPJ>`));
  assert.match(xml, /<dhEvento>2026-11-16T10:30:00-03:00<\/dhEvento>/);
  assert.match(xml, /<detEvento versaoEvento="1.00"><evCancBPe><descEvento>Cancelamento<\/descEvento><nProt>131260000000003<\/nProt><xJust>Cancelamento de teste em homologacao<\/xJust>/);
  assert.deepEqual(await validarXSD(assinar(xml, 'infEvento', CERT), 'bpe/eventoBPe_v1.00.xsd'), []);
  const ev = xml.match(/<evCancBPe>.*<\/evCancBPe>/)![0].replace('<evCancBPe>', `<evCancBPe xmlns="${NS}">`);
  assert.deepEqual(await validarXSD(ev, 'bpe/evCancBPe_v1.00.xsd'), []);
  assert.throws(() => gerarEventoCancelamento({ ...pedido, xJust: 'curto demais' }), /15 a 255/);
});

const retorno = (cStat: number) =>
  `<retEventoBPe xmlns="${NS}" versao="1.00"><infEvento><tpAmb>2</tpAmb><verAplic>MG-BPe</verAplic>` +
  `<cOrgao>31</cOrgao><cStat>${cStat}</cStat><xMotivo>Evento registrado e vinculado ao BP-e</xMotivo><chBPe>${CHAVE}</chBPe>` +
  '<tpEvento>110111</tpEvento><xEvento>Cancelamento</xEvento><nSeqEvento>1</nSeqEvento>' +
  '<dhRegEvento>2026-11-16T10:30:01-03:00</dhRegEvento><nProt>131260000000004</nProt></infEvento></retEventoBPe>';

test('retorno 135 monta o procEventoBPe, que passa no XSD', async () => {
  const xmlEvento = assinar(gerarEventoCancelamento(pedido), 'infEvento', CERT);
  const r = lerRetornoEvento(retorno(135), xmlEvento);
  assert.deepEqual([r.sucesso, r.cStat, r.nProt], [true, 135, '131260000000004']);
  assert.deepEqual(await validarXSD(r.xmlProc!, 'bpe/procEventoBPe_v1.00.xsd'), []);
  const rejeitado = lerRetornoEvento(retorno(220), xmlEvento);
  assert.deepEqual([rejeitado.sucesso, rejeitado.xmlProc], [false, undefined]);
});

test('consulta e cancelamento vão aos serviços de MG', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefaz('<retConsSitBPe><cStat>100</cStat><xMotivo>Autorizado</xMotivo></retConsSitBPe>', retorno(135));
  assert.equal((await consultar(CHAVE, '2', CERT)).cStat, 100);
  assert.equal((await cancelar(pedido, CERT)).sucesso, true);
  assert.deepEqual(pedidos.map((p) => [p.url, p.soapAction]), [
    ['https://hbpe.fazenda.mg.gov.br/bpe/services/BPeConsulta', '"http://www.portalfiscal.inf.br/bpe/wsdl/BPeConsulta/bpeConsultaBP"'],
    ['https://hbpe.fazenda.mg.gov.br/bpe/services/BPeRecepcaoEvento', '"http://www.portalfiscal.inf.br/bpe/wsdl/BPeRecepcaoEvento/bpeRecepcaoEvento"'],
  ]);
  assert.match(pedidos[1]!.corpo, /<bpeDadosMsg xmlns="http:\/\/www\.portalfiscal\.inf\.br\/bpe\/wsdl\/BPeRecepcaoEvento"><eventoBPe /);
});

/**
 * Testes reais em homologação, série 888. Certificado em BPETM_PFX.
 * Consulta: BPE_CHAVE. Cancelamento: também BPE_NPROT e BPE_CANCELAR=1. Nunca em loop.
 */
const e = process.env;
const real = () => lerCertificado(readFileSync(e.BPETM_PFX!), e.BPETM_PFX_SENHA!);
const serie888 = (chave: string) => assert.equal(chave.slice(22, 25), '888', 'O certificado de testes só pode ser usado com série 888');

test('consulta real do BP-e TM em homologação', { skip: !e.BPE_CHAVE }, async () => {
  serie888(e.BPE_CHAVE!);
  const c = await consultar(e.BPE_CHAVE!, ambiente('BPETM'), real());
  console.log(`consulta ${e.BPE_CHAVE}: ${c.cStat} ${c.xMotivo} (${c.eventos.length} evento(s))`);
  assert.ok([100, 101].includes(c.cStat), c.xml);
});

test('cancelamento real do BP-e TM em homologação', { skip: e.BPE_CANCELAR !== '1' }, async () => {
  serie888(e.BPE_CHAVE!);
  const r = await cancelar({ chave: e.BPE_CHAVE!, nProt: e.BPE_NPROT!, xJust: 'Cancelamento de teste do acbrjs em homologacao', tpAmb: ambiente('BPETM') }, real());
  console.log(`cancelamento ${e.BPE_CHAVE}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.sucesso) console.log(r.xmlRetorno);
  assert.equal(r.sucesso, true);
  assert.deepEqual(await validarXSD(r.xmlProc!, 'bpe/procEventoBPe_v1.00.xsd'), []);
});
