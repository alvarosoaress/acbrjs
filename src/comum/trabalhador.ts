// Corpo da worker thread de `naThread`: importa o módulo pedido e roda a função.
import { parentPort } from 'node:worker_threads';
import { ErroDFe } from './erros.ts';

parentPort!.on('message', async ({ modulo, funcao, args }: { modulo: string; funcao: string; args: unknown[] }) => {
  try {
    const m = await import(modulo);
    parentPort!.postMessage({ valor: await m[funcao](...args) });
  } catch (e) {
    const erro = e instanceof Error ? e : new Error(String(e));
    parentPort!.postMessage({
      erro: { name: erro.name, message: erro.message, stack: erro.stack, tipo: e instanceof ErroDFe ? e.tipo : undefined },
    });
  }
});
