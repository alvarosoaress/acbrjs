import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { cancelar, gerarEventoCancelamento } from '../../src/cte/cancelar.ts';
import { lerRetornoEvento } from '../../src/cte/evento.ts';
import { gerarEventoCCe } from '../../src/cte/cce.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { consultar, lerConsulta } from '../../src/cte/consultar.ts';
import { envelope } from '../../src/comum/soap.ts';
import { pfxDeTeste, validar } from '../apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
const CHAVE = '31261111222333000181678887944031711588260530';
const pedido = {
  chave: CHAVE, nProt: '131260000000005', xJust: 'Cancelamento de teste em homologação', tpAmb: '2' as const,
  dhEvento: new Date('2026-11-11T13:30:00Z'),
};

test('evento de cancelamento tem Id, CNPJ e cOrgao da chave e passa no XSD', async () => {
  const xml = gerarEventoCancelamento(pedido);
  assert.match(xml, new RegExp(`<infEvento Id="ID110111${CHAVE}001"><cOrgao>31</cOrgao><tpAmb>2</tpAmb><CNPJ>11222333000181</CNPJ>`));
  assert.match(xml, /<dhEvento>2026-11-11T10:30:00-03:00<\/dhEvento>/);
  assert.match(xml, /<xJust>Cancelamento de teste em homologacao<\/xJust>/);
  assert.deepEqual(await validar(assinar(xml, 'infEvento', CERT), 'cte/eventoCTe_v4.00.xsd'), []);
  const ev = xml.match(/<evCancCTe>.*<\/evCancCTe>/)![0].replace('<evCancCTe>', '<evCancCTe xmlns="http://www.portalfiscal.inf.br/cte">');
  assert.deepEqual(await validar(ev, 'cte/evCancCTe_v4.00.xsd'), []);
});

test('xJust fora de 15 a 255 caracteres gera erro', () => {
  assert.throws(() => gerarEventoCancelamento({ ...pedido, xJust: 'curto demais' }), /15 a 255/);
});

test('retorno 135 monta o procEventoCTe, que passa no XSD', async () => {
  const xmlEvento = assinar(gerarEventoCancelamento(pedido), 'infEvento', CERT);
  const ret =
    '<retEventoCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><infEvento><tpAmb>2</tpAmb><verAplic>W-7.4.2</verAplic>' +
    `<cOrgao>31</cOrgao><cStat>135</cStat><xMotivo>Evento registrado e vinculado a CT-e</xMotivo><chCTe>${CHAVE}</chCTe>` +
    '<tpEvento>110111</tpEvento><xEvento>Cancelamento</xEvento><nSeqEvento>1</nSeqEvento>' +
    '<dhRegEvento>2026-11-11T10:30:01-03:00</dhRegEvento><nProt>131260000000006</nProt></infEvento></retEventoCTe>';
  const r = lerRetornoEvento(ret, xmlEvento);
  assert.deepEqual([r.sucesso, r.cStat, r.nProt], [true, 135, '131260000000006']);
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procEventoCTe_v4.00.xsd'), []);
  const rejeitado = lerRetornoEvento(ret.replace('<cStat>135', '<cStat>220'), xmlEvento);
  assert.deepEqual([rejeitado.sucesso, rejeitado.xmlProc], [false, undefined]);
});

test('consulta lê protCTe e eventos', () => {
  const xml =
    '<retConsSitCTe versao="4.00"><tpAmb>2</tpAmb><verAplic>W</verAplic><cStat>101</cStat><xMotivo>Cancelamento de CT-e homologado</xMotivo><cUF>31</cUF>' +
    '<protCTe versao="4.00"><infProt><nProt>131260000000005</nProt><cStat>100</cStat></infProt></protCTe>' +
    '<procEventoCTe versao="4.00"><x/></procEventoCTe></retConsSitCTe>';
  const c = lerConsulta(xml);
  assert.deepEqual([c.cStat, c.xMotivo, c.nProt, c.eventos.length], [101, 'Cancelamento de CT-e homologado', '131260000000005', 1]);
});

test('envelope do MT usa o prefixo soap', () => {
  assert.match(envelope('cte', 'CTeRecepcaoEventoV4', '<x/>', 'soap'), /^<soap:Envelope .*xmlns:soap="http:\/\/www.w3.org\/2003\/05\/soap-envelope"><soap:Body>/);
});

/**
 * Testes reais em homologação, só com o certificado de testes e série 888.
 * Consulta: CTEOS_PFX, CTEOS_PFX_SENHA e CTEOS_CHAVE.
 * Cancelamento: também CTEOS_NPROT e CTEOS_CANCELAR=1.
 */
const e = process.env;
const real = () => lerCertificado(readFileSync(e.CTEOS_PFX!), e.CTEOS_PFX_SENHA!);
const serie888 = (chave: string) => assert.equal(chave.slice(22, 25), '888', 'O certificado de testes só pode ser usado com série 888');

test('consulta real em homologação', { skip: !e.CTEOS_CHAVE }, async () => {
  serie888(e.CTEOS_CHAVE!);
  const c = await consultar(e.CTEOS_CHAVE!, '2', real());
  console.log(`consulta ${e.CTEOS_CHAVE}: ${c.cStat} ${c.xMotivo} (${c.eventos.length} evento(s))`);
  assert.ok([100, 101].includes(c.cStat), c.xml);
});

test('cancelamento real em homologação', { skip: e.CTEOS_CANCELAR !== '1' }, async () => {
  serie888(e.CTEOS_CHAVE!);
  const r = await cancelar({ chave: e.CTEOS_CHAVE!, nProt: e.CTEOS_NPROT!, xJust: 'Cancelamento de teste do acbrjs em homologacao', tpAmb: '2' }, real());
  console.log(`cancelamento ${e.CTEOS_CHAVE}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.sucesso) console.log(r.xmlRetorno);
  assert.equal(r.sucesso, true);
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procEventoCTe_v4.00.xsd'), []);
});

test('CC-e passa no XSD do evento e do evCCeCTe', async () => {
  const xml = gerarEventoCCe({
    chave: CHAVE, tpAmb: '2', nSeqEvento: 2, dhEvento: new Date('2026-11-11T13:00:00Z'),
    correcoes: [
      { grupoAlterado: 'compl', campoAlterado: 'xObs', valorAlterado: 'Nova observação' },
      { grupoAlterado: 'seg', campoAlterado: 'xSeg', valorAlterado: 'X', nroItemAlterado: 1 },
    ],
  });
  assert.match(xml, new RegExp(`Id="ID110110${CHAVE}002"`));
  assert.match(xml, /<nroItemAlterado>01<\/nroItemAlterado>/);
  assert.deepEqual(await validar(assinar(xml, 'infEvento', CERT), 'cte/eventoCTe_v4.00.xsd'), []);
  const ev = xml.match(/<evCCeCTe>.*<\/evCCeCTe>/)![0].replace('<evCCeCTe>', '<evCCeCTe xmlns="http://www.portalfiscal.inf.br/cte">');
  assert.deepEqual(await validar(ev, 'cte/evCCeCTe_v4.00.xsd'), []);
  assert.throws(() => gerarEventoCCe({ chave: CHAVE, tpAmb: '2', nSeqEvento: 1, correcoes: [] }), /ao menos uma/);
});
