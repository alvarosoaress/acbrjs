import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comVaga } from '../src/comum/xsd.ts';

test('comVaga roda no máximo 8 por vez e libera a vaga mesmo com erro', async () => {
  let ativas = 0;
  let pico = 0;
  const tarefa = async (i: number) => {
    pico = Math.max(pico, ++ativas);
    await new Promise((r) => setTimeout(r, 5));
    ativas--;
    if (i % 3 === 0) throw new Error(`falha ${i}`);
    return i;
  };
  const r = await Promise.allSettled(Array.from({ length: 30 }, (_, i) => comVaga(() => tarefa(i))));
  assert.equal(pico, 8);
  assert.equal(r.filter((x) => x.status === 'rejected').length, 10);
  assert.deepEqual(await comVaga(async () => 'livre'), 'livre');
});
