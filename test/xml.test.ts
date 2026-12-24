import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerTag } from '../src/comum/xml.ts';
import { validarInfModal } from '../src/mdfe/xsd.ts';

test('lerTag: com atributo, sem atributo, com prefixo, vazia e ausente', () => {
  assert.equal(lerTag('<a><tpAmb>2</tpAmb></a>', 'tpAmb'), '2');
  assert.equal(lerTag('<a><tpAmb x="1" y="2">2</tpAmb></a>', 'tpAmb'), '2');
  assert.equal(lerTag('<s:tpAmb>2</s:tpAmb>', 'tpAmb'), '2');
  assert.equal(lerTag('<tpAmb></tpAmb>', 'tpAmb'), '');
  assert.equal(lerTag('<tpAmb/>', 'tpAmb'), undefined);
  assert.equal(lerTag('<tpAmbX>2</tpAmbX>', 'tpAmb'), undefined);
});

test('lerTag: 200 KB hostil em menos de 1 s', () => {
  const hostil = '<tpAmb '.repeat(30_000);
  const t0 = performance.now();
  assert.equal(lerTag(hostil, 'tpAmb'), undefined);
  const ms = performance.now() - t0;
  console.log(`lerTag hostil: ${ms.toFixed(0)} ms`);
  assert.ok(ms < 1000, `${ms} ms`);
});

test('validarInfModal: 200 KB hostil em menos de 1 s e XML sem modal segue vazio', async () => {
  assert.deepEqual(await validarInfModal('<MDFe><x/></MDFe>'), []);
  const hostil = '<infModal '.repeat(25_000);
  const t0 = performance.now();
  assert.deepEqual(await validarInfModal(hostil), []);
  const ms = performance.now() - t0;
  console.log(`validarInfModal hostil: ${ms.toFixed(0)} ms`);
  assert.ok(ms < 1000, `${ms} ms`);
});
