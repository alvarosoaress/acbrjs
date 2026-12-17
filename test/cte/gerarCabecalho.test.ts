import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarCabecalho, XNOME_HOMOLOGACAO } from '../../src/cte/cabecalho.ts';
import { gerarCTe } from '../../src/cte/gerar.ts';
import { chaveDoXML } from '../../src/cte/qrcode.ts';
import type { CTe, Imp } from '../../src/cte/model.ts';
import { comAssinatura, ref, REF, referencia, validar } from './apoio.ts';

const mod = (p: Partial<CTe>): CTe => ({ ...referencia(), ...p });
/** Normal sem infCTeNorm (a parte 04 o gera): só o cabeçalho. */
const cab = (c: CTe) => gerarCabecalho(c, 12194217, '0');
const trecho = (xml: string, de: string, ate: string) => xml.slice(xml.indexOf(de), xml.indexOf(ate) + ate.length);
const comp = (p: Partial<CTe> = {}): CTe => {
  const c = referencia();
  return { ...c, ide: { ...c.ide, tpCTe: '1' }, infCTeNorm: undefined, infCteComp: [{ chCTe: '35231118760500000000570010000000011946904021' }], ...p };
};

test('cabeçalho igual ao do ACBr', () => {
  assert.equal(cab(referencia()), trecho(REF, '<ide>', '</imp>'));
});

test('imp igual ao de cada XMLGrupoICMS*', () => {
  const info = 'Lei da Transparencia: O valor aproximado de tributos incidentes sobre o preco deste servico e de R$ 17,00 (17,00%) Fonte: IBPT';
  const casos: [string, Imp][] = [
    ['00', { ICMS: { tipo: 'ICMS00', CST: '00', vBC: 1000, pICMS: 10, vICMS: 100 }, vTotTrib: 17, infAdFisco: info }],
    ['20', { ICMS: { tipo: 'ICMS20', CST: '20', pRedBC: 5, vBC: 1000, pICMS: 10, vICMS: 95 } }],
    ['45', { ICMS: { tipo: 'ICMS45', CST: '40' } }],
    ['60', { ICMS: { tipo: 'ICMS60', CST: '60', vBCSTRet: 1000, vICMSSTRet: 100, pICMSSTRet: 10, vCred: 50 } }],
    ['90', { ICMS: { tipo: 'ICMS90', CST: '90', pRedBC: 10, vBC: 1000, pICMS: 10, vICMS: 100, vCred: 50 } }],
    ['OutraUF', { ICMS: { tipo: 'ICMSOutraUF', CST: '90', pRedBCOutraUF: 10, vBCOutraUF: 1000, pICMSOutraUF: 10, vICMSOutraUF: 100 } }],
    ['SN', { ICMS: { tipo: 'ICMSSN', CST: '90', indSN: '1' } }],
  ];
  for (const [nome, imp] of casos) {
    const esperado = ref(`XMLGrupoICMS${nome}_CTe_400`).match(/<imp>.*<\/imp>/)![0];
    assert.equal(trecho(cab(mod({ imp })), '<imp>', '</imp>'), esperado, nome);
  }
});

test('complementar: infCteComp, autXML e infRespTec iguais ao XMLCompleto_CTe_Comp_400', () => {
  const c = comp({
    infCteComp: ['35231118760500000000570010000000011946904021', '35231118760500000000570010000000011333049526', '35231118760500000000570010000000011390053898']
      .map((chCTe) => ({ chCTe })),
  });
  const xml = gerarCTe(c);
  const esperado = ref('XMLCompleto_CTe_Comp_400').match(/<infCteComp>.*<\/infCte>/)![0];
  assert.equal(xml.slice(xml.indexOf('<infCteComp>'), xml.indexOf('</infCte>') + 9), esperado);
});

test('complementar passa no XSD', async () => {
  const xml = gerarCTe(comp());
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cte_v4.00.xsd'), []);
  assert.match(xml, /<mod>57<\/mod>/);
  assert.match(xml, /^<CTe xmlns="http:\/\/www\.portalfiscal\.inf\.br\/cte"><infCte versao="4\.00" Id="CTe\d{44}">/);
  const chave = chaveDoXML(xml);
  assert.equal(chave.slice(20, 22), '57');
  assert.equal(chave.slice(35, 43), '12194217');
});

test('infCteComp de 1 a 10', () => {
  assert.throws(() => gerarCTe(comp({ infCteComp: [] })), /infCteComp/);
  assert.throws(() => gerarCTe(comp({ infCteComp: Array(11).fill({ chCTe: 'x' }) })), /infCteComp/);
});

test('toma 0 a 3 saem em toma3', async () => {
  const c = referencia();
  const xml = cab(mod({ ide: { ...c.ide, toma: { toma: '2' } } }));
  assert.match(xml, /<toma3><toma>2<\/toma><\/toma3>/);
  assert.doesNotMatch(xml, /toma4/);
  const g = gerarCTe(comp({ ide: { ...c.ide, tpCTe: '1', toma: { toma: '2' } } }));
  assert.deepEqual(await validar(comAssinatura(g), 'cte/cte_v4.00.xsd'), []);
});

test('tomador estrangeiro (Foco)', async () => {
  const c = referencia();
  const toma = {
    toma: '4' as const, xNome: 'EMPRESA ARGENTINA',
    enderToma: { xLgr: 'Calle 1', nro: '1', xBairro: 'Centro', cMun: '1111111', xMun: 'BUENOS AIRES', UF: 'EX' as const, cPais: '0032', xPais: 'ARGENTINA' },
  };
  const xml = gerarCTe(comp({ ide: { ...c.ide, tpCTe: '1', indIEToma: '9', toma } }));
  assert.match(xml, /<toma4><toma>4<\/toma><CNPJ>00000000000000<\/CNPJ>/);
  assert.match(xml, /<cMun>9999999<\/cMun><xMun>EXTERIOR<\/xMun><UF>EX<\/UF><cPais>0032<\/cPais>/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cte_v4.00.xsd'), []);
  const sem = { ...toma, enderToma: { ...toma.enderToma, cPais: undefined, xPais: undefined, UF: 'SP' as const } };
  assert.match(cab(mod({ ide: { ...c.ide, toma: sem } })), /<UF>SP<\/UF><cPais>1058<\/cPais>/);
});

test('homologação troca o xNome de rem, exped, receb e dest', () => {
  const c = referencia();
  const n = (s: string) => s.split(XNOME_HOMOLOGACAO).length - 1;
  const h = cab(c);
  assert.equal(n(h), 4);
  assert.match(h, /<toma4><toma>4<\/toma>.*<xNome>ACOUGUE E SUPERMERCADO SOUZA LTDA<\/xNome>/);
  const p = cab(mod({ ide: { ...c.ide, tpAmb: '1' } }));
  assert.equal(n(p), 0);
  for (const nome of ['Remetente', 'Expedidor', 'Recebedor', 'Destinatario']) assert.match(p, new RegExp(`<xNome>${nome}</xNome>`));
});

test('valor zero sai 0.00 (Foco)', async () => {
  const xml = gerarCTe(comp({ vPrest: { vTPrest: 0, vRec: 0, Comp: [{ xNome: 'X', vComp: 0 }] } }));
  assert.match(xml, /<vTPrest>0\.00<\/vTPrest><vRec>0\.00<\/vRec>/);
  assert.doesNotMatch(xml, /<Comp>/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cte_v4.00.xsd'), []);
});

test('IBS/CBS: gIBSCBS só com CST 000 e 200', () => {
  const g = { vBC: 100, gIBSUF: { pIBSUF: 0.1, vIBSUF: 0.1 }, gIBSMun: { pIBSMun: 0, vIBSMun: 0 }, vIBS: 0.1, gCBS: { pCBS: 0.9, vCBS: 0.9 } };
  const com = (CST: string, vTotDFe?: number) => cab(mod({
    imp: { ...referencia().imp, IBSCBS: { CST, cClassTrib: '000001', gIBSCBS: g }, vTotDFe },
  }));
  for (const cst of ['000', '200']) assert.match(com(cst, 100), /<gIBSCBS>/);
  assert.doesNotMatch(com('222', 100), /<gIBSCBS>/);
  assert.throws(() => com('000'), /vTotDFe/);
  assert.match(com('000', 100), /<vTotDFe>100\.00<\/vTotDFe>/);
});

test('ICMSUFFim zerado', () => {
  const c = referencia();
  const { ICMSUFFim: _, ...imp } = c.imp;
  const xml = cab(mod({ ide: { ...c.ide, UFIni: 'MG', UFFim: 'BA', indIEToma: '9' }, imp }));
  assert.match(xml, /<ICMSUFFim>(<[a-zA-Z]+>0\.00<\/[a-zA-Z]+>){7}<\/ICMSUFFim>/);
});

test('dhCont e xJust só no offline', () => {
  const c = referencia();
  const ide = { ...c.ide, dhCont: new Date('2024-01-12T17:00:00-03:00'), xJust: 'Falha na conexao com a SEFAZ' };
  const xml = cab(mod({ ide: { ...ide, tpEmis: '2' } }));
  assert.match(xml, /<\/toma4><dhCont>2024-01-12T17:00:00-03:00<\/dhCont><xJust>Falha na conexao com a SEFAZ<\/xJust><\/ide>/);
  assert.throws(() => cab(mod({ ide: { ...ide, tpEmis: '7' } })), /não podem ser informados/);
});

test('compl: fluxo, Entrega e ordem', async () => {
  const compl = {
    xCaracAd: 'A', fluxo: { xOrig: 'O', pass: ['A', 'B'], xDest: 'D', xRota: 'R' },
    Entrega: {
      data: { tpPer: '1' as const, dProg: '2024-02-01' }, hora: { tpHor: '4' as const, hIni: '08:00:00', hFim: '12:00:00' },
    },
    origCalc: 'SP', xObs: 'OBS',
  };
  const xml = cab(mod({ compl }));
  assert.equal(trecho(xml, '<compl>', '</compl>'),
    '<compl><xCaracAd>A</xCaracAd><fluxo><xOrig>O</xOrig><pass><xPass>A</xPass></pass><pass><xPass>B</xPass></pass><xDest>D</xDest><xRota>R</xRota></fluxo>' +
    '<Entrega><comData><tpPer>1</tpPer><dProg>2024-02-01</dProg></comData><noInter><tpHor>4</tpHor><hIni>08:00:00</hIni><hFim>12:00:00</hFim></noInter></Entrega>' +
    '<origCalc>SP</origCalc><xObs>OBS</xObs></compl>');
  const g = gerarCTe(comp({ compl }));
  assert.deepEqual(await validar(comAssinatura(g), 'cte/cte_v4.00.xsd'), []);
});

test('emit com CPF, sem IE e com IEST', async () => {
  const c = referencia();
  const { CNPJ: _, IE: __, ...resto } = c.emit;
  const xml = gerarCTe(comp({ emit: { ...resto, CPF: '52998224725' } }));
  assert.match(xml, /<emit><CPF>52998224725<\/CPF><xNome>/);
  assert.doesNotMatch(xml, /<emit>.*<IE>.*<\/emit>/);
  assert.match(cab(mod({ emit: { ...c.emit, IEST: '123456' } })), /<IE>687090000000<\/IE><IEST>123456<\/IEST><xNome>/);
  assert.deepEqual(await validar(comAssinatura(xml), 'cte/cte_v4.00.xsd'), []);
});

test('indGlobalizado sai antes de cMunEnv', () => {
  const c = referencia();
  assert.match(cab(mod({ ide: { ...c.ide, indGlobalizado: '1' } })), /<\/verProc><indGlobalizado>1<\/indGlobalizado><cMunEnv>/);
});

test('tpCTe 0 sem infCTeNorm', () => {
  assert.throws(() => gerarCTe({ ...referencia(), infCTeNorm: undefined }), /infCTeNorm/);
});
