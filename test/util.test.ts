import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codigoValido, dataHoraUF, dec, gerarChave, gerarCodigo, limparTexto, modulo11 } from '../src/comum/util.ts';

// Dados de test/XMLCompleto_CTeOS_400.xml, gerado pelo ACBr.
const CHAVE_REF = '35240118760500000000670010000000011434778690';

test('gerarChave reproduz a chave do XML de referência do ACBr', () => {
  const chave = gerarChave({
    cUF: 35,
    dhEmi: new Date('2024-01-26T10:12:11-03:00'),
    cnpj: '18760500000000',
    modelo: 67,
    serie: 1,
    numero: 1,
    tpEmis: '1',
    codigo: 43477869,
  });
  assert.equal(chave, CHAVE_REF);
  assert.equal(chave.at(-1), '0');
});

test('AAMM da chave segue o fuso da UF, não o UTC', () => {
  // 01:00 UTC de 1º de fevereiro ainda é 31 de janeiro em SP.
  const chave = gerarChave({
    cUF: 35, dhEmi: new Date('2024-02-01T01:00:00Z'), cnpj: '18760500000000',
    modelo: 67, serie: 1, numero: 1, tpEmis: '1', codigo: 43477869,
  });
  assert.equal(chave.slice(2, 6), '2401');
});

test('modulo11', () => {
  assert.equal(modulo11(CHAVE_REF.slice(0, 43)), 0);
  assert.equal(modulo11('0'), 0);
  assert.equal(modulo11('1'), 9); // 1*2=2, 11-2
});

test('dataHoraUF aplica o fuso da UF', () => {
  const d = new Date('2024-01-26T13:12:11Z');
  assert.equal(dataHoraUF(d, 'SP'), '2024-01-26T10:12:11-03:00');
  assert.equal(dataHoraUF(d, 'MT'), '2024-01-26T09:12:11-04:00');
  assert.equal(dataHoraUF(d, 'AC'), '2024-01-26T08:12:11-05:00');
});

test('gerarCodigo nunca repete o número nem usa sequência bloqueada', () => {
  assert.equal(codigoValido(12345678, 1), false);
  assert.equal(codigoValido(5, 5), false);
  for (let i = 0; i < 1000; i++) {
    const c = gerarCodigo(7);
    assert.ok(codigoValido(c, 7) && c >= 0 && c < 100_000_000);
  }
});

test('dec arredonda e fixa as casas', () => {
  assert.equal(dec(100), '100.00');
  assert.equal(dec(1.005), '1.01');
  assert.equal(dec(5000, 4), '5000.0000');
});

test('limparTexto', () => {
  assert.equal(limparTexto('  Prestação  de\nserviço  Tatuí '), 'Prestacao de servico Tatui');
});
