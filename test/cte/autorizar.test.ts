import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { autorizar, gerarAssinado, lerRetorno } from '../../src/cte/autorizar.ts';
import { verificar } from '../../src/cte/avisos.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { chaveDoXML } from '../../src/cte/qrcode.ts';
import { statusServico } from '../../src/cte/status.ts';
import { validarCTe } from '../../src/cte/xsd.ts';
import { lerTag } from '../../src/comum/xml.ts';
import { pfxDeTeste, validar } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { cteReal, referencia } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
afterEach(() => restaurarSefaz());

const retorno = (xml: string, cStat: number, xMotivo: string) => {
  const chave = chaveDoXML(xml);
  const digVal = xml.match(/<DigestValue>([^<]+)</)![1];
  return (
    '<retCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><tpAmb>2</tpAmb><cUF>35</cUF><verAplic>SP-CTe</verAplic>' +
    '<cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo><protCTe versao="4.00"><infProt Id="CTe135240000000001">' +
    `<tpAmb>2</tpAmb><verAplic>SP-CTe</verAplic><chCTe>${chave}</chCTe><dhRecbto>2024-01-26T10:12:15-03:00</dhRecbto>` +
    `<nProt>135240000000001</nProt><digVal>${digVal}</digVal><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></infProt></protCTe></retCTe>`
  );
};

test('gerarAssinado: Signature e infCTeSupl no lugar, válido no XSD', async () => {
  const xml = gerarAssinado(referencia(), CERT);
  const chave = chaveDoXML(xml);
  assert.match(xml, new RegExp(`<infCTeSupl><qrCodCTe><!\\[CDATA\\[[^\\]]*chCTe=${chave}&tpAmb=2\\]\\]></qrCodCTe></infCTeSupl><Signature`));
  assert.deepEqual(await validarCTe(xml), []);
});

test('retorno autorizado monta o cteProc, que passa no XSD', async () => {
  const xml = gerarAssinado(referencia(), CERT);
  const r = lerRetorno(retorno(xml, 100, 'Autorizado o uso do CT-e'), xml);
  assert.equal(r.autorizado, true);
  assert.equal(r.cStat, 100);
  assert.equal(r.nProt, '135240000000001');
  assert.equal(r.chave, chaveDoXML(xml));
  assert.ok(r.xmlProc!.startsWith(`<cteProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">${xml}<protCTe versao="4.00">`));
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procCTe_v4.00.xsd'), []);
});

test('rejeição no protocolo volta como resultado, sem cteProc', () => {
  const xml = gerarAssinado(referencia(), CERT);
  const r = lerRetorno(retorno(xml, 539, 'Rejeicao: Duplicidade de CT-e'), xml);
  assert.deepEqual([r.autorizado, r.cStat, r.xMotivo, r.xmlProc], [false, 539, 'Rejeicao: Duplicidade de CT-e', undefined]);
});

test('rejeição sem protocolo usa o cStat do retCTe', () => {
  const xml = gerarAssinado(referencia(), CERT);
  const ret = '<retCTe versao="4.00"><tpAmb>2</tpAmb><cUF>35</cUF><verAplic>SP</verAplic><cStat>215</cStat><xMotivo>Rejeicao: Falha no schema XML</xMotivo></retCTe>';
  const r = lerRetorno(ret, xml);
  assert.deepEqual([r.autorizado, r.cStat, r.xMotivo, r.nProt], [false, 215, 'Rejeicao: Falha no schema XML', undefined]);
});

test('envia ao CTeRecepcaoSincV4 da UF em gzip + base64', async () => {
  const xml = gerarAssinado(referencia(), CERT);
  const pedidos = simularSefaz(retorno(xml, 100, 'Autorizado o uso do CT-e'));
  const r = await autorizar(xml, { cert: CERT });
  assert.equal(r.autorizado, true);
  assert.equal(pedidos.length, 1);
  assert.equal(pedidos[0]!.url, 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx');
  assert.equal(pedidos[0]!.url, urlServico('CTe', 'SP', '2', 'CTeRecepcaoSinc'));
  assert.ok(pedidos[0]!.soapAction.endsWith('CTeRecepcaoSincV4/cteRecepcao"'));
  const dados = pedidos[0]!.corpo.match(/<cteDadosMsg[^>]*>([^<]+)<\/cteDadosMsg>/)![1]!;
  assert.equal(gunzipSync(Buffer.from(dados, 'base64')).toString('utf8'), xml);
});

test('XML assinado reenviado: mesma chave, mesmo cCT, nada regerado', async () => {
  const x = gerarAssinado(referencia(), CERT);
  const pedidos = simularSefaz('<retCTe versao="4.00"><cStat>999</cStat><xMotivo>Erro nao catalogado</xMotivo></retCTe>');
  const a = await autorizar(x, { cert: CERT });
  const b = await autorizar(x, { cert: CERT });
  for (const r of [a, b]) {
    assert.equal(r.chave, chaveDoXML(x));
    assert.equal(r.xmlAssinado, x);
    assert.equal(lerTag(r.xmlAssinado, 'cCT'), lerTag(x, 'cCT'));
    assert.deepEqual(r.avisos, []);
  }
  assert.equal(pedidos.length, 2);
  assert.equal(pedidos[0]!.corpo, pedidos[1]!.corpo);
});

test('recusa XML que não é CT-e modelo 57', async () => {
  const x = gerarAssinado(referencia(), CERT);
  const pedidos = simularSefaz('<retCTe/>');
  const chave = chaveDoXML(x);
  const outraChave = chave.slice(0, 20) + '67' + chave.slice(22);
  const ruins = [
    x.replace('<CTe ', '<CTeOS ').replace('</CTe>', '</CTeOS>'),
    x.replace('<CTe ', '<CTeSimp ').replace('</CTe>', '</CTeSimp>'),
    x.replace(`Id="CTe${chave}"`, `Id="CTe${outraChave}"`),
  ];
  for (const ruim of ruins) {
    await assert.rejects(autorizar(ruim, { cert: CERT }), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
  }
  assert.equal(pedidos.length, 0);
});

test('verificar aponta CNPJ, município e chave', async () => {
  const cte = referencia();
  cte.emit.CNPJ = '11222333000182';
  cte.ide.cMunIni = '1234567';
  cte.infCteComp = [{ chCTe: '123' }];
  assert.deepEqual(verificar(cte).slice(0, 2), ['ide/cMunIni inválido: 1234567', 'emit/CNPJ inválido: 11222333000182']);
  assert.ok(verificar(cte).includes('infCteComp[0] inválida: 123'));
  const ok = referencia();
  ok.emit.CNPJ = '11222333000182';
  ok.infRespTec = undefined;
  const pedidos = simularSefaz('<retCTe versao="4.00"><cStat>215</cStat><xMotivo>x</xMotivo></retCTe>');
  const r = await autorizar(ok, { cert: CERT });
  assert.ok(r.avisos.includes('emit/CNPJ inválido: 11222333000182'));
  assert.equal(pedidos.length, 1);
  assert.deepEqual(r.avisos, verificar(ok));
});

test('verificar pula UF EX e confere o toma4', () => {
  const cte = referencia();
  const toma = cte.ide.toma;
  assert.equal(toma.toma, '4');
  if (toma.toma !== '4') return;
  toma.CNPJ = '11222333000182';
  toma.enderToma.cMun = '1234567';
  const doToma = () => verificar(cte).filter((a) => a.startsWith('toma4') || a.includes('cMunFim'));
  assert.deepEqual(doToma(), ['toma4/enderToma/cMun inválido: 1234567', 'toma4/CNPJ inválido: 11222333000182']);
  // Estrangeiro (UF EX): nem CNPJ nem município são conferidos.
  toma.enderToma.UF = 'EX';
  cte.ide.UFFim = 'EX';
  cte.ide.cMunFim = '9999999';
  assert.deepEqual(doToma(), []);
});

test('verificar: indGlobalizado 1 avisa que a NT 2026.004 o eliminou', () => {
  const cte = referencia();
  cte.ide.indGlobalizado = '1';
  assert.ok(verificar(cte).some((a) => a.includes('indGlobalizado')));
});

/** Real, só consulta. Variáveis: CTE_PFX, CTE_PFX_SENHA, opcional CTE_UF. */
test('status real em homologação', { skip: !process.env.CTE_PFX }, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const s = await statusServico((process.env.CTE_UF ?? 'MG') as 'MG', '2', cert);
  console.log(`status: ${s.cStat} ${s.xMotivo}`);
  assert.equal(s.cStat, 107);
});

/**
 * Emissão real em homologação. Só roda com CTE_EMITIR=1, para não emitir a cada `npm test`.
 * Regra do certificado de testes: só homologação e série 888.
 * Variáveis: CTE_PFX, CTE_PFX_SENHA, CTE_UF, CTE_IE, CTE_CMUN, CTE_XMUN.
 */
test('emite CT-e modelo 57 em homologação', { skip: process.env.CTE_EMITIR !== '1' }, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const cte = cteReal(cert);
  assert.equal(cte.ide.tpAmb, '2');
  assert.equal(cte.ide.serie, 888);
  const r = await autorizar(cte, { cert, validarXSD: true });
  console.log(`nCT ${cte.ide.nCT} chave ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procCTe_v4.00.xsd'), []);
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../../saida/${r.chave}-procCTe.xml`, import.meta.url), r.xmlProc!);
});

test('cMun numérico (JSON): autoriza sem lançar depois do envio, e os avisos saem antes dele', async (t) => {
  const cte = referencia();
  (cte.emit.enderEmit as { cMun: unknown }).cMun = Number(cte.emit.enderEmit.cMun);
  const pedidos = simularSefaz('<retCTe versao="4.00"><cStat>215</cStat><xMotivo>x</xMotivo></retCTe>');
  t.after(() => restaurarSefaz());
  // Mexer no objeto depois da hora de calcular os avisos não os altera.
  const r = await autorizar(cte, { cert: CERT, antesDeEnviar: () => { cte.emit.CNPJ = '11222333000182'; } });
  assert.equal(r.cStat, 215);
  assert.equal(pedidos.length, 1);
  assert.ok(!r.avisos.some((a) => /enderEmit|11222333000182/.test(a)), r.avisos.join('; '));
});
