import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import https from 'node:https';
import { createServer, type Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import { syncBuiltinESMExports } from 'node:module';
import { Readable } from 'node:stream';
import { lerCertificado } from '../src/comum/certificado.ts';
import { ErroDFe } from '../src/comum/erros.ts';
import { requisitar } from '../src/comum/rest.ts';
import { pfxDeTeste } from './apoio.ts';

const cert = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));

/** Troca `https.request` por um servidor que responde `status` e `texto`. Devolve os pedidos. */
function responder(status: number, texto: string) {
  const pedidos: { url: string; method: string; headers: Record<string, string | number>; corpo?: string }[] = [];
  mock.method(https, 'request', (url: string, opts: { method: string; headers: Record<string, string | number> }, cb: (res: Readable) => void) =>
    Object.assign(new EventEmitter(), {
      end(corpo?: Buffer) {
        pedidos.push({ url, method: opts.method, headers: opts.headers, corpo: corpo?.toString('utf8') });
        cb(Object.assign(Readable.from([Buffer.from(texto)]), { statusCode: status }));
      },
    }));
  syncBuiltinESMExports();
  return pedidos;
}

function restaurar() {
  mock.restoreAll();
  syncBuiltinESMExports();
}

test('requisitar: 200 devolve o JSON, com corpo e cabeçalhos JSON', async (t) => {
  t.after(restaurar);
  const pedidos = responder(200, '{"chaveAcesso":"123"}');
  const r = await requisitar({ url: 'https://x/nfse', metodo: 'POST', cert, corpo: { dpsXmlGZipB64: 'abc' } });
  assert.deepEqual(r, { status: 200, json: { chaveAcesso: '123' } });
  assert.equal(pedidos[0]!.method, 'POST');
  assert.equal(pedidos[0]!.corpo, '{"dpsXmlGZipB64":"abc"}');
  assert.equal(pedidos[0]!.headers['Content-Type'], 'application/json');
  assert.equal(pedidos[0]!.headers.Accept, 'application/json');
  assert.equal(pedidos[0]!.headers['Content-Length'], 23);
});

test('requisitar: GET vai sem corpo', async (t) => {
  t.after(restaurar);
  const pedidos = responder(200, '{}');
  await requisitar({ url: 'https://x/nfse/1', metodo: 'GET', cert });
  assert.equal(pedidos[0]!.method, 'GET');
  assert.equal(pedidos[0]!.corpo, undefined);
  assert.equal(pedidos[0]!.headers['Content-Length'], undefined);
});

test('requisitar: 400 com erros volta como resultado', async (t) => {
  t.after(restaurar);
  responder(400, '{"erros":[{"Codigo":"E0001","Descricao":"x"}]}');
  const r = await requisitar({ url: 'https://x/nfse', metodo: 'POST', cert, corpo: {} });
  assert.equal(r.status, 400);
  assert.deepEqual(r.json, { erros: [{ Codigo: 'E0001', Descricao: 'x' }] });
});

test('requisitar: 500 e corpo que não é JSON lançam ErroDFe sefaz', async (t) => {
  t.after(restaurar);
  responder(500, '{"erro":"interno"}');
  await assert.rejects(requisitar({ url: 'https://x/a', metodo: 'GET', cert }), (e) => e instanceof ErroDFe && e.tipo === 'sefaz' && /HTTP 500/.test(e.message));
  restaurar();
  responder(200, '<html>manutenção</html>');
  await assert.rejects(requisitar({ url: 'https://x/a', metodo: 'GET', cert }), (e) => e instanceof ErroDFe && e.tipo === 'sefaz' && /sem JSON/.test(e.message));
});

test('requisitar: servidor que não responde lança ErroDFe tempo', async (t) => {
  // Aceita a conexão e nunca completa o TLS.
  const sockets: Socket[] = [];
  const mudo = createServer((s) => sockets.push(s));
  await new Promise<void>((ok) => mudo.listen(0, '127.0.0.1', ok));
  t.after(() => { sockets.forEach((s) => s.destroy()); mudo.close(); });
  const url = `https://127.0.0.1:${(mudo.address() as AddressInfo).port}/nfse`;
  await assert.rejects(requisitar({ url, metodo: 'GET', cert, timeoutMs: 100 }), (e) => e instanceof ErroDFe && e.tipo === 'tempo');
});

test('requisitar: falha de rede lança ErroDFe conexao', async () => {
  await assert.rejects(
    requisitar({ url: 'https://127.0.0.1:1/x', metodo: 'GET', cert }),
    (e) => e instanceof ErroDFe && e.tipo === 'conexao' && /ECONNREFUSED/.test(e.message),
  );
});
