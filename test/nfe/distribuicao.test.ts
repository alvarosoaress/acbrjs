import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { distribuicaoDFe, gerarDistribuicao, lerDistribuicao } from '../../src/nfe/distribuicao.ts';
import { ambiente, pfxDeTeste, titular, validar } from '../apoio.ts';
import { CHAVE, restaurarSefaz, simularSefaz } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
const NS = 'xmlns="http://www.portalfiscal.inf.br/nfe"';
const base = { tpAmb: '2' as const, ufAutor: 'MG' as const, cnpj: '11.222.333/0001-81' };

after(restaurarSefaz);

test('pedido nas 3 formas passa no XSD, com NSU de 15 dígitos', async () => {
  const formas = [gerarDistribuicao(base), gerarDistribuicao({ ...base, nsu: 123 }), gerarDistribuicao({ ...base, chave: CHAVE })];
  for (const xml of formas) assert.deepEqual(await validar(xml, 'nfe/distDFeInt_v1.01.xsd'), [], xml);
  assert.match(formas[0]!, /<tpAmb>2<\/tpAmb><cUFAutor>31<\/cUFAutor><CNPJ>11222333000181<\/CNPJ><distNSU><ultNSU>000000000000000<\/ultNSU>/);
  assert.match(formas[1]!, /<consNSU><NSU>000000000000123<\/NSU><\/consNSU>/);
  assert.match(gerarDistribuicao({ ...base, ultNSU: '000000000000042' }), /<ultNSU>000000000000042<\/ultNSU>/);
  assert.throws(() => gerarDistribuicao({ ...base, ultNSU: 1, chave: CHAVE }), /só um/);
  assert.throws(() => gerarDistribuicao({ ...base, ultNSU: '1234567890123456' }), /NSU inválido/);
});

const PROT_NFE = '135260000000001';
const docs = {
  resNFe:
    `<resNFe ${NS} versao="1.01"><chNFe>${CHAVE}</chNFe><CNPJ>92390477000149</CNPJ><xNome>RAZAO SOCIAL</xNome><IE>449301071500</IE>` +
    '<dhEmi>2026-11-10T10:00:00-03:00</dhEmi><tpNF>1</tpNF><vNF>150.25</vNF><digVal>abc=</digVal>' +
    `<dhRecbto>2026-11-10T10:00:05-03:00</dhRecbto><nProt>${PROT_NFE}</nProt><cSitNFe>1</cSitNFe></resNFe>`,
  procNFe: `<nfeProc ${NS} versao="4.00"><NFe><infNFe versao="4.00" Id="NFe${CHAVE}"><ide/></infNFe></NFe><protNFe/></nfeProc>`,
  resEvento:
    `<resEvento ${NS} versao="1.01"><cOrgao>35</cOrgao><CNPJ>92390477000149</CNPJ><chNFe>${CHAVE}</chNFe>` +
    '<dhEvento>2026-11-11T09:00:00-03:00</dhEvento><tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento>' +
    '<xEvento>Cancelamento</xEvento><dhRecbto>2026-11-11T09:00:02-03:00</dhRecbto><nProt>135260000000002</nProt></resEvento>',
  procEventoNFe:
    `<procEventoNFe ${NS} versao="1.00"><evento versao="1.00"><infEvento Id="ID110111${CHAVE}01"><cOrgao>35</cOrgao>` +
    `<chNFe>${CHAVE}</chNFe><dhEvento>2026-11-11T09:00:00-03:00</dhEvento><tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento>` +
    `<detEvento versao="1.00"><descEvento>Cancelamento</descEvento><nProt>${PROT_NFE}</nProt><xJust>Erro de digitacao</xJust></detEvento>` +
    '</infEvento></evento><retEvento versao="1.00"><infEvento><cStat>135</cStat><xEvento>Cancelamento registrado</xEvento>' +
    '<nProt>135260000000003</nProt></infEvento></retEvento></procEventoNFe>',
  outro: '<algo/>',
};
const SCHEMAS = { resNFe: 'resNFe_v1.01.xsd', procNFe: 'procNFe_v4.00.xsd', resEvento: 'resEvento_v1.01.xsd', procEventoNFe: 'procEventoNFe_v1.00.xsd', outro: 'novo_v9.99.xsd' };
const zip = (xml: string) => gzipSync(Buffer.from(xml, 'utf8')).toString('base64');
const retorno = (cStat: number, lote: string) =>
  `<retDistDFeInt ${NS} versao="1.01"><tpAmb>2</tpAmb><verAplic>1.7.6</verAplic><cStat>${cStat}</cStat>` +
  `<xMotivo>${cStat === 138 ? 'Documento localizado' : 'Nenhum documento localizado'}</xMotivo><dhResp>2026-11-12T10:00:00-03:00</dhResp>` +
  `<ultNSU>000000000000005</ultNSU><maxNSU>000000000000009</maxNSU>${lote}</retDistDFeInt>`;
const lote = '<loteDistDFeInt>' +
  Object.entries(docs).map(([k, xml], i) => `<docZip NSU="00000000000000${i + 1}" schema="${SCHEMAS[k as keyof typeof docs]}">${zip(xml)}</docZip>`).join('') +
  '</loteDistDFeInt>';

test('retorno 138 abre cada docZip com tipo, chave e resumo', () => {
  const r = lerDistribuicao(retorno(138, lote));
  assert.deepEqual([r.cStat, r.ultNSU, r.maxNSU, r.documentos.length], [138, '000000000000005', '000000000000009', 5]);
  const [res, proc, resEv, procEv, outro] = r.documentos;
  assert.deepEqual(r.documentos.map((d) => [d.nsu, d.tipo, d.xml]), Object.entries(docs).map(([k, xml], i) => [`00000000000000${i + 1}`, k, xml]));
  assert.deepEqual(r.documentos.slice(0, 4).map((d) => d.chave), [CHAVE, CHAVE, CHAVE, CHAVE]);
  assert.equal(res!.tipo, 'resNFe');
  assert.deepEqual(res!.tipo === 'resNFe' && res!.resumo, {
    CNPJ: '92390477000149', CPF: undefined, xNome: 'RAZAO SOCIAL', IE: '449301071500', dhEmi: '2026-11-10T10:00:00-03:00',
    tpNF: '1', vNF: 150.25, digVal: 'abc=', dhRecbto: '2026-11-10T10:00:05-03:00', nProt: PROT_NFE, cSitNFe: '1',
  });
  assert.equal('resumo' in proc!, false);
  assert.deepEqual(resEv!.tipo === 'resEvento' && resEv!.resumo,
    { tpEvento: '110111', nSeqEvento: '1', dhEvento: '2026-11-11T09:00:00-03:00', xEvento: 'Cancelamento', nProt: '135260000000002' });
  // O nProt do procEventoNFe é o do evento, não o da nota que vem no detEvento.
  assert.deepEqual(procEv!.tipo === 'procEventoNFe' && procEv!.resumo,
    { tpEvento: '110111', nSeqEvento: '1', dhEvento: '2026-11-11T09:00:00-03:00', xEvento: 'Cancelamento registrado', nProt: '135260000000003' });
  assert.deepEqual([outro!.tipo, outro!.chave, 'resumo' in outro!], ['outro', undefined, false]);
});

test('retorno 137 devolve lista vazia', () => {
  const r = lerDistribuicao(retorno(137, ''));
  assert.deepEqual([r.cStat, r.xMotivo, r.documentos], [137, 'Nenhum documento localizado', []]);
});

test('distribuicaoDFe embrulha o corpo em nfeDistDFeInteresse e vai ao Ambiente Nacional', async () => {
  const pedidos = simularSefaz(retorno(137, ''));
  const r = await distribuicaoDFe(base, CERT);
  restaurarSefaz();
  const p = pedidos[0]!;
  assert.equal(p.url, 'https://hom1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx');
  assert.equal(p.soapAction, '"http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe/nfeDistDFeInteresse"');
  assert.match(p.corpo, /<soap12:Body><nfeDistDFeInteresse xmlns="http:\/\/www.portalfiscal.inf.br\/nfe\/wsdl\/NFeDistribuicaoDFe"><nfeDadosMsg><distDFeInt /);
  assert.match(p.corpo, /<\/distDFeInt><\/nfeDadosMsg><\/nfeDistDFeInteresse><\/soap12:Body>/);
  assert.equal(r.cStat, 137);
});

/**
 * Real em homologação: NFE_DISTRIBUICAO=1, CTE_PFX e CTE_PFX_SENHA. Uma chamada só, ultNSU zero.
 * Repetir em menos de 1 hora leva à rejeição 656 e bloqueia o CNPJ por um tempo.
 */
const e = process.env;
test('distribuição real em homologação', { skip: e.NFE_DISTRIBUICAO !== '1' }, async () => {
  const cert = lerCertificado(readFileSync(e.CTE_PFX!), e.CTE_PFX_SENHA!);
  const r = await distribuicaoDFe({ tpAmb: ambiente('NFE'), ufAutor: 'MG', cnpj: titular(cert).cnpj, ultNSU: 0 }, cert);
  console.log(`distribuição: ${r.cStat} ${r.xMotivo} ultNSU ${r.ultNSU} maxNSU ${r.maxNSU}`);
  for (const d of r.documentos) console.log(`  ${d.nsu} ${d.schema} ${d.chave ?? ''}`);
  assert.ok([137, 138].includes(r.cStat), r.xml);
});
