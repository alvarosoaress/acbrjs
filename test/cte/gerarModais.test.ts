import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarCTe } from '../../src/cte/gerar.ts';
import { gerarInfModal } from '../../src/cte/modais.ts';
import { validarCTe } from '../../src/cte/xsd.ts';
import type { CTe, Aereo, Aquav, Ferrov, Duto, Multimodal, InfModal, Ide } from '../../src/cte/model.ts';
import { comAssinatura, infModalDe, ref, referencia } from './apoio.ts';

const comModal = (modal: Ide['modal'], infModal: InfModal): CTe => {
  const c = referencia();
  c.ide.modal = modal;
  c.infCTeNorm!.infModal = infModal;
  return c;
};
const igual = (nome: string, c: CTe) => assert.equal(infModalDe(gerarCTe(c)), infModalDe(ref(`XMLModal${nome}_CTe_400`)));
const xsd = (c: CTe) => validarCTe(comAssinatura(gerarCTe(c)));

const aereo = (): Aereo => ({
  nMinu: '000000001', nOCA: '01', dPrevAereo: '2024-01-17',
  natCarga: { xDime: '1234X1234X1234', cInfManu: ['01', '02'] },
  tarifa: { CL: 'G', cTar: '123', vTar: 10 },
  peri: [
    { nONU: '1234', qTotEmb: '1', infTotAP: { qTotProd: 1, uniAP: '1' } },
    { nONU: '5678', qTotEmb: '2', infTotAP: { qTotProd: 2, uniAP: '1' } },
  ],
});
const aquav = (): Aquav => ({
  vPrest: 10, vAFRMM: 11, xNavio: 'Titanic', balsa: [{ xBalsa: 'ABC' }, { xBalsa: 'DEF' }], nViag: '1', direc: 'S', irin: 'S',
  detCont: [
    { nCont: '123', lacre: ['1', '2'], infDoc: { infNFe: [{ chave: '51240100048115940100559200000000011873082365', unidRat: 1 }] } },
    { nCont: '123', lacre: ['1', '2'], infDoc: { infNF: [{ serie: '1', nDoc: '123', unidRat: 1 }] } },
  ],
  tpNav: '0',
});
const ender = (n: string) => ({ xLgr: `Lgr.${n}`, nro: n.slice(-1), xCpl: `Cpl.${n}`, xBairro: `Bairro.${n}`, cMun: '3301207', xMun: 'Carmo', CEP: n.slice(-1).repeat(8), UF: 'RJ' as const });
const ferrov = (): Ferrov => ({
  tpTraf: '1',
  trafMut: {
    respFat: '1', ferrEmi: '1', vFrete: 10, chCTeFerroOrigem: '33240118760500000000570000000005051984519606',
    ferroEnv: [
      { CNPJ: '11111111111111', cInt: '1', IE: '12345678901234', xNome: 'Ferro1', enderFerro: ender('Ferro1') },
      { CNPJ: '22222222222222', cInt: '2', IE: '43210987654321', xNome: 'Ferro2', enderFerro: ender('Ferro2') },
    ],
  },
  fluxo: '1234567890',
});
const duto = (): Duto => ({ vTar: 10, dIni: '2024-01-15', dFim: '2024-01-20' });
const multi = (): Multimodal => ({ COTM: '1234', indNegociavel: '0', seg: { infSeg: { xSeg: 'Seguradora', CNPJ: '44444444444444' }, nApol: '12345678', nAver: '654321' } });

test('cada infModal igual ao do ACBr', () => {
  igual('Aereo', comModal('02', { aereo: aereo() }));
  igual('Aquaviario', comModal('03', { aquav: aquav() }));
  igual('Ferroviario', comModal('04', { ferrov: ferrov() }));
  igual('Dutoviario', comModal('05', { duto: duto() }));
  igual('Multimodal', comModal('06', { multimodal: multi() }));
});

test('cada modal passa no validarCTe', async () => {
  assert.deepEqual(await xsd(comModal('03', { aquav: aquav() })), []);
  assert.deepEqual(await xsd(comModal('04', { ferrov: ferrov() })), []);
  assert.deepEqual(await xsd(comModal('05', { duto: duto() })), []);
  assert.deepEqual(await xsd(comModal('06', { multimodal: multi() })), []);
  const erros = await xsd(comModal('02', { aereo: aereo() }));
  assert.equal(erros.length, 1);
  assert.match(erros[0]!, /nOCA/);
  assert.deepEqual(await xsd(comModal('02', { aereo: { ...aereo(), nOCA: '12345678901' } })), []);
});

test('aereo: natCarga vazio e dPrevAereo', () => {
  assert.throws(() => gerarCTe(comModal('02', { aereo: { ...aereo(), natCarga: {} } })), /natCarga/);
  assert.throws(() => gerarCTe(comModal('02', { aereo: { ...aereo(), dPrevAereo: undefined as never } })), /dPrevAereo/);
});

test('aquav: infDoc com infNF e infNFe', () => {
  const a = aquav();
  a.detCont![0]!.infDoc = { infNF: [], infNFe: [] } as never;
  assert.throws(() => gerarCTe(comModal('03', { aquav: a })), /infDoc/);
  assert.match(gerarCTe(comModal('03', { aquav: { ...aquav(), vAFRMM: 0 } })), /<vAFRMM>0\.00<\/vAFRMM>/);
});

test('ferrov: trafMut e tpTraf', async () => {
  assert.throws(() => gerarCTe(comModal('04', { ferrov: { tpTraf: '1', fluxo: '1' } })), /trafMut/);
  assert.throws(() => gerarCTe(comModal('04', { ferrov: { ...ferrov(), tpTraf: '0' } })), /trafMut/);
  const c = comModal('04', { ferrov: { tpTraf: '0', fluxo: '1' } });
  assert.match(gerarCTe(c), /<tpTraf>0<\/tpTraf><fluxo>/);
  assert.deepEqual(await xsd(c), []);
  const f = ferrov();
  f.trafMut!.vFrete = 0;
  assert.match(gerarCTe(comModal('04', { ferrov: f })), /<vFrete>0\.00<\/vFrete>/);
});

test('duto: vTar', () => {
  assert.doesNotMatch(gerarCTe(comModal('05', { duto: { dIni: '2024-01-15', dFim: '2024-01-20' } })), /vTar/);
  assert.match(gerarCTe(comModal('05', { duto: { ...duto(), vTar: 0.5 } })), /<vTar>0\.500000<\/vTar>/);
});

test('multimodal: seg sem CNPJ', async () => {
  const m = multi();
  delete m.seg!.infSeg.CNPJ;
  const c = comModal('06', { multimodal: m });
  assert.match(gerarCTe(c), /<infSeg><xSeg>Seguradora<\/xSeg><CNPJ\/><\/infSeg>/);
  assert.deepEqual(await xsd(c), []);
  assert.doesNotMatch(gerarCTe(comModal('06', { multimodal: { COTM: '1', indNegociavel: '1' } })), /<seg>/);
});

test('modal diferente de ide.modal e modal duplo', () => {
  assert.throws(() => gerarCTe(comModal('01', { duto: duto() })), /ide\.modal/);
  assert.doesNotThrow(() => gerarCTe(comModal('05', { duto: duto() })));
  assert.throws(() => gerarInfModal({ duto: duto(), aereo: aereo() } as never, '05'), /um só modal/);
});
