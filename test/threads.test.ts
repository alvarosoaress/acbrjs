import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desenharDACTE, gerarDACTE } from '../src/cte/os/dacte.ts';
import { ErroDFe } from '../src/comum/erros.ts';
import { REF } from './cteos/apoio.ts';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('PDF na worker thread: volta Buffer, leva o logo e devolve ErroDFe com o tipo', async () => {
  const pdf = await gerarDACTE(REF, { logo: PNG });
  assert.ok(Buffer.isBuffer(pdf));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  // O logo atravessa a thread como Uint8Array e ainda vira imagem no PDF.
  assert.ok(pdf.includes('/Subtype /Image'));
  await assert.rejects(gerarDACTE(REF.replace('<mod>67</mod>', '<mod>57</mod>')), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
});

// Maior intervalo entre ticks de 5 ms enquanto `fn` roda: quanto o event loop ficou preso.
async function maiorTravamento(fn: () => Promise<unknown>) {
  let ultimo = performance.now();
  let maior = 0;
  const relogio = setInterval(() => {
    const agora = performance.now();
    maior = Math.max(maior, agora - ultimo);
    ultimo = agora;
  }, 5);
  await fn();
  clearInterval(relogio);
  return Math.max(maior, performance.now() - ultimo);
}

test('PDF na worker thread não trava o event loop', async () => {
  await gerarDACTE(REF);
  const lote = (f: typeof gerarDACTE) => () => Promise.all(Array.from({ length: 40 }, () => f(REF)));
  const semThread = await maiorTravamento(lote(desenharDACTE));
  const comThread = await maiorTravamento(lote(gerarDACTE));
  assert.ok(comThread < 100 && comThread * 3 < semThread, `com thread ${comThread.toFixed(0)} ms, sem ${semThread.toFixed(0)} ms`);
});
