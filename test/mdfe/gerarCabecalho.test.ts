import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarCabecalho, gerarEmit, gerarIde } from '../../src/mdfe/cabecalho.ts';
import { gerarAutXML, gerarCorpo, gerarInfAdic, gerarProdPred, gerarSeg, gerarTot } from '../../src/mdfe/corpo.ts';
import { gerarInfDoc } from '../../src/mdfe/documentos.ts';
import { gerarChaveMDFe } from '../../src/mdfe/gerar.ts';
import { gerarCodigo } from '../../src/comum/util.ts';
import type { Ide, MDFe } from '../../src/mdfe/model.ts';
import { comAssinatura, REF, referencia, validar } from './apoio.ts';

const trecho = (xml: string, de: string, ate: string) => xml.slice(xml.indexOf(de), xml.indexOf(ate) + ate.length);
const ide = (p: Partial<Ide> = {}): Ide => ({ ...referencia().ide, ...p });
const ideXML = (p: Partial<Ide> = {}) => gerarIde(ide(p), 12345678, '9');
const doc = (p: Partial<MDFe['infDoc']> = {}, i: Partial<Ide> = {}) => gerarInfDoc({ ...referencia().infDoc, ...p }, { ...referencia().ide, ...i });
const munCom = (m: Partial<MDFe['infDoc']['infMunDescarga'][number]>) => ({ infMunDescarga: [{ cMunDescarga: '2927408', xMunDescarga: 'SALVADOR', ...m }] });
const CTE = '35261211222333000181570010000001011000001017';
const NFE = '35261211444777000161550010000000011876543211';

/** Troca em REF `<ide>…</emit>` e `<infDoc>…</infRespTec>` pelos gerados. */
function montar(m: MDFe): string {
  const cab = gerarCabecalho(m, m.ide.cMDF ?? 12345678, '9');
  return REF
    .replace(trecho(REF, '<ide>', '</emit>'), cab)
    .replace(trecho(REF, '<infDoc>', '</infRespTec>'), gerarCorpo(m));
}

test('cabeçalho e corpo iguais aos da referência', async () => {
  assert.equal(gerarCabecalho(referencia(), 12345678, '9'), trecho(REF, '<ide>', '</emit>'));
  assert.equal(gerarCorpo(referencia()), trecho(REF, '<infDoc>', '</infRespTec>'));
  assert.deepEqual(await validar(comAssinatura(montar(referencia())), 'mdfe/mdfe_v3.00.xsd'), []);
});

test('chave modelo 58', () => {
  assert.equal(gerarChaveMDFe(referencia(), 12345678), '35261211222333000181580010000000011123456789');
  const m = { ...referencia(), ide: ide({ cMDF: undefined }) };
  const cod = gerarCodigo(1);
  const chave = gerarChaveMDFe(m, cod);
  assert.equal(chave.slice(35, 43), String(cod).padStart(8, '0'));
  let soma = 0;
  [...chave.slice(0, 43)].reverse().forEach((c, i) => { soma += Number(c) * (2 + (i % 8)); });
  const resto = soma % 11;
  assert.equal(chave[43], String(resto < 2 ? 0 : 11 - resto));
});

test('ide: opcionais', () => {
  const sem = ideXML({ tpTransp: undefined, dhIniViagem: undefined, indCanalVerde: undefined, indCarregaPosterior: undefined });
  for (const t of ['tpTransp', 'dhIniViagem', 'indCanalVerde', 'indCarregaPosterior']) assert.ok(!sem.includes(`<${t}>`), t);
  assert.ok(ideXML({ tpTransp: '2' }).includes('<tpEmit>1</tpEmit><tpTransp>2</tpTransp><mod>58</mod>'));
  assert.ok(ideXML({ indCarregaPosterior: '1' }).includes(
    '</infPercurso><dhIniViagem>2026-12-10T12:00:00-03:00</dhIniViagem><indCanalVerde>1</indCanalVerde><indCarregaPosterior>1</indCarregaPosterior>'));
});

test('dhEmi depois de modal, no fuso da UF', () => {
  assert.ok(ideXML({ cUF: 51, dhEmi: new Date('2026-12-10T10:00:00-03:00') })
    .includes('<modal>1</modal><dhEmi>2026-12-10T09:00:00-04:00</dhEmi><tpEmis>'));
});

test('tpEmit decide a lista de documentos', () => {
  const m = { infCTe: [{ chCTe: CTE }], infNFe: [{ chNFe: NFE }] };
  const um = doc(munCom(m), { tpEmit: '1' });
  assert.ok(um.includes('<infCTe>') && !um.includes('<infNFe>'));
  for (const t of ['2', '3'] as const) {
    const x = doc(munCom(m), { tpEmit: t });
    assert.ok(x.includes('<infNFe>') && !x.includes('<infCTe>'), t);
  }
});

test('indCarregaPosterior 1 tira os documentos', async () => {
  const x = doc(munCom({ infCTe: [{ chCTe: CTE }] }), { indCarregaPosterior: '1' });
  assert.equal(x, '<infDoc><infMunDescarga><cMunDescarga>2927408</cMunDescarga><xMunDescarga>SALVADOR</xMunDescarga></infMunDescarga></infDoc>');
  const m = referencia();
  m.ide.indCarregaPosterior = '1';
  m.infDoc = munCom({});
  assert.deepEqual(await validar(comAssinatura(montar(m)), 'mdfe/mdfe_v3.00.xsd'), []);
});

test('infMDFeTransp só no aquaviário', () => {
  const t = munCom({ infMDFeTransp: [{ chMDFe: '35261211222333000181580010000000011123456789', indReentrega: '1' }] });
  assert.ok(doc(t, { modal: '3' }).includes('<infMDFeTransp><chMDFe>35261211222333000181580010000000011123456789</chMDFe><indReentrega>1</indReentrega>'));
  assert.ok(!doc(t, { modal: '1' }).includes('infMDFeTransp'));
});

test('infCTe na ordem do XSD', () => {
  const c = {
    chCTe: CTE, SegCodBarra: '1'.repeat(36), indReentrega: '1' as const,
    infUnidTransp: [{ tpUnidTransp: '1' as const, idUnidTransp: 'X' }], peri: [{ nONU: '1203', qTotProd: '1 L' }],
    infEntregaParcial: { qtdTotal: 10, qtdParcial: 4 }, indPrestacaoParcial: '1' as const, infNFePrestParcial: [NFE],
  };
  const x = doc(munCom({ infCTe: [c] }), { modal: '2' });
  const ordem = ['<chCTe>', '<SegCodBarra>', '<indReentrega>', '<infUnidTransp>', '<peri>', '<infEntregaParcial>', '<indPrestacaoParcial>', '<infNFePrestParcial>'];
  const pos = ordem.map((t) => x.indexOf(t));
  assert.deepEqual(pos, [...pos].sort((a, b) => a - b));
  assert.ok(!pos.includes(-1));
  assert.ok(x.includes('<qtdTotal>10.0000</qtdTotal><qtdParcial>4.0000</qtdParcial>'));
  assert.ok(!doc(munCom({ infCTe: [c] }), { modal: '1' }).includes('infEntregaParcial'));
  assert.throws(() => doc(munCom({ infCTe: [{ chCTe: CTE, indPrestacaoParcial: '1' }] })), /infNFePrestParcial/);
  assert.throws(() => doc(munCom({ infCTe: [{ chCTe: CTE, infNFePrestParcial: [NFE] }] })), /infNFePrestParcial/);
});

test('unidades: qtdRat com 3 casas', () => {
  const u = (qtdRat?: number) => doc(munCom({
    infCTe: [{ chCTe: CTE, infUnidTransp: [{ tpUnidTransp: '1', idUnidTransp: 'X', qtdRat, infUnidCarga: [{ tpUnidCarga: '1', idUnidCarga: 'Y', qtdRat }] }] }],
  }));
  assert.equal(u(1).match(/<qtdRat>1\.000<\/qtdRat>/g)?.length, 2);
  assert.ok(!u(undefined).includes('qtdRat'));
});

test('seg: infResp e infSeg', async () => {
  const infSeg = { xSeg: 'SEG', CNPJ: '11444777000161' };
  const um = gerarSeg([{ infResp: { respSeg: '1', CNPJ: '11222333000181' }, infSeg }], '1');
  assert.ok(um.includes('<infResp><respSeg>1</respSeg></infResp>'));
  assert.ok(gerarSeg([{ infResp: { respSeg: '2', CNPJ: '11222333000181' }, infSeg }], '1').includes('<respSeg>2</respSeg><CNPJ>11222333000181</CNPJ>'));
  assert.throws(() => gerarSeg([{ infResp: { respSeg: '1' } }], '1'), /infSeg/);
  assert.throws(() => gerarSeg([{ infResp: { respSeg: '1' } }], '3'), /infSeg/);
  const m = referencia();
  m.ide.tpEmit = '2';
  m.infDoc = munCom({ infNFe: [{ chNFe: NFE }] });
  m.seg = [{ infResp: { respSeg: '1' } }];
  assert.ok(!gerarSeg(m.seg, '2').includes('infSeg'));
  assert.deepEqual(await validar(comAssinatura(montar(m)), 'mdfe/mdfe_v3.00.xsd'), []);
});

test('prodPred: infLotacao', async () => {
  const p = referencia().prodPred!;
  assert.ok(!gerarProdPred({ ...p, infLotacao: undefined }).includes('infLotacao'));
  const cep = { infLocalCarrega: { CEP: '14800000' }, infLocalDescarrega: { CEP: '14800000' } };
  assert.ok(gerarProdPred({ ...p, infLotacao: cep }).includes('<infLocalCarrega><CEP>14800000</CEP></infLocalCarrega><infLocalDescarrega><CEP>14800000</CEP>'));
  const ll = { latitude: -12.9716, longitude: -38.5013 };
  assert.ok(gerarProdPred({ ...p, infLotacao: { infLocalCarrega: ll, infLocalDescarrega: ll } })
    .includes('<latitude>-12.971600</latitude><longitude>-38.501300</longitude>'));
  const zero = { latitude: 0, longitude: 0 };
  const z = gerarProdPred({ ...p, infLotacao: { infLocalCarrega: zero, infLocalDescarrega: zero } });
  assert.equal(z.match(/<latitude>0\.000000<\/latitude><longitude>0\.000000<\/longitude>/g)?.length, 2);
  const m = referencia();
  m.prodPred = { ...p, infLotacao: cep };
  assert.deepEqual(await validar(comAssinatura(montar(m)), 'mdfe/mdfe_v3.00.xsd'), []);
});

test('tot: casas e omissão', () => {
  const t = gerarTot({ qCTe: 0, vCarga: 0, cUnid: '01', qCarga: 2.8 });
  assert.equal(t, '<tot><vCarga>0.00</vCarga><cUnid>01</cUnid><qCarga>2.8000</qCarga></tot>');
  assert.ok(gerarTot({ qCTe: 12, vCarga: 1, cUnid: '01', qCarga: 1 }).startsWith('<tot><qCTe>12</qCTe>'));
});

test('infAdic e infRespTec', () => {
  assert.equal(gerarInfAdic({ infCpl: '' }), '');
  assert.equal(gerarInfAdic(undefined), '');
  assert.equal(gerarInfAdic({ infAdFisco: 'A', infCpl: 'B' }), '<infAdic><infAdFisco>A</infAdFisco><infCpl>B</infCpl></infAdic>');
  const m = referencia();
  m.infAdic = { infCpl: '' };
  m.infRespTec = undefined;
  const c = gerarCorpo(m);
  assert.ok(!c.includes('infAdic') && !c.includes('infRespTec'));
});

test('emit: CPF, IE só dígitos, sem CEP', async () => {
  const e = referencia().emit;
  const { CNPJ: _, ...semDoc } = e;
  const cpf = gerarEmit({ ...semDoc, CPF: '11144477735', IE: '123.456.789.012' });
  assert.ok(cpf.includes('<CPF>11144477735</CPF><IE>123456789012</IE>'));
  const { CEP: __, ...end } = e.enderEmit;
  const min = gerarEmit({ ...e, IE: undefined, enderEmit: end });
  assert.ok(!min.includes('<IE>') && !min.includes('<CEP>'));
  const m = referencia();
  m.emit = { ...e, IE: undefined, enderEmit: end };
  assert.deepEqual(await validar(comAssinatura(montar(m)), 'mdfe/mdfe_v3.00.xsd'), []);
  assert.throws(() => gerarEmit(semDoc), /CNPJ|CPF|obrigatório/);
});

test('limites lançam ErroDFe', () => {
  const erro = { name: 'ErroDFe', tipo: 'validacao' };
  const mun = { cMunCarrega: '3503208', xMunCarrega: 'X' };
  assert.throws(() => ideXML({ infMunCarrega: Array(51).fill(mun) }), erro);
  assert.throws(() => ideXML({ infMunCarrega: [] }), erro);
  assert.throws(() => ideXML({ infPercurso: Array(26).fill('MG') }), erro);
  assert.throws(() => gerarAutXML(Array(11).fill({ CNPJ: '11444777000161' })), erro);
  assert.throws(() => doc({ infMunDescarga: [] }), erro);
  assert.throws(() => doc({ infMunDescarga: Array(1001).fill(munCom({}).infMunDescarga[0]) }), erro);
});

test('respSeg 2 sem documento não lança; infEntregaParcial zerado some; unidades sem limite de 990', () => {
  const infSeg = { xSeg: 'SEG', CNPJ: '11444777000161' };
  const s = gerarSeg([{ infResp: { respSeg: '2' }, infSeg }], '1');
  assert.ok(s.includes('<infResp><respSeg>2</respSeg></infResp>'));
  const c = { chCTe: CTE, infEntregaParcial: { qtdTotal: 0, qtdParcial: 0 } };
  assert.ok(!doc(munCom({ infCTe: [c] }), { modal: '2' }).includes('infEntregaParcial'));
  const u = Array(1000).fill({ tpUnidTransp: '1', idUnidTransp: 'X' });
  assert.doesNotThrow(() => doc(munCom({ infCTe: [{ chCTe: CTE, infUnidTransp: u }] })));
});
