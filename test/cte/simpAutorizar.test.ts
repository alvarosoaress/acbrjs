import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { lerTag } from '../../src/comum/xml.ts';
import { chaveDoXML } from '../../src/cte/qrcode.ts';
import { autorizarSimp, gerarAssinadoSimp, lerRetornoSimp, verificarSimp } from '../../src/cte/simp/autorizar.ts';
import { pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { cteSimpReal, referenciaSimp, validar } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
afterEach(() => restaurarSefaz());

const retorno = (xml: string, cStat: number, xMotivo: string) => {
  const chave = chaveDoXML(xml);
  const digVal = xml.match(/<DigestValue>([^<]+)</)![1];
  return (
    '<retCTeSimp xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><tpAmb>2</tpAmb><cUF>35</cUF><verAplic>SP-CTe</verAplic>' +
    '<cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo><protCTe versao="4.00"><infProt Id="CTe135260000000001">' +
    `<tpAmb>2</tpAmb><verAplic>SP-CTe</verAplic><chCTe>${chave}</chCTe><dhRecbto>2026-12-10T10:12:15-03:00</dhRecbto>` +
    `<nProt>135260000000001</nProt><digVal>${digVal}</digVal><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></infProt></protCTe></retCTeSimp>`
  );
};

test('envia ao CTeRecepcaoSimpV4 em gzip + base64', async () => {
  const xml = gerarAssinadoSimp(referenciaSimp(), CERT);
  const pedidos = simularSefaz(retorno(xml, 100, 'Autorizado o uso do CT-e'));
  const r = await autorizarSimp(xml, { cert: CERT, validarXSD: true });
  assert.equal(r.autorizado, true);
  assert.equal(pedidos.length, 1);
  assert.equal(pedidos[0]!.url, urlServico('CTe', 'SP', '2', 'CTeRecepcaoSimp'));
  assert.ok(pedidos[0]!.soapAction.endsWith('CTeRecepcaoSimpV4/cteRecepcaoSimp"'));
  const dados = pedidos[0]!.corpo.match(/<cteDadosMsg[^>]*>([^<]+)<\/cteDadosMsg>/)![1]!;
  assert.equal(gunzipSync(Buffer.from(dados, 'base64')).toString('utf8'), xml);
});

test('retorno 100 monta o cteSimpProc, que passa em procCTeSimp_v4.00.xsd', async () => {
  const xml = gerarAssinadoSimp(referenciaSimp(), CERT);
  const r = lerRetornoSimp(retorno(xml, 100, 'Autorizado o uso do CT-e'), xml);
  assert.deepEqual([r.autorizado, r.cStat, r.nProt, r.chave], [true, 100, '135260000000001', chaveDoXML(xml)]);
  assert.ok(r.xmlProc!.startsWith(`<cteSimpProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">${xml}<protCTe versao="4.00">`));
  assert.ok(r.xmlProc!.endsWith('</protCTe></cteSimpProc>'));
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procCTeSimp_v4.00.xsd'), []);
  assert.deepEqual(await validar(retorno(xml, 100, 'Autorizado o uso do CT-e'), 'cte/retCTeSimp_v4.00.xsd'), []);
});

test('rejeição 539 volta como resultado', async () => {
  const pedidos = simularSefaz(retorno(gerarAssinadoSimp(referenciaSimp(), CERT), 539, 'Rejeicao: Duplicidade de CT-e'));
  const r = await autorizarSimp(referenciaSimp(), { cert: CERT });
  assert.deepEqual([r.autorizado, r.cStat, r.xMotivo, r.xmlProc], [false, 539, 'Rejeicao: Duplicidade de CT-e', undefined]);
  assert.equal(pedidos.length, 1);
  const semProt = lerRetornoSimp('<retCTeSimp versao="4.00"><cStat>215</cStat><xMotivo>Rejeicao: Falha no schema XML</xMotivo></retCTeSimp>', r.xmlAssinado);
  assert.deepEqual([semProt.autorizado, semProt.cStat, semProt.nProt], [false, 215, undefined]);
});

test('tpEmis 8 vai ao SVC-SP', async () => {
  const pedidos = simularSefaz('<retCTeSimp><cStat>999</cStat><xMotivo>simulado</xMotivo></retCTeSimp>');
  const c = referenciaSimp();
  c.ide.tpEmis = '8';
  await autorizarSimp(c, { cert: CERT });
  assert.equal(pedidos[0]!.url, urlServico('CTe', 'SVC-SP', '2', 'CTeRecepcaoSimp'));
});

test('recusa <CTe , <CTeOS e chave de modelo 67', async () => {
  const x = gerarAssinadoSimp(referenciaSimp(), CERT);
  const pedidos = simularSefaz('<retCTeSimp/>');
  const chave = chaveDoXML(x);
  const ruins = [
    x.replace('<CTeSimp ', '<CTe ').replace('</CTeSimp>', '</CTe>'),
    x.replace('<CTeSimp ', '<CTeOS ').replace('</CTeSimp>', '</CTeOS>'),
    x.replace(`Id="CTe${chave}"`, `Id="CTe${chave.slice(0, 20)}67${chave.slice(22)}"`),
  ];
  for (const ruim of ruins) {
    await assert.rejects(autorizarSimp(ruim, { cert: CERT }), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
  }
  assert.equal(pedidos.length, 0);
});

test('XML assinado reenviado: mesma chave e mesmo cCT', async () => {
  const x = gerarAssinadoSimp(referenciaSimp(), CERT);
  const pedidos = simularSefaz('<retCTeSimp versao="4.00"><cStat>999</cStat><xMotivo>Erro nao catalogado</xMotivo></retCTeSimp>');
  const a = await autorizarSimp(x, { cert: CERT });
  const b = await autorizarSimp(x, { cert: CERT });
  for (const r of [a, b]) {
    assert.equal(r.chave, chaveDoXML(x));
    assert.equal(r.xmlAssinado, x);
    assert.equal(lerTag(r.xmlAssinado, 'cCT'), lerTag(x, 'cCT'));
  }
  assert.equal(pedidos[0]!.corpo, pedidos[1]!.corpo);
});

test('verificarSimp aponta CNPJ, município e chave', () => {
  assert.deepEqual(verificarSimp(referenciaSimp()), []);
  const c = referenciaSimp();
  c.emit.CNPJ = '11222333000182';
  c.toma.CNPJ = '11444777000162';
  c.det[0]!.cMunFim = '1234567';
  c.det[0]!.docs = { infNFe: [{ chNFe: '123' }] };
  c.ide.cMunEnv = '7654321';
  const avisos = verificarSimp(c);
  for (const a of [
    'emit/CNPJ inválido: 11222333000182', 'toma/CNPJ inválido: 11444777000162', 'det[0]/cMunFim inválido: 1234567',
    'det[0]/infNFe[0]/chNFe inválida: 123', 'ide/cMunEnv inválido: 7654321',
  ]) assert.ok(avisos.includes(a), a);
});

/**
 * Emissão real do Simplificado em homologação. Só roda com CTE_SIMP_EMITIR=1; uma execução, nunca em loop.
 * Variáveis: CTE_PFX, CTE_PFX_SENHA, CTE_UF, CTE_IE, CTE_CMUN, CTE_XMUN; opcional CTE_SIMP_NFE.
 */
test('real: emite CT-e Simplificado em homologação', { skip: process.env.CTE_SIMP_EMITIR !== '1' }, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const cte = cteSimpReal(cert);
  assert.equal(cte.ide.tpAmb, '2');
  assert.equal(cte.ide.serie, 888);
  const r = await autorizarSimp(cte, { cert, validarXSD: true });
  console.log(`nCT ${cte.ide.nCT} chave ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procCTeSimp_v4.00.xsd'), []);
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../../saida/${r.chave}-cteSimpProc.xml`, import.meta.url), r.xmlProc!);
});

test('cMun numérico (JSON): autoriza sem lançar depois do envio, e os avisos saem antes dele', async (t) => {
  const cte = referenciaSimp();
  (cte.emit.enderEmit as { cMun: unknown }).cMun = Number(cte.emit.enderEmit.cMun);
  const pedidos = simularSefaz('<retCTeSimp versao="4.00"><cStat>215</cStat><xMotivo>x</xMotivo></retCTeSimp>');
  t.after(() => restaurarSefaz());
  // Mexer no objeto depois da hora de calcular os avisos não os altera.
  const r = await autorizarSimp(cte, { cert: CERT, antesDeEnviar: () => { cte.emit.CNPJ = '11222333000182'; } });
  assert.equal(r.cStat, 215);
  assert.equal(pedidos.length, 1);
  assert.ok(!r.avisos.some((a) => /enderEmit|11222333000182/.test(a)), r.avisos.join('; '));
});
