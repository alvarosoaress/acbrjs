import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { consultarNaoEncerrados, gerarConsNaoEnc, lerNaoEncerrados } from '../../src/mdfe/naoEncerrados.ts';
import { pfxDeTeste, titular } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { validar } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const NS = 'http://www.portalfiscal.inf.br/mdfe';
const CH1 = '31261211222333000181580888000000001100000001';
const CH2 = '31261211222333000181580888000000002100000002';

afterEach(() => restaurarSefaz());

test('pedido', async () => {
  const cnpj = gerarConsNaoEnc({ uf: 'MG', tpAmb: '2', CNPJ: '11222333000181' });
  assert.equal(cnpj, `<consMDFeNaoEnc xmlns="${NS}" versao="3.00"><tpAmb>2</tpAmb><xServ>CONSULTAR NÃO ENCERRADOS</xServ><CNPJ>11222333000181</CNPJ></consMDFeNaoEnc>`);
  assert.deepEqual(await validar(cnpj, 'mdfe/consMDFeNaoEnc_v3.00.xsd'), []);
  const cpf = gerarConsNaoEnc({ uf: 'MG', tpAmb: '2', CPF: '111.444.777-35' });
  assert.ok(cpf.endsWith('<CPF>11144477735</CPF></consMDFeNaoEnc>'));
  assert.deepEqual(await validar(cpf, 'mdfe/consMDFeNaoEnc_v3.00.xsd'), []);
  assert.throws(() => gerarConsNaoEnc({ uf: 'MG', tpAmb: '2', CNPJ: '11222333000181', CPF: '11144477735' }), ErroDFe);
  assert.throws(() => gerarConsNaoEnc({ uf: 'MG', tpAmb: '2' }), ErroDFe);
  assert.throws(() => gerarConsNaoEnc({ uf: 'MG', tpAmb: '2', CNPJ: '123' }), ErroDFe);
  assert.throws(() => gerarConsNaoEnc({ uf: 'MG', tpAmb: '2', CPF: '11222333000181' }), ErroDFe);
});

const ret = (cStat: number, motivo: string, chaves: [string, string][] = []) =>
  `<retConsMDFeNaoEnc xmlns="${NS}" versao="3.00"><tpAmb>2</tpAmb><verAplic>1</verAplic><cStat>${cStat}</cStat><xMotivo>${motivo}</xMotivo><cUF>31</cUF>` +
  chaves.map(([c, p]) => `<infMDFe><chMDFe>${c}</chMDFe><nProt>${p}</nProt></infMDFe>`).join('') + '</retConsMDFeNaoEnc>';

test('retorno', () => {
  const a = lerNaoEncerrados(ret(111, 'Consulta com MDF-e', [[CH1, '131260000000001'], [CH2, '131260000000002']]));
  assert.equal(a.cStat, 111);
  assert.equal(a.mdfes.length, 2);
  assert.deepEqual(a.mdfes[0], { chave: CH1, nProt: '131260000000001' });
  assert.deepEqual(a.mdfes[1], { chave: CH2, nProt: '131260000000002' });
  const b = lerNaoEncerrados(ret(112, 'Sem MDF-e'));
  assert.deepEqual([b.cStat, b.mdfes], [112, []]);
  const c = lerNaoEncerrados(ret(215, 'Falha no schema'));
  assert.deepEqual([c.cStat, c.xMotivo, c.mdfes], [215, 'Falha no schema', []]);
});

test('envio', async () => {
  const pedidos = simularSefaz(ret(111, 'Consulta com MDF-e', [[CH1, '131260000000001']]));
  const r = await consultarNaoEncerrados({ uf: 'MG', tpAmb: '2', CNPJ: '11222333000181' }, CERT);
  assert.equal(r.mdfes.length, 1);
  assert.equal(pedidos[0]!.url, urlServico('MDFe', 'MG', '2', 'MDFeConsNaoEnc', '3.00'));
  assert.match(pedidos[0]!.url, /mdfe-homologacao\.svrs\.rs\.gov\.br/);
  assert.match(pedidos[0]!.soapAction, /MDFeConsNaoEnc\/mdfeConsNaoEnc"$/);
  const w = `${NS}/wsdl/MDFeConsNaoEnc`;
  assert.ok(pedidos[0]!.corpo.includes(`<soap12:Header><mdfeCabecMsg xmlns="${w}"><cUF>31</cUF><versaoDados>3.00</versaoDados>`));
  assert.ok(pedidos[0]!.corpo.includes(`<mdfeDadosMsg xmlns="${w}"><consMDFeNaoEnc`));
});

// Só consulta, sem efeito na SEFAZ. Homologação (tpAmb '2' fixo).
test('real: não encerrados', { skip: !process.env.MDFE_PFX }, async () => {
  const cert = lerCertificado(readFileSync(process.env.MDFE_PFX!), process.env.MDFE_PFX_SENHA!);
  const r = await consultarNaoEncerrados({ uf: (process.env.MDFE_UF ?? 'MG') as 'MG', tpAmb: '2', CNPJ: titular(cert).cnpj }, cert);
  console.log(`naoEncerrados: ${r.cStat} ${r.xMotivo} abertos=${r.mdfes.length}`);
  assert.ok([111, 112].includes(r.cStat), `${r.cStat} ${r.xMotivo}`);
});
