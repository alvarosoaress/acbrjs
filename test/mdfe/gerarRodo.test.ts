import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarMDFe } from '../../src/mdfe/gerar.ts';
import { gerarInfModal, gerarInfPag } from '../../src/mdfe/modais.ts';
import { validarMDFe } from '../../src/mdfe/xsd.ts';
import { codigoValido } from '../../src/comum/util.ts';
import type { InfANTT, InfPag, Rodo } from '../../src/mdfe/modelModais.ts';
import { comAssinatura, infModalDe, REF, referencia } from './apoio.ts';

const rodoRef = (): Rodo => (referencia().infModal as { rodo: Rodo }).rodo;
/** `infModal` gerado depois de `f` mexer no rodo da referência. */
const mod = (f: (r: Rodo) => void): string => { const r = rodoRef(); f(r); return gerarInfModal({ rodo: r }); };
const antt = (f: (a: InfANTT) => void): string => mod((r) => f(r.infANTT!));
const pag = (f: (p: InfPag) => void): string => antt((a) => f(a.infPag![0]!));
const erro = (re: RegExp) => ({ name: 'ErroDFe', message: re });

test('MDF-e rodoviário igual ao REF', () => {
  assert.equal(gerarMDFe(referencia()), REF);
});

test('raiz, Id e sorteio de cMDF', () => {
  const m = referencia();
  delete m.ide.cMDF;
  const [a, b] = [gerarMDFe(m), gerarMDFe(m)];
  for (const xml of [a, b]) {
    const chave = xml.match(/Id="MDFe(\d{44})"/)![1]!;
    assert.ok(xml.startsWith(`<MDFe xmlns="http://www.portalfiscal.inf.br/mdfe"><infMDFe Id="MDFe${chave}" versao="3.00">`));
    const cMDF = xml.match(/<cMDF>(\d{8})<\/cMDF>/)![1]!;
    assert.equal(chave.slice(35, 43), cMDF);
    assert.ok(codigoValido(Number(cMDF), 1));
    assert.equal(xml.match(/<cDV>(\d)<\/cDV>/)![1], chave.slice(-1));
  }
  // a chave nunca vem do objeto
  const forjado = { ...referencia(), chave: '1'.repeat(44), Id: 'x' };
  assert.ok(!gerarMDFe(forjado).includes('1'.repeat(44)));
});

test('rodoviário passa no validarMDFe', async () => {
  assert.deepEqual(await validarMDFe(comAssinatura(gerarMDFe(referencia()))), []);
  const m = referencia();
  (m.infModal as { rodo: Rodo }).rodo.infANTT!.RNTRC = '1234567';
  const erros = await validarMDFe(comAssinatura(gerarMDFe(m)));
  assert.equal(erros.length, 1);
  assert.match(erros[0]!, /RNTRC/);
});

test('infANTT só com gatilho', () => {
  const sem = mod((r) => { r.infANTT = {}; });
  assert.ok(!sem.includes('<infANTT'));
  assert.ok(!mod((r) => { r.infANTT = { valePed: { disp: [], categCombVeic: '06' } }; }).includes('<infANTT'));
  assert.throws(() => antt((a) => { a.valePed = { disp: [], categCombVeic: '06' }; }), erro(/valePed/));
  assert.ok(mod((r) => { r.infANTT = { RNTRC: '12345678' }; }).includes('<infANTT><RNTRC>12345678</RNTRC></infANTT>'));
});

test('valePed: CPFPg e ordem', () => {
  const x = antt((a) => {
    a.valePed = { disp: [{ CNPJForn: '11222333000181', CPFPg: '11144477735', nCompra: '7', vValePed: 10, tpValePed: '04' }], categCombVeic: '06' };
  });
  assert.ok(x.includes('<disp><CNPJForn>11222333000181</CNPJForn><CPFPg>11144477735</CPFPg><nCompra>7</nCompra><vValePed>10.00</vValePed><tpValePed>04</tpValePed></disp><categCombVeic>06</categCombVeic></valePed>'));
  const y = antt((a) => { a.valePed!.disp[0]!.CNPJPg = '11144477735'; });
  assert.ok(y.includes('<CPFPg>11144477735</CPFPg>'));
});

test('infBanc sempre e escolha', () => {
  const b = (infBanc: InfPag['infBanc']) => pag((p) => { p.infBanc = infBanc; });
  assert.ok(b({ PIX: 'chave@pix.com' }).includes('<infBanc><PIX>chave@pix.com</PIX></infBanc>'));
  assert.ok(b({ CNPJIPEF: '11444777000161' }).includes('<infBanc><CNPJIPEF>11444777000161</CNPJIPEF></infBanc>'));
  assert.ok(b({ codBanco: '001', codAgencia: '00001' }).includes('<infBanc><codBanco>001</codBanco><codAgencia>00001</codAgencia></infBanc>'));
  assert.throws(() => b({}), erro(/codBanco/));
  assert.throws(() => b({ codBanco: '001' }), erro(/codAgencia/));
  assert.ok(b({ PIX: 'a@b.com', CNPJIPEF: '11444777000161' }).includes('<infBanc><PIX>a@b.com</PIX></infBanc>'));
});

test('infContrato só com número e valor', () => {
  const c = (infContrato: { NroContrato: string; vContratoGlobal: number } | undefined) =>
    antt((a) => { a.infContratante![0]!.infContrato = infContrato; });
  assert.ok(!c({ NroContrato: '1', vContratoGlobal: 0 }).includes('infContrato'));
  assert.ok(!c({ NroContrato: '', vContratoGlobal: 5 }).includes('infContrato'));
  assert.ok(!c(undefined).includes('infContrato'));
  assert.ok(c({ NroContrato: '12', vContratoGlobal: 1000 }).includes('<infContrato><NroContrato>12</NroContrato><vContratoGlobal>1000.00</vContratoGlobal></infContrato>'));
});

test('infPrazo só a prazo', () => {
  assert.ok(!pag((p) => { p.indPag = '0'; }).includes('infPrazo'));
  const x = pag(() => {});
  assert.ok(x.includes('<nParcela>001</nParcela>') && x.includes('<nParcela>002</nParcela>'));
});

test('literais 1', () => {
  const x = pag((p) => { p.vAdiant = 300; p.indAntecipaAdiant = '1'; p.indAltoDesemp = '1'; });
  assert.ok(x.includes('<vAdiant>300.00</vAdiant><indAntecipaAdiant>1</indAntecipaAdiant><infPrazo>'));
  assert.ok(x.includes('</vContrato><indAltoDesemp>1</indAltoDesemp><indPag>1</indPag>'));
  assert.ok(!pag((p) => { p.vAdiant = 300; }).includes('indAntecipaAdiant'));
  assert.ok(!pag(() => {}).includes('indAltoDesemp'));
});

test('prop do veículo', () => {
  const t = (prop: NonNullable<Rodo['veicTracao']['prop']> | undefined) => mod((r) => { r.veicTracao.prop = prop; });
  const base = { CNPJ: '11222333000181', RNTRC: '12345678', xNome: 'DONO', UF: 'SP', tpProp: '1' } as const;
  assert.ok(!t(undefined).includes('<prop>'));
  assert.ok(!t({ ...base, CNPJ: undefined, RNTRC: '', xNome: '' }).includes('<prop>'));
  assert.throws(() => t({ ...base, RNTRC: '' }), erro(/RNTRC/));
  assert.throws(() => t({ ...base, CNPJ: undefined }), erro(/CPF/));
  assert.ok(t({ ...base, IE: 'ISENTO' }).includes('<IE>ISENTO</IE>'));
  assert.ok(t({ ...base, IE: '12.345.678-9' }).includes('<IE>123456789</IE>'));
  assert.ok(t({ ...base, CNPJ: undefined, CPF: '11144477735' }).includes('<prop><CPF>11144477735</CPF><RNTRC>'));
  assert.ok(t(base).includes('<IE/>'));
});

test('prop sem IE passa no XSD', async () => {
  const m = referencia();
  (m.infModal as { rodo: Rodo }).rodo.veicTracao.prop = { CNPJ: '11222333000181', RNTRC: '12345678', xNome: 'DONO', UF: 'SP', tpProp: '1' };
  assert.deepEqual(await validarMDFe(comAssinatura(gerarMDFe(m))), []);
});

test('reboques e condutores', () => {
  const rb = () => rodoRef().veicReboque![0]!;
  assert.ok(mod((r) => { r.veicReboque = [rb(), rb(), rb()]; }).includes('</veicReboque><veicReboque>'));
  assert.throws(() => mod((r) => { r.veicReboque = [rb(), rb(), rb(), rb()]; }), erro(/veicReboque/));
  assert.throws(() => mod((r) => { r.veicReboque = [{ ...rb(), capKG: undefined as unknown as number }]; }), erro(/capKG/));
  assert.ok(mod((r) => { r.veicReboque = [{ ...rb(), capKG: 0 }]; }).includes('<capKG>0</capKG>'));
  assert.ok(!mod((r) => { delete r.veicTracao.capKG; }).includes('<veicTracao><cInt>001</cInt><placa>ABC1234</placa><RENAVAM>123456789</RENAVAM><tara>5000</tara><capKG>'));
  const c = { xNome: 'JOAO', CPF: '11144477735' };
  assert.ok(mod((r) => { r.veicTracao.condutor = Array(10).fill(c); }));
  assert.throws(() => mod((r) => { r.veicTracao.condutor = Array(11).fill(c); }), erro(/condutor/));
});

test('codAgPorto e lacRodo depois dos veículos', () => {
  const x = mod((r) => { r.codAgPorto = 'P1'; r.lacRodo = ['A1', 'B2']; });
  assert.ok(x.endsWith('</veicReboque><codAgPorto>P1</codAgPorto><lacRodo><nLacre>A1</nLacre></lacRodo><lacRodo><nLacre>B2</nLacre></lacRodo></rodo></infModal>'));
});

test('gerarInfPag independe do rodo', () => {
  const x = gerarInfPag(rodoRef().infANTT!.infPag!);
  assert.ok(x.startsWith('<infPag>') && !x.includes('rodo'));
  assert.ok(infModalDe(REF).includes(x));
});

test('modal x ide.modal', () => {
  const m = referencia();
  m.ide.modal = '2';
  assert.throws(() => gerarMDFe(m), erro(/modal/));
  assert.throws(() => gerarInfModal({ rodo: rodoRef(), aereo: {} } as never), erro(/modal/));
  assert.throws(() => gerarInfModal({ aereo: {} }), erro(/parte 04/));
});

test('infCIOT só com CNPJ; condutor e Comp ao menos 1', async () => {
  const x = antt((a) => { a.infCIOT = [{ CNPJ: '11222333000181' }]; });
  assert.ok(x.includes('<infCIOT><CNPJ>11222333000181</CNPJ></infCIOT>'));
  assert.deepEqual(await validarMDFe(comAssinatura(gerarMDFe({ ...referencia(), infModal: { rodo: { ...rodoRef(), infANTT: { ...rodoRef().infANTT, infCIOT: [{ CNPJ: '11222333000181' }] } } } }))), []);
  assert.throws(() => antt((a) => { a.infCIOT = [{ CIOT: '123456789012' }]; }), erro(/CNPJ|CPF/));
  assert.throws(() => mod((r) => { r.veicTracao.condutor = []; }), erro(/condutor/));
  assert.throws(() => pag((p) => { p.Comp = []; }), erro(/Comp/));
});
