import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { gerarInutilizacao, inutilizar, lerRetornoInut, type PedidoInutilizacao } from '../../src/nfe/inutilizar.ts';
import { ambiente, pfxDeTeste, titular, validar } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
const PEDIDO: PedidoInutilizacao = {
  uf: 'MG', tpAmb: '2', ano: 2026, cnpj: '11.222.333/0001-81', serie: 888, nNFIni: 5, nNFFin: 7,
  xJust: 'Numeração pulada por falha do sistema',
};
const retInut = (cStat: number, xMotivo: string, nProt = '') =>
  `<retInutNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><infInut><tpAmb>2</tpAmb><verAplic>MG</verAplic>` +
  `<cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo><cUF>31</cUF><ano>26</ano><CNPJ>11222333000181</CNPJ><mod>55</mod>` +
  `<serie>888</serie><nNFIni>5</nNFIni><nNFFin>7</nNFFin><dhRecbto>2026-11-12T10:00:00-03:00</dhRecbto>` +
  `${nProt && `<nProt>${nProt}</nProt>`}</infInut></retInutNFe>`;

test('Id tem 43 caracteres e bate com o calculado à mão', () => {
  const xml = gerarInutilizacao(PEDIDO);
  const id = xml.match(/Id="([^"]+)"/)![1]!;
  // ID + 31 (MG) + 26 + CNPJ + 55 + 888 + 000000005 + 000000007
  assert.equal(id, 'ID31261122233300018155888000000005000000007');
  assert.equal(id.length, 43);
  assert.match(xml, /<ano>26<\/ano><CNPJ>11222333000181<\/CNPJ><mod>55<\/mod><serie>888<\/serie><nNFIni>5<\/nNFIni><nNFFin>7<\/nNFFin><xJust>Numeracao pulada/);
});

test('pedido assinado passa no XSD; 102 monta o ProcInutNFe, que também passa', async () => {
  const xml = assinar(gerarInutilizacao(PEDIDO), 'infInut', CERT);
  assert.deepEqual(await validar(xml, 'nfe/inutNFe_v4.00.xsd'), []);
  const r = lerRetornoInut(retInut(102, 'Inutilizacao de numero homologado', '131260000000001'), xml);
  assert.deepEqual([r.sucesso, r.cStat, r.nProt], [true, 102, '131260000000001']);
  assert.deepEqual(await validar(r.xmlProc!, 'nfe/procInutNFe_v4.00.xsd'), []);
  const rej = lerRetornoInut(retInut(563, 'Rejeicao: Ja existe pedido de inutilizacao com a mesma faixa'), xml);
  assert.deepEqual([rej.sucesso, rej.cStat, rej.xmlProc], [false, 563, undefined]);
});

test('justificativa curta, faixa invertida e CNPJ curto lançam ErroDFe de validação', () => {
  for (const p of [{ xJust: 'curta' }, { nNFIni: 8 }, { cnpj: '123' }]) {
    assert.throws(() => gerarInutilizacao({ ...PEDIDO, ...p }), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
  }
});

test('inutilizar envia ao serviço de inutilização da UF', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefaz(retInut(102, 'Inutilizacao de numero homologado', '131260000000001'));
  const r = await inutilizar(PEDIDO, CERT);
  assert.equal(r.sucesso, true);
  assert.match(pedidos[0]!.url, /fazenda\.mg\.gov\.br/i);
  assert.match(pedidos[0]!.soapAction, /NFeInutilizacao4\/nfeInutilizacaoNF"$/);
});

// Definitivo: o número não pode mais ser usado. Variáveis: NFE_INUTILIZAR=1, NFE_NNF, CTE_PFX, CTE_PFX_SENHA.
test('inutiliza 1 número real da série 888 em homologação', { skip: process.env.NFE_INUTILIZAR !== '1' }, async () => {
  const n = Number(process.env.NFE_NNF);
  assert.ok(n > 0, 'informe NFE_NNF');
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const r = await inutilizar({ ...PEDIDO, tpAmb: ambiente('NFE'), ano: new Date().getFullYear(), cnpj: titular(cert).cnpj, nNFIni: n, nNFFin: n, xJust: 'Teste de inutilizacao do acbrjs' }, cert);
  console.log(`série 888, nNF ${n}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.sucesso) console.log(r.xmlRetorno);
  assert.equal(r.sucesso, true);
  assert.deepEqual(await validar(r.xmlProc!, 'nfe/procInutNFe_v4.00.xsd'), []);
});
