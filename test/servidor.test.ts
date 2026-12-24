import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect, type AddressInfo } from 'node:net';
import { servidor } from '../src/servidor.ts';
import { pfxDeTeste } from './apoio.ts';
import { REF } from './cteos/apoio.ts';

test('servidor HTTP: rota, JSON, certificado e erros sem rede', async (t) => {
  await new Promise<void>((ok) => servidor.listen(0, ok));
  t.after(() => servidor.close());
  const url = `http://localhost:${(servidor.address() as AddressInfo).port}`;
  const post = async (rota: string, corpo: unknown) => {
    const r = await fetch(url + rota, { method: 'POST', body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) });
    return { status: r.status, json: await r.json() };
  };
  const certificado = pfxDeTeste('1234').toString('base64');

  assert.equal((await post('/nada', {})).status, 404);
  assert.equal((await post('/status', '{x')).status, 422);
  assert.deepEqual((await post('/status', { uf: 'MG' })).json.tipo, 'validacao');

  const senhaErrada = await post('/status', { certificado, senha: 'errada', uf: 'MG', tpAmb: '2' });
  assert.equal(senhaErrada.status, 400);
  assert.equal(senhaErrada.json.tipo, 'certificado');

  // Certificado aberto; a chave inválida para antes de qualquer chamada à SEFAZ.
  const chave = await post('/consultar', { certificado, senha: '1234', chave: '123', tpAmb: '2' });
  assert.equal(chave.status, 422);
  assert.match(chave.json.erro, /Chave inválida/);

  // As rotas do OS só aceitam chave de modelo 67, antes de qualquer chamada à SEFAZ.
  const chave57 = '31' + '2612' + '11222333000181' + '57' + '888' + '000000001' + '1' + '00000001' + '0';
  for (const rota of ['/consultar', '/cancelar']) {
    const r = await post(rota, { certificado, senha: '1234', chave: chave57, nProt: '1', xJust: 'justificativa de teste', tpAmb: '2' });
    assert.equal(r.status, 422, rota);
    assert.match(r.json.erro, /Chave não é de CT-e OS \(modelo 67\)/, rota);
  }

  const producao = { certificado, senha: '1234', chave: '123', tpAmb: '1' };
  const bloqueada = await post('/consultar', producao);
  assert.equal(bloqueada.status, 422);
  assert.match(bloqueada.json.erro, /Produção bloqueada.*CTEOS_PRODUCAO=1/);
  assert.match((await post('/autorizar', { certificado, senha: '1234', cte: { ide: { tpAmb: 1 } } })).json.erro, /Produção bloqueada/);
  // A trava do modelo 57 não libera as rotas do OS.
  process.env.CTE_PRODUCAO = '1';
  t.after(() => delete process.env.CTE_PRODUCAO);
  assert.match((await post('/consultar', producao)).json.erro, /Produção bloqueada/);
  process.env.CTEOS_PRODUCAO = '1';
  t.after(() => delete process.env.CTEOS_PRODUCAO);
  assert.match((await post('/consultar', producao)).json.erro, /Chave inválida/);

  // `cte` em XML: a trava lê o tpAmb do XML (produção, com CTEOS_PRODUCAO ligada, passa; homologação não é bloqueada).
  delete process.env.CTEOS_PRODUCAO;
  const xmlProd = REF.replace('<tpAmb>2</tpAmb>', '<tpAmb>1</tpAmb>');
  assert.match((await post('/autorizar', { certificado, senha: '1234', tpAmb: '2', cte: xmlProd })).json.erro, /Produção bloqueada \(tpAmb 1\)/);
  process.env.CTEOS_PRODUCAO = '1';

  const xJust = await post('/cancelar', { certificado, senha: '1234', chave: '3'.repeat(44), nProt: '1', xJust: 'curta', tpAmb: '2' });
  assert.equal(xJust.status, 422);
});

test('servidor HTTP: /dacte devolve o PDF sem certificado', async (t) => {
  await new Promise<void>((ok) => servidor.listen(0, ok));
  t.after(() => servidor.close());
  const url = `http://localhost:${(servidor.address() as AddressInfo).port}/dacte`;

  for (const body of [JSON.stringify({ xml: REF }), REF]) {
    const r = await fetch(url, { method: 'POST', body });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'application/pdf');
    assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  }
  assert.equal((await fetch(url, { method: 'POST', body: '{}' })).status, 422);
  assert.equal((await fetch(url, { method: 'POST', body: '<nada/>' })).status, 422);
});

test('servidor HTTP: URL malformada (GET //) volta 400 e o servidor segue respondendo', { timeout: 5000 }, async (t) => {
  await new Promise<void>((ok) => servidor.listen(0, ok));
  t.after(() => servidor.close());
  const porta = (servidor.address() as AddressInfo).port;
  const cru = await new Promise<string>((ok, falha) => {
    const s = connect(porta, 'localhost', () => s.write('GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'));
    let r = '';
    s.on('data', (d) => (r += d)).on('end', () => ok(r)).on('error', falha);
  });
  assert.match(cru, /^HTTP\/1\.1 400 /);
  assert.match(cru, /"tipo":"validacao"/);
  const normal = await fetch(`http://localhost:${porta}/nada`, { method: 'POST', body: '{}' });
  assert.equal(normal.status, 404);
});
