import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { distribuicaoDFe, gerarDistribuicaoMDFe, lerDistribuicaoMDFe } from '../../src/mdfe/distribuicao.ts';
import { chaveDoXML } from '../../src/mdfe/qrcode.ts';
import { pfxDeTeste, titular } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { comAssinatura, REF, validar } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const NS = 'http://www.portalfiscal.inf.br/mdfe';
const CHAVE = chaveDoXML(REF);
const base = { tpAmb: '2' as const, uf: 'MG' as const, cnpjCpf: '11222333000181' };

afterEach(() => restaurarSefaz());

test('pedido', async () => {
  const ini = `<distDFeInt xmlns="${NS}" versao="1.00"><tpAmb>2</tpAmb><CNPJ>11222333000181</CNPJ>`;
  const a = gerarDistribuicaoMDFe({ ...base, ultNSU: 7 });
  assert.equal(a, `${ini}<distNSU><ultNSU>000000000000007</ultNSU></distNSU></distDFeInt>`);
  assert.deepEqual(await validar(a, 'mdfe/distDFeInt_v1.00.xsd'), []);
  const b = gerarDistribuicaoMDFe({ ...base, nsu: '15' });
  assert.equal(b, `${ini}<consNSU><NSU>000000000000015</NSU></consNSU></distDFeInt>`);
  assert.deepEqual(await validar(b, 'mdfe/distDFeInt_v1.00.xsd'), []);
  assert.ok(gerarDistribuicaoMDFe(base).includes('<ultNSU>000000000000000</ultNSU>'));
  assert.ok(gerarDistribuicaoMDFe({ ...base, cnpjCpf: '1234567' }).includes('<CPF>00001234567</CPF>'));
  assert.ok(gerarDistribuicaoMDFe({ ...base, cnpjCpf: '123456789012' }).includes('<CNPJ>00123456789012</CNPJ>'));
  assert.ok(!gerarDistribuicaoMDFe(base).includes('cUFAutor'));
  assert.throws(() => gerarDistribuicaoMDFe({ ...base, ultNSU: 1, nsu: 2 }), ErroDFe);
  assert.throws(() => gerarDistribuicaoMDFe({ ...base, nsu: '1234567890123456' }), ErroDFe);
  assert.throws(() => gerarDistribuicaoMDFe({ ...base, cnpjCpf: '' }), ErroDFe);
  assert.throws(() => gerarDistribuicaoMDFe({ ...base, cnpjCpf: '123456789012345' }), ErroDFe);
});

const PROT = '131260000000001';
const zip = (xml: string) => gzipSync(Buffer.from(xml, 'utf8')).toString('base64');
const procMDFe =
  `<mdfeProc xmlns="${NS}" versao="3.00">${comAssinatura(REF)}<protMDFe versao="3.00"><infProt><tpAmb>2</tpAmb><chMDFe>${CHAVE}</chMDFe>` +
  `<dhRecbto>2026-12-01T10:00:05-03:00</dhRecbto><nProt>${PROT}</nProt><digVal>abc=</digVal><cStat>100</cStat><xMotivo>Autorizado o uso do MDF-e</xMotivo></infProt></protMDFe></mdfeProc>`;
const procEv =
  `<procEventoMDFe xmlns="${NS}" versao="3.00"><eventoMDFe versao="3.00"><infEvento Id="ID110111${CHAVE}01"><chMDFe>${CHAVE}</chMDFe>` +
  '<tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento><detEvento versaoEvento="3.00"><evCancMDFe><descEvento>Cancelamento</descEvento>' +
  `<nProt>${PROT}</nProt><xJust>Erro de digitacao</xJust></evCancMDFe></detEvento></infEvento></eventoMDFe>` +
  '<retEventoMDFe versao="3.00"><infEvento><cStat>135</cStat><xMotivo>Evento registrado</xMotivo><xEvento>Cancelamento registrado</xEvento><nProt>131260000000002</nProt></infEvento></retEventoMDFe></procEventoMDFe>';
const ret = (docs: [string, string][], cStat = 138) =>
  `<retDistDFeInt xmlns="${NS}" versao="1.00"><tpAmb>2</tpAmb><verAplic>1</verAplic><cStat>${cStat}</cStat><xMotivo>Documento localizado</xMotivo>` +
  `<dhResp>2026-12-01T10:00:00-03:00</dhResp><ultNSU>000000000000002</ultNSU><maxNSU>000000000000005</maxNSU>` +
  `<loteDistDFeInt>${docs.map(([s, x], i) => `<docZip NSU="00000000000000${i}" schema="${s}">${zip(x)}</docZip>`).join('')}</loteDistDFeInt></retDistDFeInt>`;

test('retorno: documentos abertos', () => {
  const r = lerDistribuicaoMDFe(ret([
    ['procMDFe_v3.00.xsd', procMDFe], ['procEventoMDFe_v3.00.xsd', procEv], ['resMDFe_v1.00.xsd', '<resMDFe/>'],
  ]));
  assert.equal(r.cStat, 138);
  assert.equal(r.ultNSU, '000000000000002');
  assert.equal(r.maxNSU, '000000000000005');
  assert.deepEqual(r.documentos.map((d) => d.tipo), ['procMDFe', 'procEventoMDFe', 'outro']);
  const [m, ev, outro] = r.documentos;
  assert.equal(m!.chave, CHAVE);
  assert.equal(ev!.chave, CHAVE);
  assert.ok(m!.tipo === 'procMDFe');
  assert.equal(m!.resumo.CNPJ, REF.match(/<emit><CNPJ>(\d+)</)![1]);
  assert.equal(m!.resumo.xNome, REF.match(/<emit>.*?<xNome>([^<]*)</)![1]);
  assert.equal(m!.resumo.UFIni, REF.match(/<UFIni>(\w+)</)![1]);
  assert.equal(m!.resumo.UFFim, REF.match(/<UFFim>(\w+)</)![1]);
  assert.equal(m!.resumo.nMDF, REF.match(/<nMDF>(\d+)</)![1]);
  assert.equal(m!.resumo.cStat, 100);
  assert.equal(m!.resumo.nProt, PROT);
  assert.equal(m!.resumo.digVal, 'abc=');
  assert.ok(ev!.tipo === 'procEventoMDFe');
  assert.equal(ev!.resumo.tpEvento, '110111');
  assert.equal(ev!.resumo.nSeqEvento, '1');
  assert.equal(ev!.resumo.xEvento, 'Cancelamento registrado');
  assert.equal(ev!.resumo.nProt, '131260000000002');
  assert.equal(outro!.xml, '<resMDFe/>');
  assert.equal(r.documentos[0]!.nsu, '000000000000000');
});

test('envio', async () => {
  const pedidos = simularSefaz(ret([['procMDFe_v3.00.xsd', procMDFe]]));
  const r = await distribuicaoDFe({ ...base, ultNSU: 0 }, CERT);
  assert.equal(r.documentos.length, 1);
  assert.equal(pedidos[0]!.url, urlServico('MDFe', 'MG', '2', 'MDFeDistDFeInt', '1.00'));
  assert.equal(urlServico('MDFe', 'SVRS', '2', 'MDFeDistDFeInt', '1.00'), pedidos[0]!.url);
  assert.match(pedidos[0]!.soapAction, /MDFeDistribuicaoDFe\/mdfeDistDFeInteresse"$/);
  const w = `${NS}/wsdl/MDFeDistribuicaoDFe`;
  assert.ok(pedidos[0]!.corpo.includes('<versaoDados>1.00</versaoDados>'));
  assert.ok(pedidos[0]!.corpo.includes(`<mdfeDadosMsg xmlns="${w}"><distDFeInt`));
});

// Só com MDFE_DISTRIBUICAO=1: uma consulta, homologação (tpAmb '2' fixo). Repetir antes de 1 h dá 656.
test('real: distribuição por ultNSU 0', { skip: process.env.MDFE_DISTRIBUICAO !== '1' || !process.env.MDFE_PFX }, async () => {
  const cert = lerCertificado(readFileSync(process.env.MDFE_PFX!), process.env.MDFE_PFX_SENHA!);
  const r = await distribuicaoDFe({ tpAmb: '2', uf: (process.env.MDFE_UF ?? 'MG') as 'MG', cnpjCpf: titular(cert).cnpj, ultNSU: 0 }, cert);
  console.log(`distribuicao: ${r.cStat} ${r.xMotivo} ultNSU=${r.ultNSU} maxNSU=${r.maxNSU} docs=${r.documentos.length}`);
  assert.ok([137, 138].includes(r.cStat), `${r.cStat} ${r.xMotivo}`);
});
