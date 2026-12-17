import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPublicKey, verify } from 'node:crypto';
import { assinarTexto } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { chaveContingencia } from '../../src/comum/util.ts';
import { contingencia } from '../../src/comum/xml.ts';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { autorizar, gerarAssinado } from '../../src/cte/os/autorizar.ts';
import { consultar } from '../../src/cte/consultar.ts';
import { desenharDACTE, montarDados } from '../../src/cte/os/dacte.ts';
import { chaveDoXML, urlQRCode } from '../../src/cte/qrcode.ts';
import { validarCTeOS } from '../../src/cte/os/xsd.ts';
import { statusServico } from '../../src/cte/status.ts';
import { pfxDeTeste } from '../apoio.ts';
import { cteReal, referencia } from './apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));

test('chaveContingencia: 36 posições e DV com os pesos do ACBr', () => {
  const chave = chaveContingencia({ uf: '31', tpEmis: '5', cnpjCpf: '11.222.333/0001-81', valor: 1234.56, icms: true, st: false, dia: 7 });
  // DV calculado à parte com o algoritmo de GerarChaveContingencia (ACBrNFe.pas).
  assert.equal(chave, '315112223330001810000000012345612070');
});

test('assinarTexto: RSA-SHA1 verificável com o certificado', () => {
  const chave = '31261211222333000181670000000000011000000010';
  const sign = assinarTexto(chave, CERT);
  assert.ok(verify('sha1', Buffer.from(chave), createPublicKey(CERT.certPEM), Buffer.from(sign, 'base64')));
});

test('urlServico acha as seções SVC dos .ini', () => {
  assert.match(urlServico('CTeOS', 'SVC-RS', '2', 'CTeRecepcaoOS'), /^https:/);
  assert.match(urlServico('CTeOS', 'SVC-SP', '2', 'CTeRecepcaoOS'), /^https:/);
  assert.match(urlServico('NFe', 'SVC-AN', '2', 'NfeAutorizacao'), /^https:/);
  assert.match(urlServico('NFe', 'SVC-RS', '2', 'NfeAutorizacao'), /^https:/);
});

test('contingencia: dhCont e xJust só com tpEmis diferente de 1', () => {
  const dhCont = new Date('2026-12-10T13:00:00Z');
  const xJust = 'SEFAZ fora do ar desde as 10h';
  assert.equal(contingencia({ tpEmis: '1' }, 'MG'), '');
  assert.throws(() => contingencia({ tpEmis: '1', dhCont, xJust }, 'MG'), /não podem ser informados com tpEmis 1/);
  assert.throws(() => contingencia({ tpEmis: '8', dhCont, xJust }, 'MG', false), /não podem ser informados com tpEmis 8/);
  assert.equal(contingencia({ tpEmis: '8' }, 'MG', false), '');
  assert.throws(() => contingencia({ tpEmis: '2', xJust }, 'MG'), /obrigatório vazio: dhCont/);
  assert.throws(() => contingencia({ tpEmis: '2', dhCont }, 'MG'), /obrigatório vazio: xJust/);
  assert.throws(() => contingencia({ tpEmis: '2', dhCont, xJust: 'curta' }, 'MG'), /de 15 a 256/);
  assert.equal(contingencia({ tpEmis: '7', dhCont, xJust }, 'MG'), `<dhCont>2026-12-10T10:00:00-03:00</dhCont><xJust>${xJust}</xJust>`);
});

/* ------------------------------- CT-e OS ------------------------------- */

const DH_CONT = new Date('2026-12-10T13:00:00Z');
const XJUST = 'SEFAZ autorizadora fora do ar';

function cteEm(tpEmis: '2' | '7' | '8') {
  const cte = referencia();
  cte.infRespTec!.email = 'email@mail.com';
  cte.infCTeNorm!.rodoOS!.veic!.prop!.IE = '12345678901234';
  Object.assign(cte.ide, tpEmis === '2' ? { tpEmis, dhCont: DH_CONT, xJust: XJUST } : { tpEmis });
  return cte;
}

test('CT-e OS: tpEmis 2, 7 e 8 passam no XSD; dhCont e xJust no fim do ide, só no 2', async () => {
  for (const tpEmis of ['2', '7', '8'] as const) {
    const xml = gerarAssinado(cteEm(tpEmis), CERT);
    assert.equal(chaveDoXML(xml)[34], tpEmis);
    if (tpEmis === '2') assert.match(xml, /<\/UFFim><dhCont>2026-12-10T10:00:00-03:00<\/dhCont><xJust>SEFAZ autorizadora fora do ar<\/xJust>/);
    else assert.doesNotMatch(xml, /dhCont|xJust/);
    assert.deepEqual(await validarCTeOS(xml), [], `tpEmis ${tpEmis}`);
  }
});

test('CT-e OS: QR Code com sign só no offline', () => {
  const offline = gerarAssinado(cteEm('2'), CERT);
  const chave = chaveDoXML(offline);
  const sign = offline.match(/&sign=([^\]]+)\]\]>/)![1]!;
  assert.ok(verify('sha1', Buffer.from(chave), createPublicKey(CERT.certPEM), Buffer.from(sign, 'base64')));
  assert.doesNotMatch(gerarAssinado(cteEm('8'), CERT), /sign=/);
  assert.throws(() => urlQRCode(chave, '2'), /precisa do certificado/);
});

test('CT-e OS: autorizar vai ao SVC do tpEmis e aceita o XML assinado', async () => {
  const pedidos = simularSefaz('<retCTeOS><cStat>999</cStat><xMotivo>simulado</xMotivo></retCTeOS>');
  try {
    const svcSP = gerarAssinado(cteEm('8'), CERT);
    const r = await autorizar(svcSP, { cert: CERT });
    assert.equal(r.xmlAssinado, svcSP);
    assert.deepEqual(r.avisos, []);
    await autorizar(cteEm('7'), { cert: CERT });
    await autorizar(cteEm('2'), { cert: CERT });
    await consultar(chaveDoXML(svcSP), '2', CERT, true);
    assert.equal(pedidos[0]!.url, urlServico('CTeOS', 'SVC-SP', '2', 'CTeRecepcaoOS'));
    assert.equal(pedidos[1]!.url, urlServico('CTeOS', 'SVC-RS', '2', 'CTeRecepcaoOS'));
    assert.equal(pedidos[2]!.url, urlServico('CTeOS', 'SP', '2', 'CTeRecepcaoOS'));
    assert.equal(pedidos[3]!.url, urlServico('CTeOS', 'SVC-SP', '2', 'CTeConsultaProtocolo'));
    await assert.rejects(consultar(chaveDoXML(gerarAssinado(cteEm('2'), CERT)), '2', CERT, true), /não é de emissão em SVC/);
  } finally {
    restaurarSefaz();
  }
});

test('DACTE: offline sem protocolo traz a chave de contingência e o aviso', async () => {
  const xml = gerarAssinado(cteEm('2'), CERT);
  const d = montarDados(xml);
  const toma = referencia().toma!;
  const chave = d.protocolo.barrasContingencia!;
  assert.equal(d.protocolo.descricao, 'DADOS DO CT-E');
  assert.equal(chave.length, 36);
  assert.equal(chave.slice(0, 3), `${toma.enderToma.cMun.slice(0, 2)}2`);
  assert.equal(d.protocolo.exibeConsulta, false);
  assert.ok(d.observacao.linhas.includes('DACTE em Contingência - Impresso em decorrência de problemas técnicos.'));
  const pdf = await desenharDACTE(xml);
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../../saida/dacte-contingencia-offline.pdf', import.meta.url), pdf);
  // Autorizado depois: volta o protocolo.
  const proc = `<cteOSProc versao="4.00">${xml}<protCTe><infProt><nProt>131260000000001</nProt><dhRecbto>2026-12-10T11:00:00-03:00</dhRecbto><cStat>100</cStat></infProt></protCTe></cteOSProc>`;
  assert.equal(montarDados(proc).protocolo.barrasContingencia, null);
});

/* ------------------- reais: homologação, série 888 ------------------- */
// Só com CTEOS_CONTINGENCIA=1: cada teste cria um CT-e OS de verdade. Cadastro como em cteReal (apoio.ts).

const REAL = { skip: process.env.CTEOS_CONTINGENCIA !== '1' };
const certReal = () => lerCertificado(readFileSync(process.env.CTEOS_PFX!), process.env.CTEOS_PFX_SENHA!);
const SAIDA = new URL('../../saida/', import.meta.url);

function cteContingenciaReal(cert: ReturnType<typeof certReal>, tpEmis: '2' | '8', deslocamento: number) {
  const cte = cteReal(cert, deslocamento);
  if (tpEmis === '2') Object.assign(cte.ide, { dhCont: new Date(Date.now() - 60_000), xJust: 'Teste de contingencia em homologacao' });
  cte.ide.tpEmis = tpEmis;
  assert.equal(cte.ide.tpAmb, '2');
  assert.equal(cte.ide.serie, 888);
  return gerarAssinado(cte, cert);
}

test('real: CT-e OS offline impresso e transmitido depois à UF', REAL, async () => {
  const cert = certReal();
  const xml = cteContingenciaReal(cert, '2', 0);
  mkdirSync(SAIDA, { recursive: true });
  writeFileSync(new URL(`${chaveDoXML(xml)}-dacte-offline.pdf`, SAIDA), await desenharDACTE(xml));
  const r = await autorizar(xml, { cert, validarXSD: true });
  console.log(`offline ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  writeFileSync(new URL(`${r.chave}-procCTeOS.xml`, SAIDA), r.xmlProc!);
});

test('real: CT-e OS no SVC-SP (a SEFAZ recusa se a UF não ativou o SVC)', REAL, async () => {
  const cert = certReal();
  const status = await statusServico('MG', '2', cert, 'SVC-SP');
  console.log(`status SVC-SP: ${status.cStat} ${status.xMotivo}`);
  const r = await autorizar(cteContingenciaReal(cert, '8', 7), { cert, validarXSD: true });
  console.log(`SVC-SP ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.ok(r.cStat > 0);
  if (r.autorizado) writeFileSync(new URL(`${r.chave}-procCTeOS.xml`, SAIDA), r.xmlProc!);
});
