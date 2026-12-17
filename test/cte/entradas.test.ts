import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as raiz from '../../src/index.ts';
import * as os from '../../src/cte/os/index.ts';
import * as cte from '../../src/cte/index.ts';

test('acbrjs: só o comum, sem o CT-e OS', () => {
  for (const nome of ['autorizar', 'gerarCTeOS', 'gerarDACTE']) assert.ok(!(nome in raiz), nome);
  assert.equal(typeof raiz.lerCertificado, 'function');
  assert.equal(raiz.ErroCTe, raiz.ErroDFe);
});

test('acbrjs/cteos: os mesmos nomes que acbrjs/cte exportava', () => {
  const nomes = [
    'gerarCTeOS', 'adicionarQRCode', 'chaveDoXML', 'autorizar', 'gerarAssinado', 'consultar', 'cancelar',
    'cartaCorrecao', 'gerarEventoCCe', 'statusServico', 'verificar', 'validarCTeOS', 'gerarDACTE',
  ];
  for (const nome of nomes) assert.equal(typeof (os as Record<string, unknown>)[nome], 'function', nome);
});

test('acbrjs/cte: só a família, sem o OS', () => {
  for (const nome of ['statusServico', 'consultar', 'cancelar', 'cartaCorrecao', 'autorizar', 'gerarAssinado', 'lerRetorno', 'verificar', 'gerarCTe', 'validarCTe']) {
    assert.equal(typeof (cte as Record<string, unknown>)[nome], 'function', nome);
  }
  assert.ok(!('gerarCTeOS' in cte));
});
