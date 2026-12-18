import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarMDFe } from '../../src/mdfe/gerar.ts';
import { gerarInfModal } from '../../src/mdfe/modais.ts';
import { validarMDFe } from '../../src/mdfe/xsd.ts';
import type { MDFe } from '../../src/mdfe/model.ts';
import type { Aereo, Aquav, Ferrov, InfModal } from '../../src/mdfe/modelModais.ts';
import { comAssinatura, ref, referencia } from './apoio.ts';

const erro = (re: RegExp) => ({ name: 'ErroDFe', message: re });

const aereo = (): Aereo => ({ nac: 'PP', matr: 'ABC123', nVoo: 'AB12345', cAerEmb: 'SBBH', cAerDes: 'SBGR', dVoo: '2026-12-18' });
const aquav = (): Aquav => ({
  irin: 'IRIN001', tpEmb: '01', cEmbar: 'EMB001', xEmbar: 'NAVIO TESTE', nViag: '1', cPrtEmb: 'BRSSZ', cPrtDest: 'BRRIO',
  prtTrans: 'PORTO DE TRANSBORDO', tpNav: '0',
  infTermCarreg: [{ cTermCarreg: 'T0000001', xTermCarreg: 'TERMINAL 1' }, { cTermCarreg: 'T0000002', xTermCarreg: 'TERMINAL 2' }],
  infTermDescarreg: [{ cTermDescarreg: 'T0000003', xTermDescarreg: 'TERMINAL 3' }],
  infEmbComb: [{ cEmbComb: 'COMB001', xBalsa: 'BALSA 1' }, { cEmbComb: 'COMB002', xBalsa: 'BALSA 2' }],
  infUnidCargaVazia: [{ idUnidCargaVazia: 'ABCU1234567', tpUnidCargaVazia: '1' }, { idUnidCargaVazia: 'ABCU7654321', tpUnidCargaVazia: '2' }],
  infUnidTranspVazia: [{ idUnidTranspVazia: 'XYZU1234567', tpUnidTranspVazia: '1' }],
  MMSI: '123456789',
});
const ferrov = (): Ferrov => ({
  trem: { xPref: 'XYZ123', dhTrem: new Date('2026-12-18T08:00:00-03:00'), xOri: 'ABC', xDest: 'XYZ', qVag: 2 },
  vag: [
    { pesoBC: 100.5, pesoR: 90.25, tpVag: 'TV1', serie: 'ABC', nVag: 1234, nSeq: 1, TU: 50.5 },
    { pesoBC: 80, pesoR: 70, serie: 'DEF', nVag: 5678, TU: 40 },
  ],
});

type Modal = 'aereo' | 'aquav' | 'ferrov';
const codigo = { aereo: '2', aquav: '3', ferrov: '4' } as const;
const objeto = { aereo, aquav, ferrov };

/** A referência rodoviária com `ide.modal` e `infModal` trocados; `f` mexe no que sobrar. */
function comModal(modal: Modal, infModal: InfModal, f?: (m: MDFe) => void): MDFe {
  const m = referencia();
  m.ide.modal = codigo[modal];
  m.infModal = infModal;
  if (modal === 'aereo') m.infDoc.infMunDescarga[0]!.infCTe![0]!.infEntregaParcial = { qtdTotal: 10, qtdParcial: 4 };
  if (modal === 'aquav') m.infDoc.infMunDescarga[0]!.infMDFeTransp = [{ chMDFe: '31261211444777000161588880000000021123456781', indReentrega: '1' }];
  f?.(m);
  return m;
}
const padrao = (modal: Modal, f?: (m: MDFe) => void) => comModal(modal, { [modal]: objeto[modal]() } as InfModal, f);

for (const [modal, nome] of [['aereo', 'aéreo'], ['aquav', 'aquaviário'], ['ferrov', 'ferroviário']] as const) {
  test(`MDF-e ${nome} igual à referência`, () => {
    assert.equal(gerarMDFe(padrao(modal)), ref(`MDFe-${modal}`).trim());
  });

  test(`${nome} passa no validarMDFe`, async () => {
    assert.deepEqual(await validarMDFe(comAssinatura(gerarMDFe(padrao(modal)))), []);
  });
}

test('o modal é validado no XSD do próprio modal', async () => {
  const m = padrao('aereo', (x) => { (x.infModal as { aereo: Aereo }).aereo.nVoo = '1234'; });
  const erros = await validarMDFe(comAssinatura(gerarMDFe(m)));
  assert.equal(erros.length, 1);
  assert.match(erros[0]!, /nVoo/);
});

test('aéreo: obrigatórios', () => {
  for (const campo of ['dVoo', 'matr'] as const) {
    const a: Partial<Aereo> = aereo();
    delete a[campo];
    assert.throws(() => gerarInfModal({ aereo: a as Aereo }), erro(new RegExp(campo)));
  }
});

test('aéreo: infEntregaParcial só no aéreo', () => {
  const rodo = comModal('aereo', referencia().infModal, (m) => { m.ide.modal = '1'; });
  assert.ok(!gerarMDFe(rodo).includes('infEntregaParcial'));
  assert.ok(gerarMDFe(padrao('aereo')).includes('<infEntregaParcial><qtdTotal>10.0000</qtdTotal><qtdParcial>4.0000</qtdParcial></infEntregaParcial>'));
  const zero = padrao('aereo', (m) => { m.infDoc.infMunDescarga[0]!.infCTe![0]!.infEntregaParcial = { qtdTotal: 0, qtdParcial: 0 }; });
  assert.ok(!gerarMDFe(zero).includes('infEntregaParcial'));
});

test('aquav: ordem e omissões', () => {
  const xml = gerarInfModal({ aquav: aquav() });
  const tags = [...xml.matchAll(/<(\w+)>/g)].map((x) => x[1]);
  assert.deepEqual(tags, [
    'aquav', 'irin', 'tpEmb', 'cEmbar', 'xEmbar', 'nViag', 'cPrtEmb', 'cPrtDest', 'prtTrans', 'tpNav',
    'infTermCarreg', 'cTermCarreg', 'xTermCarreg', 'infTermCarreg', 'cTermCarreg', 'xTermCarreg',
    'infTermDescarreg', 'cTermDescarreg', 'xTermDescarreg',
    'infEmbComb', 'cEmbComb', 'xBalsa', 'infEmbComb', 'cEmbComb', 'xBalsa',
    'infUnidCargaVazia', 'idUnidCargaVazia', 'tpUnidCargaVazia', 'infUnidCargaVazia', 'idUnidCargaVazia', 'tpUnidCargaVazia',
    'infUnidTranspVazia', 'idUnidTranspVazia', 'tpUnidTranspVazia', 'MMSI',
  ]);
  const a = aquav();
  for (const k of ['prtTrans', 'tpNav', 'MMSI', 'infTermCarreg', 'infTermDescarreg', 'infEmbComb', 'infUnidCargaVazia', 'infUnidTranspVazia'] as const) delete a[k];
  const min = gerarInfModal({ aquav: a });
  for (const t of ['prtTrans', 'tpNav', 'MMSI', 'infTerm', 'infEmbComb', 'infUnid']) assert.ok(!min.includes(`<${t}`), t);
  const nav = gerarInfModal({ aquav: { ...aquav(), tpNav: '1' } });
  assert.ok(nav.includes('<prtTrans>PORTO DE TRANSBORDO</prtTrans><tpNav>1</tpNav>'));
});

test('aquav: limites', () => {
  const lista = <T>(n: number, x: T) => Array.from({ length: n }, () => x);
  const termC = { cTermCarreg: 'T1', xTermCarreg: 'X' };
  const termD = { cTermDescarreg: 'T1', xTermDescarreg: 'X' };
  const comb = { cEmbComb: 'C1', xBalsa: 'B' };
  const casos: [string, Partial<Aquav>, Partial<Aquav>][] = [
    ['infTermCarreg', { infTermCarreg: lista(6, termC) }, { infTermCarreg: lista(5, termC) }],
    ['infTermDescarreg', { infTermDescarreg: lista(6, termD) }, { infTermDescarreg: lista(5, termD) }],
    ['infEmbComb', { infEmbComb: lista(31, comb) }, { infEmbComb: lista(30, comb) }],
  ];
  for (const [nome, acima, no] of casos) {
    assert.throws(() => gerarInfModal({ aquav: { ...aquav(), ...acima } }), erro(new RegExp(nome)));
    assert.ok(gerarInfModal({ aquav: { ...aquav(), ...no } }).includes(`<${nome}>`));
  }
});

test('aquav: infMDFeTransp só no aquaviário', () => {
  const grupo = [{ chMDFe: '31261211444777000161588880000000021123456781' }];
  const rodo = referencia();
  rodo.infDoc.infMunDescarga[0]!.infMDFeTransp = grupo;
  assert.ok(!gerarMDFe(rodo).includes('infMDFeTransp'));
  assert.ok(gerarMDFe(padrao('aquav')).includes('</infCTe><infMDFeTransp><chMDFe>'));
  const posterior = gerarMDFe(padrao('aquav', (m) => { m.ide.indCarregaPosterior = '1'; }));
  assert.ok(!posterior.includes('<infCTe>'));
  assert.ok(posterior.includes('<infMDFeTransp>'));
});

test('ferrov: trem, vag e fuso', () => {
  assert.throws(() => gerarInfModal({ ferrov: ferrov() }), erro(/dhTrem/));
  assert.ok(gerarInfModal({ ferrov: ferrov() }, 'SP').includes('<dhTrem>2026-12-18T08:00:00-03:00</dhTrem>'));
  assert.ok(gerarInfModal({ ferrov: ferrov() }, 'AM').includes('<dhTrem>2026-12-18T07:00:00-04:00</dhTrem>'));
  const f = ferrov();
  delete f.trem.dhTrem;
  assert.ok(!gerarInfModal({ ferrov: f }).includes('dhTrem'));
  f.vag[0] = { ...f.vag[0]!, pesoBC: 100.5, nSeq: 0 };
  delete f.vag[0].tpVag;
  const xml = gerarInfModal({ ferrov: f });
  assert.ok(xml.includes('<pesoBC>100.500</pesoBC>'));
  assert.ok(!xml.includes('nSeq') && !xml.includes('tpVag'));
});

test('ferrov: o fuso vem do ide.cUF no gerarMDFe', () => {
  assert.ok(gerarMDFe(padrao('ferrov', (m) => { m.ide.cUF = 13; })).includes('<dhTrem>2026-12-18T07:00:00-04:00</dhTrem>'));
});

test('ferrov: vag vazio', () => {
  assert.throws(() => gerarInfModal({ ferrov: { ...ferrov(), vag: [] } }, 'SP'), erro(/vag/));
});

test('modal x ide.modal e um só modal', () => {
  for (const modal of ['aereo', 'aquav', 'ferrov'] as const) {
    assert.throws(() => gerarMDFe(padrao(modal, (m) => { m.ide.modal = '1'; })), erro(/não bate/));
    assert.throws(() => gerarInfModal({ [modal]: objeto[modal](), rodo: {} } as unknown as InfModal), erro(/um só modal/));
    assert.doesNotThrow(() => gerarInfModal({ [modal]: objeto[modal]() } as InfModal, 'SP'));
  }
});
