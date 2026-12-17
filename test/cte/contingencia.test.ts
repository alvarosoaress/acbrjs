import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPublicKey, verify } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { chaveContingencia } from '../../src/comum/util.ts';
import { autorizar, gerarAssinado } from '../../src/cte/autorizar.ts';
import { cancelar } from '../../src/cte/cancelar.ts';
import { consultar } from '../../src/cte/consultar.ts';
import { chaveContingenciaCTe } from '../../src/cte/contingencia.ts';
import { enviarEPEC, gerarEPEC } from '../../src/cte/epec.ts';
import { chaveDoXML, urlQRCode } from '../../src/cte/qrcode.ts';
import { statusServico } from '../../src/cte/status.ts';
import { gerarCTe } from '../../src/cte/gerar.ts';
import { validarCTe } from '../../src/cte/xsd.ts';
import { pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { cteReal, referencia, validar } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const DH_CONT = new Date('2026-12-10T13:00:00Z');
const XJUST = 'SEFAZ autorizadora fora do ar';

function cteEm(tpEmis: '2' | '4' | '7' | '8') {
  const cte = referencia();
  Object.assign(cte.ide, tpEmis === '2' ? { tpEmis, dhCont: DH_CONT, xJust: XJUST } : { tpEmis });
  return cte;
}

test('tpEmis 2, 4, 7 e 8 passam no XSD; dhCont e xJust só no 2', async () => {
  for (const tpEmis of ['2', '4', '7', '8'] as const) {
    const xml = gerarAssinado(cteEm(tpEmis), CERT);
    assert.equal(chaveDoXML(xml)[34], tpEmis);
    if (tpEmis === '2') assert.match(xml, /<\/toma4><dhCont>2026-12-10T10:00:00-03:00<\/dhCont><xJust>SEFAZ autorizadora fora do ar<\/xJust>/);
    else assert.doesNotMatch(xml, /dhCont|xJust/);
    assert.deepEqual(await validarCTe(xml), [], `tpEmis ${tpEmis}`);
  }
  for (const tpEmis of ['4', '8'] as const) {
    const cte = cteEm(tpEmis);
    Object.assign(cte.ide, { dhCont: DH_CONT, xJust: XJUST });
    assert.throws(() => gerarCTe(cte), /não podem ser informados com tpEmis/);
  }
});

test('QR Code com sign no 2 e no 4', () => {
  for (const tpEmis of ['2', '4'] as const) {
    const xml = gerarAssinado(cteEm(tpEmis), CERT);
    const chave = chaveDoXML(xml);
    const sign = xml.match(/&sign=([^\]]+)\]\]>/)![1]!;
    assert.ok(verify('sha1', Buffer.from(chave), createPublicKey(CERT.certPEM), Buffer.from(sign, 'base64')));
    assert.throws(() => urlQRCode(chave, '2'), /contingência \(tpEmis 2 ou 4\).*precisa do certificado/);
  }
  assert.doesNotMatch(gerarAssinado(cteEm('8'), CERT), /sign=/);
});

test('autorizar vai ao SVC do tpEmis; 2 e 4 vão à UF', async () => {
  const pedidos = simularSefaz('<retCTe><cStat>999</cStat><xMotivo>simulado</xMotivo></retCTe>');
  try {
    const svcSP = gerarAssinado(cteEm('8'), CERT);
    const r = await autorizar(svcSP, { cert: CERT });
    assert.equal(r.xmlAssinado, svcSP);
    await autorizar(cteEm('7'), { cert: CERT });
    await autorizar(cteEm('2'), { cert: CERT });
    await autorizar(cteEm('4'), { cert: CERT });
    await consultar(chaveDoXML(svcSP), '2', CERT, true);
    await cancelar({ chave: chaveDoXML(svcSP), nProt: '135260000000001', xJust: 'Cancelamento de teste no SVC', tpAmb: '2', svc: true }, CERT);
    const alvo = (x: string, s: string) => urlServico('CTe', x as 'SP', '2', s);
    assert.equal(pedidos[0]!.url, alvo('SVC-SP', 'CTeRecepcaoSinc'));
    assert.equal(pedidos[1]!.url, alvo('SVC-RS', 'CTeRecepcaoSinc'));
    assert.equal(pedidos[2]!.url, alvo('SP', 'CTeRecepcaoSinc'));
    assert.equal(pedidos[3]!.url, alvo('SP', 'CTeRecepcaoSinc'));
    assert.equal(pedidos[4]!.url, alvo('SVC-SP', 'CTeConsultaProtocolo'));
    assert.equal(pedidos[5]!.url, alvo('SVC-SP', 'RecepcaoEvento'));
    await assert.rejects(consultar(chaveDoXML(gerarAssinado(cteEm('2'), CERT)), '2', CERT, true), /não é de emissão em SVC/);
  } finally {
    restaurarSefaz();
  }
});

test('chaveContingenciaCTe: toma4, toma3, exterior e EPEC', () => {
  const xml = gerarAssinado(cteEm('2'), CERT);
  const esperada = chaveContingencia({ uf: '31', tpEmis: '2', cnpjCpf: '10242141000174', valor: 100, icms: false, st: false, dia: 12 });
  assert.equal(chaveContingenciaCTe(xml), esperada);
  assert.equal(esperada.length, 36);

  const dest = cteEm('2');
  dest.ide.toma = { toma: '3' };
  assert.equal(chaveContingenciaCTe(gerarAssinado(dest, CERT)), chaveContingencia({
    uf: '35', tpEmis: '2', cnpjCpf: '05481336000137', valor: 100, icms: false, st: false, dia: 12,
  }));

  const exterior = cteEm('2');
  exterior.ide.toma = { toma: '3' };
  exterior.dest!.ender = { ...exterior.dest!.ender, UF: 'EX', cPais: '0249', xPais: 'ESTADOS UNIDOS' };
  const chaveEx = chaveContingenciaCTe(gerarAssinado(exterior, CERT));
  assert.equal(chaveEx.slice(0, 3), '992');
  assert.equal(chaveEx.slice(3, 17), '00000000000000');

  assert.equal(chaveContingenciaCTe(gerarAssinado(cteEm('4'), CERT)).slice(2, 3), '2');
  assert.throws(() => chaveContingenciaCTe(gerarAssinado(referencia(), CERT)), ErroDFe);
  // cteProc também.
  assert.equal(chaveContingenciaCTe(`<cteProc>${xml}</cteProc>`), esperada);
});

test('EPEC: evento 110113 tirado do CT-e, no XSD', async () => {
  const xml = gerarAssinado(cteEm('4'), CERT);
  const chave = chaveDoXML(xml);
  const evento = gerarEPEC(xml, { xJust: XJUST, dhEvento: DH_CONT });
  assert.match(evento, new RegExp(`<infEvento Id="ID110113${chave}001"><cOrgao>35</cOrgao>`));
  assert.match(evento, /<vICMS>7\.00<\/vICMS><vICMSST>0\.00<\/vICMSST><vTPrest>100\.00<\/vTPrest><vCarga>5000\.00<\/vCarga><toma4><toma>4<\/toma><UF>MG<\/UF>/);
  assert.match(evento, /<modal>01<\/modal><UFIni>MG<\/UFIni><UFFim>BA<\/UFFim><tpCTe>0<\/tpCTe>/);
  assert.deepEqual(await validar(assinar(evento, 'infEvento', CERT), 'cte/eventoCTe_v4.00.xsd'), []);
  const ev = evento.match(/<evEPECCTe>.*<\/evEPECCTe>/)![0].replace('<evEPECCTe>', '<evEPECCTe xmlns="http://www.portalfiscal.inf.br/cte">');
  assert.deepEqual(await validar(ev, 'cte/evEPECCTe_v4.00.xsd'), []);
});

test('EPEC recusa', () => {
  assert.throws(() => gerarEPEC(gerarAssinado(cteEm('2'), CERT), { xJust: XJUST }), /só para CT-e com tpEmis 4/);
  assert.throws(() => gerarEPEC(gerarAssinado(cteEm('4'), CERT), { xJust: 'curta' }), /15 a 255/);
  const comp = cteEm('4');
  const xml = gerarAssinado(comp, CERT).replace('<tpCTe>0</tpCTe>', '<tpCTe>1</tpCTe>');
  assert.throws(() => gerarEPEC(xml, { xJust: XJUST }), ErroDFe);
});

test('enviarEPEC vai ao RecepcaoEventoAN da UF da chave', async () => {
  const xml = gerarAssinado(cteEm('4'), CERT);
  const chave = chaveDoXML(xml);
  const ret =
    '<retEventoCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><infEvento><tpAmb>2</tpAmb><verAplic>W-7.4.2</verAplic>' +
    `<cOrgao>35</cOrgao><cStat>135</cStat><xMotivo>Evento registrado e vinculado a CT-e</xMotivo><chCTe>${chave}</chCTe>` +
    '<tpEvento>110113</tpEvento><xEvento>EPEC</xEvento><nSeqEvento>1</nSeqEvento>' +
    '<dhRegEvento>2026-12-10T10:30:01-03:00</dhRegEvento><nProt>135260000000006</nProt></infEvento></retEventoCTe>';
  const pedidos = simularSefaz(ret);
  try {
    const r = await enviarEPEC(xml, CERT, { xJust: XJUST, dhEvento: DH_CONT });
    assert.equal(pedidos[0]!.url, urlServico('CTe', 'SP', '2', 'RecepcaoEventoAN'));
    assert.notEqual(pedidos[0]!.url, urlServico('CTe', 'SP', '2', 'RecepcaoEvento'));
    assert.match(pedidos[0]!.soapAction, /CTeRecepcaoEventoV4\/cteRecepcaoEvento"$/);
    assert.equal(r.sucesso, true);
    assert.deepEqual(await validar(r.xmlProc!, 'cte/procEventoCTe_v4.00.xsd'), []);
  } finally {
    restaurarSefaz();
  }
});

/* ------------------- reais: homologação, série 888, MG ------------------- */
// Só com CTE_CONTINGENCIA=1: cada teste cria um CT-e de verdade. Cadastro como em cteReal (apoio.ts).

const REAL = { skip: process.env.CTE_CONTINGENCIA !== '1' };
const certReal = () => lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
const SAIDA = new URL('../../saida/', import.meta.url);

function cteContingenciaReal(cert: ReturnType<typeof certReal>, tpEmis: '2' | '4' | '8', deslocamento: number) {
  const cte = cteReal(cert, deslocamento);
  if (tpEmis === '2') Object.assign(cte.ide, { dhCont: new Date(Date.now() - 60_000), xJust: 'Teste de contingencia em homologacao' });
  cte.ide.tpEmis = tpEmis;
  assert.equal(cte.ide.tpAmb, '2');
  assert.equal(cte.ide.serie, 888);
  return gerarAssinado(cte, cert);
}

test('real: CT-e offline transmitido depois à UF', REAL, async () => {
  const cert = certReal();
  const r = await autorizar(cteContingenciaReal(cert, '2', 0), { cert, validarXSD: true });
  console.log(`offline ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  mkdirSync(SAIDA, { recursive: true });
  writeFileSync(new URL(`${r.chave}-procCTe.xml`, SAIDA), r.xmlProc!);
});

test('real: CT-e no SVC-SP (a SEFAZ recusa se a UF não ativou o SVC)', REAL, async () => {
  const cert = certReal();
  const status = await statusServico('MG', '2', cert, 'SVC-SP');
  console.log(`status SVC-SP: ${status.cStat} ${status.xMotivo}`);
  const r = await autorizar(cteContingenciaReal(cert, '8', 7), { cert, validarXSD: true });
  console.log(`SVC-SP ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.ok(r.cStat > 0);
  if (r.autorizado) {
    mkdirSync(SAIDA, { recursive: true });
    writeFileSync(new URL(`${r.chave}-procCTe.xml`, SAIDA), r.xmlProc!);
  }
});

test('real: EPEC e o CT-e transmitido depois', REAL, async () => {
  const cert = certReal();
  const xml = cteContingenciaReal(cert, '4', 14);
  const e = await enviarEPEC(xml, cert, { xJust: 'Teste de EPEC em homologacao' });
  console.log(`EPEC ${chaveDoXML(xml)}: ${e.cStat} ${e.xMotivo} ${e.nProt ?? ''}`);
  if (!e.sucesso) console.log(e.xmlRetorno);
  assert.ok(e.cStat > 0);
  mkdirSync(SAIDA, { recursive: true });
  if (e.xmlProc) writeFileSync(new URL(`${chaveDoXML(xml)}-procEventoCTe-epec.xml`, SAIDA), e.xmlProc);
  if (e.sucesso) {
    const r = await autorizar(xml, { cert, validarXSD: true });
    console.log(`EPEC transmitido ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
    if (!r.autorizado) console.log(r.xmlRetorno);
    if (r.autorizado) writeFileSync(new URL(`${r.chave}-procCTe.xml`, SAIDA), r.xmlProc!);
  }
});
