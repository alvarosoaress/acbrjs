import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { codigoDaUF, ufDoCodigo } from '../../src/comum/util.ts';
import { consultarCadastro, gerarConsCad } from '../../src/cte/cadastro.ts';
import { pfxDeTeste, titular } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const NFE = 'http://www.portalfiscal.inf.br/nfe';
const base = { uf: 'MG' as const, tpAmb: '2' as const };

afterEach(() => restaurarSefaz());

test('cadastro, pedido', () => {
  const ini = `<ConsCad xmlns="${NFE}" versao="2.00"><infCons><xServ>CONS-CAD</xServ><UF>MG</UF>`;
  assert.equal(gerarConsCad({ ...base, cnpj: '11222333000181' }), `${ini}<CNPJ>11222333000181</CNPJ></infCons></ConsCad>`);
  assert.equal(gerarConsCad({ ...base, ie: '0620001010099' }), `${ini}<IE>0620001010099</IE></infCons></ConsCad>`);
  assert.equal(gerarConsCad({ ...base, cpf: '11144477735' }), `${ini}<CPF>11144477735</CPF></infCons></ConsCad>`);
  assert.throws(() => gerarConsCad(base), ErroDFe);
  assert.throws(() => gerarConsCad({ ...base, cnpj: '11222333000181', ie: '1' }), ErroDFe);
});

test('cadastro, URL pelo Usar=', () => {
  for (let cod = 11; cod <= 53; cod++) {
    let uf;
    try { uf = ufDoCodigo(cod); } catch { continue; }
    for (const amb of ['1', '2'] as const) assert.match(urlServico('CTe', uf, amb, 'CTeConsultaCadastro', '3.00'), /^https:\/\//, `${uf} ${amb}`);
    assert.equal(codigoDaUF(uf), cod);
  }
  assert.equal(urlServico('CTe', 'SC', '2', 'CTeConsultaCadastro', '3.00'), urlServico('CTe', 'SVRS', '2', 'CTeConsultaCadastro', '3.00'));
});

const ret = (cStat: number, infCads = '') =>
  `<retConsCad xmlns="${NFE}" versao="2.00"><infCons><verAplic>1</verAplic><cStat>${cStat}</cStat><xMotivo>Consulta realizada</xMotivo>` +
  `<UF>MG</UF><dhCons>2026-12-01T10:00:00-03:00</dhCons><cUF>31</cUF>${infCads}</infCons></retConsCad>`;
const inf =
  '<infCad><IE>0620001010099</IE><CNPJ>11222333000181</CNPJ><UF>MG</UF><cSit>1</cSit><indCredNFe>1</indCredNFe><indCredCTe>1</indCredCTe>' +
  '<xNome>EMPRESA TESTE</xNome><ender><xLgr>RUA A</xLgr><nro>10</nro><cMun>3106200</cMun><xMun>BELO HORIZONTE</xMun><CEP>30000000</CEP></ender></infCad>';

test('cadastro, envio e retorno', async () => {
  const pedidos = simularSefaz(ret(111, inf));
  const r = await consultarCadastro({ ...base, cnpj: '11222333000181' }, CERT);
  assert.equal(r.sucesso, true);
  assert.equal(r.cStat, 111);
  assert.equal(r.infCad.length, 1);
  const c = r.infCad[0]!;
  assert.deepEqual([c.IE, c.CNPJ, c.UF, c.cSit, c.indCredCTe, c.xNome], ['0620001010099', '11222333000181', 'MG', '1', '1', 'EMPRESA TESTE']);
  assert.deepEqual([c.ender?.xLgr, c.ender?.cMun, c.ender?.CEP], ['RUA A', '3106200', '30000000']);
  assert.match(pedidos[0]!.soapAction, /CadConsultaCadastro4\/consultaCadastro"$/);
  assert.ok(pedidos[0]!.corpo.includes(`<nfeDadosMsg xmlns="${NFE}/wsdl/CadConsultaCadastro4">`));
  assert.ok(!pedidos[0]!.corpo.includes('<nfeDadosMsg><ConsCad'));
  assert.equal(pedidos[0]!.url, urlServico('CTe', 'MG', '2', 'CTeConsultaCadastro', '3.00'));
});

test('cadastro, MT leva um nfeDadosMsg extra', async () => {
  const pedidos = simularSefaz(ret(111, inf));
  await consultarCadastro({ uf: 'MT', tpAmb: '2', cnpj: '11222333000181' }, CERT);
  assert.ok(pedidos[0]!.corpo.includes('<nfeDadosMsg><ConsCad'));
  assert.ok(pedidos[0]!.corpo.includes('</ConsCad></nfeDadosMsg>'));
});

test('cadastro, 112 com dois e rejeição', async () => {
  simularSefaz(ret(112, inf + inf));
  assert.equal((await consultarCadastro({ ...base, cnpj: '11222333000181' }, CERT)).infCad.length, 2);
  restaurarSefaz();
  simularSefaz(ret(215));
  const r = await consultarCadastro({ ...base, cnpj: '11222333000181' }, CERT);
  assert.equal(r.sucesso, false);
  assert.equal(r.infCad.length, 0);
});

// Só com CTE_CADASTRO=1: consulta o cadastro na homologação. Uma execução.
test('real: consulta de cadastro', { skip: process.env.CTE_CADASTRO !== '1' }, async () => {
  const { readFileSync } = await import('node:fs');
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const r = await consultarCadastro({ uf: (process.env.CTE_UF ?? 'MG') as 'MG', tpAmb: '2', cnpj: titular(cert).cnpj }, cert);
  console.log(`cadastro: ${r.cStat} ${r.xMotivo}`);
  assert.ok(r.cStat > 0);
});
