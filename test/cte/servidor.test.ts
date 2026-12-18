import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { urlServico } from '../../src/comum/servicos.ts';
import { servidor } from '../../src/servidor.ts';
import { pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { REF } from './apoio.ts';
import { REF as REF_OS } from '../cteos/apoio.ts';

async function iniciar(t: import('node:test').TestContext) {
  await new Promise<void>((ok) => servidor.listen(0, ok));
  t.after(() => { servidor.close(); restaurarSefaz(); });
  const url = `http://localhost:${(servidor.address() as AddressInfo).port}`;
  const certificado = pfxDeTeste('1234').toString('base64');
  const post = async (rota: string, corpo: unknown) => {
    const r = await fetch(url + rota, { method: 'POST', body: JSON.stringify(corpo) });
    return { status: r.status, json: await r.json() };
  };
  return { post, certificado };
}

const chave = (modelo: string) => '31' + '2612' + '11222333000181' + modelo + '888' + '000000001' + '1' + '00000001' + '0';

test('/cte/* usa a trava CTE_PRODUCAO', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<x/>');
  const corpo = { certificado, senha: '1234', chave: '123', tpAmb: '1' };
  const bloqueada = await post('/cte/consultar', corpo);
  assert.equal(bloqueada.status, 422);
  assert.match(bloqueada.json.erro, /CTE_PRODUCAO/);
  // A trava do OS não libera o 57.
  process.env.CTEOS_PRODUCAO = '1';
  t.after(() => delete process.env.CTEOS_PRODUCAO);
  assert.match((await post('/cte/consultar', corpo)).json.erro, /CTE_PRODUCAO/);
  // XML puro em /cte/autorizar: o tpAmb sai do XML.
  const xmlProd = { certificado, senha: '1234', cte: REF.replace('<tpAmb>2</tpAmb>', '<tpAmb>1</tpAmb>') };
  assert.match((await post('/cte/autorizar', xmlProd)).json.erro, /CTE_PRODUCAO/);
  process.env.CTE_PRODUCAO = '1';
  t.after(() => delete process.env.CTE_PRODUCAO);
  const liberada = await post('/cte/consultar', corpo);
  assert.equal(liberada.status, 422);
  assert.match(liberada.json.erro, /Chave inválida/);
  assert.equal(pedidos.length, 0);
});

test('/autorizar e /cte/autorizar: com XML em cte, vale o tpAmb do XML, não o do corpo', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<x/>');
  const prod = REF.replace('<tpAmb>2</tpAmb>', '<tpAmb>1</tpAmb>');
  for (const rota of ['/cte/autorizar', '/autorizar']) {
    const r = await post(rota, { certificado, senha: '1234', tpAmb: '2', cte: prod });
    assert.equal(r.status, 422, rota);
    assert.match(r.json.erro, /Produção bloqueada/, rota);
  }
  // Objeto: vale o `ide.tpAmb` do documento, não o do corpo.
  for (const rota of ['/cte/autorizar', '/autorizar']) {
    const r = await post(rota, { certificado, senha: '1234', tpAmb: '2', cte: { ide: { tpAmb: '1' } } });
    assert.equal(r.status, 422, rota);
    assert.match(r.json.erro, /Produção bloqueada \(tpAmb 1\)/, rota);
  }
  assert.equal(pedidos.length, 0);
});

test('/cte/consultar e /cte/cancelar recusam chave de modelo 67', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<x/>');
  for (const rota of ['/cte/consultar', '/cte/cancelar']) {
    const r = await post(rota, { certificado, senha: '1234', chave: chave('67'), nProt: '1', xJust: 'justificativa de teste', tpAmb: '2' });
    assert.equal(r.status, 422, rota);
    assert.equal(r.json.tipo, 'validacao');
    assert.match(r.json.erro, /modelo 57/, rota);
    assert.match(r.json.erro, /modelo 67/, rota);
  }
  assert.equal(pedidos.length, 0);
});

test('/cte/autorizar recusa XML de CT-e OS', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<x/>');
  const os = REF.replace('<CTe ', '<CTeOS ').replace('</CTe>', '</CTeOS>');
  const r = await post('/cte/autorizar', { certificado, senha: '1234', cte: os });
  assert.equal(r.status, 422);
  assert.equal(r.json.tipo, 'validacao');
  assert.equal(pedidos.length, 0);
});

test('/cte/status chega ao CTeStatusServicoV4 da seção CTe_*', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<retConsStatServCTe versao="4.00"><tpAmb>2</tpAmb><cStat>107</cStat><xMotivo>Servico em Operacao</xMotivo></retConsStatServCTe>');
  const r = await post('/cte/status', { certificado, senha: '1234', uf: 'MG', tpAmb: '2' });
  assert.equal(r.status, 200);
  assert.equal(r.json.cStat, 107);
  assert.equal(pedidos[0]!.url, urlServico('CTe', 'MG', '2', 'CTeStatusServico'));
});

test('/cte/dacte devolve o PDF do 57 sem certificado e recusa o XML do OS com 422', async (t) => {
  await new Promise<void>((ok) => servidor.listen(0, ok));
  t.after(() => servidor.close());
  const url = `http://localhost:${(servidor.address() as AddressInfo).port}/cte/dacte`;
  for (const body of [JSON.stringify({ xml: REF, sistema: 'teste' }), REF]) {
    const r = await fetch(url, { method: 'POST', body });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'application/pdf');
    assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  }
  const os = await fetch(url, { method: 'POST', body: REF_OS });
  assert.equal(os.status, 422);
  assert.equal((await os.json()).tipo, 'validacao');
  assert.equal((await fetch(url, { method: 'POST', body: '{}' })).status, 422);
});

test('/cte/dacte com leiaute=a5 (JSON ou query) devolve o A5; leiaute desconhecido volta 422', async (t) => {
  await new Promise<void>((ok) => servidor.listen(0, ok));
  t.after(() => servidor.close());
  const url = `http://localhost:${(servidor.address() as AddressInfo).port}/cte/dacte`;
  const largura = async (r: Response) => {
    assert.equal(r.status, 200);
    const pdf = Buffer.from(await r.arrayBuffer()).toString('latin1');
    return Math.round(Number(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf)![2]));
  };
  assert.equal(await largura(await fetch(url, { method: 'POST', body: JSON.stringify({ xml: REF, leiaute: 'a5' }) })), 420);
  assert.equal(await largura(await fetch(`${url}?leiaute=a5`, { method: 'POST', body: REF })), 420);
  assert.equal(await largura(await fetch(url, { method: 'POST', body: REF })), 842);
  const ruim = await fetch(`${url}?leiaute=paisagem`, { method: 'POST', body: REF });
  assert.equal(ruim.status, 422);
});

test('/cte/dacte repassa epecEnviado (JSON ou query) ao DACTE', async (t) => {
  await new Promise<void>((ok) => servidor.listen(0, ok));
  t.after(() => servidor.close());
  const url = `http://localhost:${(servidor.address() as AddressInfo).port}/cte/dacte`;
  const epec = REF.replace('<tpEmis>1</tpEmis>', '<tpEmis>4</tpEmis>');
  // O /ID do PDF muda a cada chamada, mas o tamanho não; a frase da EPEC o aumenta.
  const tamanho = async (r: Response) => (await r.arrayBuffer()).byteLength;
  const sem = await tamanho(await fetch(url, { method: 'POST', body: epec }));
  assert.equal(await tamanho(await fetch(url, { method: 'POST', body: epec })), sem);
  assert.ok(await tamanho(await fetch(url, { method: 'POST', body: JSON.stringify({ xml: epec, epecEnviado: true }) })) > sem);
  assert.ok(await tamanho(await fetch(`${url}?epecEnviado=1`, { method: 'POST', body: epec })) > sem);
});
