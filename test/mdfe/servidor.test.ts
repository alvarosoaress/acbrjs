import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { servidor } from '../../src/servidor.ts';
import { pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { REF } from './apoio.ts';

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

test('/mdfe/* usa a trava MDFE_PRODUCAO; as outras não a liberam', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<x/>');
  const corpo = { certificado, senha: '1234', chave: '123', tpAmb: '1' };
  const bloqueada = await post('/mdfe/consultar', corpo);
  assert.equal(bloqueada.status, 422);
  assert.match(bloqueada.json.erro, /MDFE_PRODUCAO/);
  process.env.CTE_PRODUCAO = '1';
  process.env.CTEOS_PRODUCAO = '1';
  t.after(() => { delete process.env.CTE_PRODUCAO; delete process.env.CTEOS_PRODUCAO; delete process.env.MDFE_PRODUCAO; });
  assert.match((await post('/mdfe/consultar', corpo)).json.erro, /MDFE_PRODUCAO/);
  process.env.MDFE_PRODUCAO = '1';
  const liberada = await post('/mdfe/consultar', corpo);
  assert.equal(liberada.status, 422);
  assert.match(liberada.json.erro, /Chave inválida/);
  assert.equal(pedidos.length, 0);
});

test('/mdfe/autorizar: vale o tpAmb do XML em mdfe', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<x/>');
  const r = await post('/mdfe/autorizar', { certificado, senha: '1234', tpAmb: '2', mdfe: REF.replace('<tpAmb>2</tpAmb>', '<tpAmb>1</tpAmb>') });
  assert.equal(r.status, 422);
  assert.match(r.json.erro, /MDFE_PRODUCAO/);
  assert.equal(pedidos.length, 0);
});

test('/mdfe/consultar recusa chave de modelo 57', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<x/>');
  const r = await post('/mdfe/consultar', { certificado, senha: '1234', tpAmb: '2', chave: chave('57') });
  assert.equal(r.status, 422);
  assert.match(r.json.erro, /modelo 58/);
  assert.equal(pedidos.length, 0);
});

test('/mdfe/status chega a MDFeStatusServico', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<retConsStatServMDFe versao="3.00"><tpAmb>2</tpAmb><cStat>107</cStat><xMotivo>Servico em Operacao</xMotivo></retConsStatServMDFe>');
  const r = await post('/mdfe/status', { certificado, senha: '1234', uf: 'MG', tpAmb: '2' });
  assert.equal(r.status, 200);
  assert.equal(r.json.cStat, 107);
  assert.match(pedidos[0]!.url, /MDFeStatusServico/);
});

test('a trava do /mdfe não é contornada por cte, mdfe ou tpAmb de outra rota', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<x/>');
  const prod = REF.replace('<tpAmb>2</tpAmb>', '<tpAmb>1</tpAmb>');
  const base = { certificado, senha: '1234' };
  const a = await post('/mdfe/autorizar', { ...base, cte: { ide: { tpAmb: '2' } }, mdfe: prod });
  assert.equal(a.status, 422);
  assert.match(a.json.erro, /MDFE_PRODUCAO/);
  const b = await post('/mdfe/status', { ...base, uf: 'MG', tpAmb: '1', mdfe: REF });
  assert.equal(b.status, 422);
  assert.match(b.json.erro, /MDFE_PRODUCAO/);
  const c = await post('/mdfe/autorizar', { ...base, tpAmb: '2' });
  assert.equal(c.status, 422);
  // Nas rotas do CT-e OS, um campo mdfe em tpAmb 2 não libera tpAmb 1.
  const d = await post('/consultar', { ...base, chave: '123', tpAmb: '1', mdfe: REF });
  assert.equal(d.status, 422);
  assert.match(d.json.erro, /CTEOS_PRODUCAO/);
  assert.equal(pedidos.length, 0);
});

test('/mdfe/cancelar e /mdfe/encerrar: trava por dados.tpAmb e chave de outro modelo', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<x/>');
  const base = { certificado, senha: '1234', nProt: '135240000000001', xJust: 'Cancelamento de teste do MDF-e', cUF: '31', cMun: '3106200' };
  for (const rota of ['/mdfe/cancelar', '/mdfe/encerrar']) {
    const prod = await post(rota, { ...base, chave: chave('58'), tpAmb: '1' });
    assert.equal(prod.status, 422);
    assert.match(prod.json.erro, /MDFE_PRODUCAO/);
    // Campos mdfe/cte do corpo não mudam a trava.
    const cte = await post(rota, { ...base, chave: chave('58'), tpAmb: '1', mdfe: REF, cte: { ide: { tpAmb: '2' } } });
    assert.equal(cte.status, 422);
    assert.match(cte.json.erro, /MDFE_PRODUCAO/);
    const outro = await post(rota, { ...base, chave: chave('57'), tpAmb: '2' });
    assert.equal(outro.status, 422);
    assert.match(outro.json.erro, /modelo 58/);
  }
  assert.equal(pedidos.length, 0);
});

test('/mdfe/nao-encerrados: trava por dados.tpAmb, CNPJ e CPF juntos e resposta', async (t) => {
  const { post, certificado } = await iniciar(t);
  const pedidos = simularSefaz('<retConsMDFeNaoEnc><cStat>111</cStat><xMotivo>Consulta com MDF-e</xMotivo><infMDFe><chMDFe>31261211222333000181580888000000001100000001</chMDFe><nProt>131260000000001</nProt></infMDFe></retConsMDFeNaoEnc>');
  const base = { certificado, senha: '1234', uf: 'MG', CNPJ: '11222333000181' };
  process.env.CTE_PRODUCAO = '1';
  t.after(() => { delete process.env.CTE_PRODUCAO; });
  const prod = await post('/mdfe/nao-encerrados', { ...base, tpAmb: '1', mdfe: REF });
  assert.equal(prod.status, 422);
  assert.match(prod.json.erro, /MDFE_PRODUCAO/);
  const dois = await post('/mdfe/nao-encerrados', { ...base, tpAmb: '2', CPF: '11144477735' });
  assert.equal(dois.status, 422);
  assert.equal(pedidos.length, 0);
  const ok = await post('/mdfe/nao-encerrados', { ...base, tpAmb: '2' });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.cStat, 111);
  assert.equal(ok.json.mdfes.length, 1);
  assert.match(pedidos[0]!.url, /MDFeConsNaoEnc/);
});

test('/mdfe/damdfe devolve o PDF sem certificado e recusa XML de outro documento com 422', async (t) => {
  await new Promise<void>((ok) => servidor.listen(0, ok));
  t.after(() => servidor.close());
  const url = `http://localhost:${(servidor.address() as AddressInfo).port}/mdfe/damdfe`;
  const pdf = async (r: Response) => Buffer.from(await r.arrayBuffer()).subarray(0, 5).toString();
  const puro = await fetch(`${url}?sistema=X&cancelado=1&encerrado=1`, { method: 'POST', body: REF });
  assert.equal(puro.status, 200);
  assert.equal(puro.headers.get('content-type'), 'application/pdf');
  assert.equal(await pdf(puro), '%PDF-');
  const json = await fetch(url, { method: 'POST', body: JSON.stringify({ xml: REF, sistema: 'X' }) });
  assert.equal(json.status, 200);
  assert.equal(await pdf(json), '%PDF-');
  assert.equal((await fetch(url, { method: 'POST', body: '{}' })).status, 422);
  const cte = await fetch(url, { method: 'POST', body: '<cteProc><CTe><infCte Id="CTe1"><ide><mod>57</mod></ide></infCte></CTe></cteProc>' });
  assert.equal(cte.status, 422);
  assert.equal((await cte.json()).tipo, 'validacao');
  // As rotas de DACTE seguem recusando o MDF-e.
  assert.equal((await fetch(url.replace('/mdfe/damdfe', '/cte/dacte'), { method: 'POST', body: REF })).status, 422);
});
