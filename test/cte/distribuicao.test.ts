import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { distribuicaoDFe, gerarDistribuicaoCTe, lerDistribuicaoCTe } from '../../src/cte/distribuicao.ts';
import { chaveDoXML } from '../../src/cte/qrcode.ts';
import { pfxDeTeste, titular } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { REF } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const NS = 'http://www.portalfiscal.inf.br/cte';
const CHAVE = chaveDoXML(REF);
const base = { tpAmb: '2' as const, ufAutor: 'MG' as const, cnpjCpf: '11222333000181' };

afterEach(() => restaurarSefaz());

test('pedido por ultNSU, NSU e chave', () => {
  const ini = `<distDFeInt xmlns="${NS}" versao="1.00"><tpAmb>2</tpAmb><cUFAutor>31</cUFAutor><CNPJ>11222333000181</CNPJ>`;
  assert.equal(gerarDistribuicaoCTe({ ...base, ultNSU: 7 }), `${ini}<distNSU><ultNSU>000000000000007</ultNSU></distNSU></distDFeInt>`);
  assert.equal(gerarDistribuicaoCTe({ ...base, nsu: '15' }), `${ini}<consNSU><NSU>000000000000015</NSU></consNSU></distDFeInt>`);
  assert.equal(gerarDistribuicaoCTe({ ...base, chave: CHAVE }), `${ini}<consChCTe><chCTe>${CHAVE}</chCTe></consChCTe></distDFeInt>`);
  const sem = gerarDistribuicaoCTe({ ...base, ufAutor: undefined });
  assert.ok(!sem.includes('cUFAutor') && sem.includes('<ultNSU>000000000000000</ultNSU>'));
  assert.ok(gerarDistribuicaoCTe({ ...base, cnpjCpf: '11144477735' }).includes('<CPF>11144477735</CPF>'));
  assert.ok(gerarDistribuicaoCTe({ ...base, cnpjCpf: '1234567' }).includes('<CPF>00001234567</CPF>'));
  assert.ok(gerarDistribuicaoCTe({ ...base, cnpjCpf: '123456789012' }).includes('<CNPJ>00123456789012</CNPJ>'));
  assert.throws(() => gerarDistribuicaoCTe({ ...base, ultNSU: 1, nsu: 2 }), ErroDFe);
  assert.throws(() => gerarDistribuicaoCTe({ ...base, ultNSU: 1, chave: CHAVE }), ErroDFe);
  assert.throws(() => gerarDistribuicaoCTe({ ...base, nsu: '1234567890123456' }), ErroDFe);
  assert.throws(() => gerarDistribuicaoCTe({ ...base, chave: CHAVE.slice(1) }), ErroDFe);
  assert.throws(() => gerarDistribuicaoCTe({ ...base, cnpjCpf: '' }), ErroDFe);
  assert.throws(() => gerarDistribuicaoCTe({ ...base, cnpjCpf: '123456789012345' }), ErroDFe);
});

const PROT = '135260000000001';
const zip = (xml: string) => gzipSync(Buffer.from(xml, 'utf8')).toString('base64');
const procCTe =
  `<cteProc xmlns="${NS}" versao="4.00">${REF}<protCTe versao="4.00"><infProt><tpAmb>2</tpAmb><chCTe>${CHAVE}</chCTe>` +
  `<dhRecbto>2026-12-01T10:00:05-03:00</dhRecbto><nProt>${PROT}</nProt><digVal>abc=</digVal><cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo></infProt></protCTe></cteProc>`;
const procOS = `<cteOSProc xmlns="${NS}" versao="4.00"><CTeOS><infCte Id="CTe${CHAVE}"><emit><CNPJ>11444777000161</CNPJ></emit></infCte></CTeOS></cteOSProc>`;
const procEv =
  `<procEventoCTe xmlns="${NS}" versao="4.00"><eventoCTe versao="4.00"><infEvento Id="ID110111${CHAVE}001"><chCTe>${CHAVE}</chCTe>` +
  '<tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento><detEvento versao="4.00"><evCancCTe><descEvento>Cancelamento</descEvento>' +
  `<nProt>${PROT}</nProt><xJust>Erro de digitacao</xJust></evCancCTe></detEvento></infEvento></eventoCTe>` +
  '<retEventoCTe versao="4.00"><infEvento><cStat>135</cStat><xMotivo>Evento registrado</xMotivo><nProt>135260000000002</nProt></infEvento></retEventoCTe></procEventoCTe>';
const ret = (docs: [string, string][], cStat = 138) =>
  `<retDistDFeInt xmlns="${NS}" versao="1.00"><tpAmb>2</tpAmb><verAplic>1</verAplic><cStat>${cStat}</cStat><xMotivo>Documento localizado</xMotivo>` +
  `<dhResp>2026-12-01T10:00:00-03:00</dhResp><ultNSU>000000000000002</ultNSU><maxNSU>000000000000005</maxNSU>` +
  `<loteDistDFeInt>${docs.map(([s, x], i) => `<docZip NSU="00000000000000${i}" schema="${s}">${zip(x)}</docZip>`).join('')}</loteDistDFeInt></retDistDFeInt>`;

test('retorno: documentos abertos', () => {
  const r = lerDistribuicaoCTe(ret([
    ['procCTe_v4.00.xsd', procCTe], ['procCTeOS_v4.00.xsd', procOS], ['procEventoCTe_v4.00.xsd', procEv], ['novo_v9.99.xsd', '<a/>'],
  ]));
  assert.equal(r.cStat, 138);
  assert.equal(r.ultNSU, '000000000000002');
  assert.equal(r.maxNSU, '000000000000005');
  assert.deepEqual(r.documentos.map((d) => d.tipo), ['procCTe', 'procCTeOS', 'procEventoCTe', 'outro']);
  const [cte, os, ev] = r.documentos;
  assert.equal(cte!.chave, CHAVE);
  assert.equal(os!.chave, CHAVE);
  assert.equal(ev!.chave, CHAVE);
  assert.ok(cte!.tipo === 'procCTe');
  assert.equal(cte!.resumo.CNPJ, REF.match(/<emit><CNPJ>(\d+)</)![1]);
  assert.equal(cte!.resumo.xNome, REF.match(/<emit>.*?<xNome>([^<]*)</)![1]);
  assert.equal(cte!.resumo.vTPrest, Number(REF.match(/<vTPrest>([^<]*)</)![1]));
  assert.equal(cte!.resumo.cStat, 100);
  assert.equal(cte!.resumo.nProt, PROT);
  assert.equal(cte!.resumo.digVal, 'abc=');
  assert.ok(ev!.tipo === 'procEventoCTe');
  assert.equal(ev!.resumo.tpEvento, '110111');
  assert.equal(ev!.resumo.nSeqEvento, '1');
  assert.equal(ev!.resumo.nProt, '135260000000002');
  assert.equal(r.documentos[0]!.nsu, '000000000000000');
});

test('envio', async () => {
  const pedidos = simularSefaz(ret([['procCTe_v4.00.xsd', procCTe]]));
  const r = await distribuicaoDFe({ ...base, ultNSU: 0 }, CERT);
  assert.equal(r.documentos.length, 1);
  assert.equal(pedidos[0]!.url, urlServico('CTe', 'AN', '2', 'CTeDistribuicaoDFe', '1.00'));
  assert.match(pedidos[0]!.url, /hom1\.cte\.fazenda\.gov\.br/);
  assert.match(pedidos[0]!.soapAction, /CTeDistribuicaoDFe\/cteDistDFeInteresse"$/);
  assert.ok(pedidos[0]!.corpo.includes(`<cteDistDFeInteresse xmlns="${NS}/wsdl/CTeDistribuicaoDFe"><cteDadosMsg><distDFeInt`));
});

// Só com CTE_DISTRIBUICAO=1: consulta o Ambiente Nacional (homologação). Uma execução; repetir antes de 1 h dá 656.
test('real: distribuição por ultNSU 0', { skip: process.env.CTE_DISTRIBUICAO !== '1' }, async () => {
  const { readFileSync } = await import('node:fs');
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const r = await distribuicaoDFe({ tpAmb: '2', ufAutor: (process.env.CTE_UF ?? 'MG') as 'MG', cnpjCpf: titular(cert).cnpj, ultNSU: 0 }, cert);
  console.log(`distribuicao: ${r.cStat} ${r.xMotivo} ultNSU=${r.ultNSU} maxNSU=${r.maxNSU} docs=${r.documentos.length}`);
  assert.ok([137, 138].includes(r.cStat), `${r.cStat} ${r.xMotivo}`);
});
