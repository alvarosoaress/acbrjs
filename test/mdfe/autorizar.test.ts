import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, verify } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gunzipSync } from 'node:zlib';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { lerTag } from '../../src/comum/xml.ts';
import { autorizar, gerarAssinado, lerRetorno } from '../../src/mdfe/autorizar.ts';
import { verificar } from '../../src/mdfe/avisos.ts';
import { consultar, lerConsulta } from '../../src/mdfe/consultar.ts';
import { adicionarQRCode, chaveDoXML, urlQRCode } from '../../src/mdfe/qrcode.ts';
import { cabecalhoSoap } from '../../src/mdfe/soap.ts';
import { statusServico } from '../../src/mdfe/status.ts';
import { validarMDFe } from '../../src/mdfe/xsd.ts';
import { pfxDeTeste, titular, validar } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { cteDoEmitente, mdfeReal, referencia } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
afterEach(() => restaurarSefaz());

const retorno = (xml: string, cStat: number, xMotivo: string, cStatLote = 100) => {
  const digVal = xml.match(/<DigestValue>([^<]+)</)![1];
  return (
    '<retMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><tpAmb>2</tpAmb><verAplic>RS20230101</verAplic>' +
    `<cStat>${cStatLote}</cStat><xMotivo>Lote processado</xMotivo><cUF>35</cUF><protMDFe versao="3.00"><infProt Id="MDFe135240000000001">` +
    `<tpAmb>2</tpAmb><verAplic>RS20230101</verAplic><chMDFe>${chaveDoXML(xml)}</chMDFe><dhRecbto>2024-01-26T10:12:15-03:00</dhRecbto>` +
    `<nProt>135240000000001</nProt><digVal>${digVal}</digVal><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></infProt></protMDFe></retMDFe>`
  );
};

test('gerarAssinado: Signature e infMDFeSupl no lugar, válido no XSD', async () => {
  const xml = gerarAssinado(referencia(), CERT);
  const chave = chaveDoXML(xml);
  assert.match(xml, new RegExp(`<infMDFeSupl><qrCodMDFe><!\\[CDATA\\[https://dfe-portal\\.svrs\\.rs\\.gov\\.br/mdfe/qrCode\\?chMDFe=${chave}&tpAmb=2\\]\\]></qrCodMDFe></infMDFeSupl><Signature`));
  assert.deepEqual(await validarMDFe(xml), []);
});

test('retorno autorizado monta o mdfeProc, que passa no XSD', async () => {
  const xml = gerarAssinado(referencia(), CERT);
  const r = lerRetorno(retorno(xml, 100, 'Autorizado o uso do MDF-e'), xml);
  assert.equal(r.autorizado, true);
  assert.equal(r.cStat, 100);
  assert.equal(r.nProt, '135240000000001');
  assert.equal(r.chave, chaveDoXML(xml));
  assert.ok(r.xmlProc!.startsWith(`<mdfeProc xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00">${xml}<protMDFe`));
  assert.deepEqual(await validar(r.xmlProc!, 'mdfe/procMDFe_v3.00.xsd'), []);
});

test('rejeição no protocolo, sem protocolo e cStat 110', () => {
  const xml = gerarAssinado(referencia(), CERT);
  const a = lerRetorno(retorno(xml, 539, 'Rejeicao: Duplicidade de MDF-e'), xml);
  assert.deepEqual([a.autorizado, a.cStat, a.xMotivo, a.xmlProc], [false, 539, 'Rejeicao: Duplicidade de MDF-e', undefined]);
  const ret = '<retMDFe versao="3.00"><tpAmb>2</tpAmb><cStat>215</cStat><xMotivo>Rejeicao: Falha no schema XML</xMotivo></retMDFe>';
  const b = lerRetorno(ret, xml);
  assert.deepEqual([b.autorizado, b.cStat, b.nProt], [false, 215, undefined]);
  // O ACBr aceita 110, 150, 301 e 302 (herança do CT-e); aqui só o 100 autoriza.
  const c = lerRetorno(retorno(xml, 110, 'Uso Denegado'), xml);
  assert.equal(c.autorizado, false);
  assert.equal(c.xmlProc, undefined);
  // Lote que não está 100 não autoriza, mesmo com 100 no protocolo.
  assert.equal(lerRetorno(retorno(xml, 100, 'ok', 104), xml).autorizado, false);
});

test('envia ao MDFeRecepcaoSinc com header, em gzip + base64', async () => {
  const xml = gerarAssinado(referencia(), CERT);
  const pedidos = simularSefaz(retorno(xml, 100, 'Autorizado o uso do MDF-e'));
  const r = await autorizar(xml, { cert: CERT });
  assert.equal(r.autorizado, true);
  assert.equal(pedidos.length, 1);
  const p = pedidos[0]!;
  assert.equal(p.url, urlServico('MDFe', 'SVRS', '2', 'MDFeRecepcaoSinc', '3.00'));
  assert.ok(p.soapAction.endsWith('MDFeRecepcaoSinc/mdfeRecepcao"'));
  assert.ok(p.corpo.includes(
    '<soap12:Header><mdfeCabecMsg xmlns="http://www.portalfiscal.inf.br/mdfe/wsdl/MDFeRecepcaoSinc"><cUF>35</cUF><versaoDados>3.00</versaoDados></mdfeCabecMsg>',
  ));
  assert.ok(p.corpo.includes('<mdfeDadosMsg'));
  const dados = p.corpo.match(/<mdfeDadosMsg[^>]*>([^<]+)<\/mdfeDadosMsg>/)![1]!;
  assert.equal(gunzipSync(Buffer.from(dados, 'base64')).toString('utf8'), xml);
});

test('XML assinado reenviado: mesma chave, nada regerado', async () => {
  const x = gerarAssinado(referencia(), CERT);
  const pedidos = simularSefaz('<retMDFe versao="3.00"><cStat>999</cStat><xMotivo>Erro nao catalogado</xMotivo></retMDFe>');
  const a = await autorizar(x, { cert: CERT });
  const b = await autorizar(x, { cert: CERT });
  for (const r of [a, b]) {
    assert.equal(r.chave, chaveDoXML(x));
    assert.equal(r.xmlAssinado, x);
    assert.equal(lerTag(r.xmlAssinado, 'cMDF'), lerTag(x, 'cMDF'));
    assert.deepEqual(r.avisos, []);
  }
  assert.equal(pedidos.length, 2);
  assert.equal(pedidos[0]!.corpo, pedidos[1]!.corpo);
});

test('recusa o que não é MDF-e 58; declaração XML é cortada do corpo', async () => {
  const x = gerarAssinado(referencia(), CERT);
  const pedidos = simularSefaz(retorno(x, 100, 'ok'));
  const chave = chaveDoXML(x);
  const ruins = [
    x.replace('<MDFe ', '<CTe ').replace('</MDFe>', '</CTe>'),
    x.replace(`Id="MDFe${chave}"`, `Id="MDFe${chave.slice(0, 20)}57${chave.slice(22)}"`),
  ];
  for (const ruim of ruins) {
    await assert.rejects(autorizar(ruim, { cert: CERT }), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
  }
  assert.equal(pedidos.length, 0);
  await autorizar(`<?xml version="1.0" encoding="UTF-8"?>\n${x}`, { cert: CERT });
  assert.equal(pedidos.length, 1);
  const dados = pedidos[0]!.corpo.match(/<mdfeDadosMsg[^>]*>([^<]+)<\/mdfeDadosMsg>/)![1]!;
  assert.equal(gunzipSync(Buffer.from(dados, 'base64')).toString('utf8'), x);
});

test('limite de 2048 KB no base64', async () => {
  const x = gerarAssinado(referencia(), CERT);
  const grande = x.replace('</infCpl>', `${randomBytes(3_000_000).toString('base64')}</infCpl>`);
  const pedidos = simularSefaz('<x/>');
  await assert.rejects(autorizar(grande, { cert: CERT }), (e) => e instanceof ErroDFe && e.tipo === 'validacao' && /2097152/.test(e.message));
  assert.equal(pedidos.length, 0);
});

test('statusServico: header com cUF, corpo sem cUF', async () => {
  const pedidos = simularSefaz(
    '<retConsStatServMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><tpAmb>2</tpAmb><verAplic>RS</verAplic><cStat>107</cStat><xMotivo>Servico em Operacao</xMotivo><cUF>31</cUF></retConsStatServMDFe>',
  );
  const s = await statusServico('MG', '2', CERT);
  assert.equal(s.emOperacao, true);
  assert.equal(s.cStat, 107);
  const p = pedidos[0]!;
  assert.equal(p.url, urlServico('MDFe', 'MG', '2', 'MDFeStatusServico', '3.00'));
  assert.ok(p.soapAction.endsWith('MDFeStatusServico/mdfeStatusServicoMDF"'));
  assert.ok(p.corpo.includes('<mdfeCabecMsg xmlns="http://www.portalfiscal.inf.br/mdfe/wsdl/MDFeStatusServico"><cUF>31</cUF><versaoDados>3.00</versaoDados></mdfeCabecMsg>'));
  const corpo = p.corpo.match(/<consStatServMDFe[\s\S]*<\/consStatServMDFe>/)![0];
  assert.ok(!corpo.includes('<cUF>'));
  assert.equal(corpo, '<consStatServMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><tpAmb>2</tpAmb><xServ>STATUS</xServ></consStatServMDFe>');
});

test('cabecalhoSoap', () => {
  assert.equal(cabecalhoSoap(31), '<cUF>31</cUF><versaoDados>3.00</versaoDados>');
  assert.equal(cabecalhoSoap('35', '1.00'), '<cUF>35</cUF><versaoDados>1.00</versaoDados>');
});

test('consultar: protocolo, eventos, cStat 132 e chave inválida', async () => {
  const xml = gerarAssinado(referencia(), CERT);
  const chave = chaveDoXML(xml);
  const prot = retorno(xml, 100, 'Autorizado').match(/<protMDFe[\s\S]*<\/protMDFe>/)![0];
  const ev = '<procEventoMDFe versao="3.00"><eventoMDFe/><retEventoMDFe/></procEventoMDFe>';
  const pedidos = simularSefaz(
    `<retConsSitMDFe versao="3.00"><tpAmb>2</tpAmb><cStat>100</cStat><xMotivo>Autorizado</xMotivo>${prot}${ev}${ev}</retConsSitMDFe>`,
    '<retConsSitMDFe versao="3.00"><cStat>132</cStat><xMotivo>Encerrado</xMotivo></retConsSitMDFe>',
  );
  const c = await consultar(chave, '2', CERT);
  assert.equal(c.cStat, 100);
  assert.equal(c.nProt, '135240000000001');
  assert.equal(c.eventos.length, 2);
  assert.equal(pedidos[0]!.url, urlServico('MDFe', 'SVRS', '2', 'MDFeConsultaProtocolo', '3.00'));
  assert.ok(pedidos[0]!.soapAction.endsWith('MDFeConsulta/mdfeConsultaMDF"'));
  assert.ok(pedidos[0]!.corpo.includes('<cUF>35</cUF><versaoDados>3.00</versaoDados>'));
  assert.ok(pedidos[0]!.corpo.includes(`<consSitMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><tpAmb>2</tpAmb><xServ>CONSULTAR</xServ><chMDFe>${chave}</chMDFe></consSitMDFe>`));
  assert.equal((await consultar(chave, '2', CERT)).cStat, 132);
  assert.equal(lerConsulta('<retConsSitMDFe><cStat>101</cStat><xMotivo>x</xMotivo></retConsSitMDFe>').nProt, undefined);
  await assert.rejects(consultar('123', '2', CERT), /Chave inválida/);
});

test('urlQRCode: sign só no tpEmis 2, que verifica com a chave pública', () => {
  const chave = chaveDoXML(gerarAssinado(referencia(), CERT));
  assert.ok(!urlQRCode(chave, '2').includes('sign='));
  const off = chave.slice(0, 34) + '2' + chave.slice(35);
  assert.throws(() => urlQRCode(off, '2'), /precisa do certificado/);
  const sign = urlQRCode(off, '2', CERT).match(/&sign=(.+)$/)![1]!;
  assert.ok(verify('sha1', Buffer.from(off), CERT.certPEM, Buffer.from(sign, 'base64')));
  assert.throws(() => adicionarQRCode('<MDFe Id="MDFe' + chave + '"><tpAmb>2</tpAmb></MDFe>', CERT), /assinado/);
});

test('contingência: assinar offline e transmitir depois com a mesma chave', async () => {
  const m = referencia();
  m.ide.tpEmis = '2';
  const x = gerarAssinado(m, CERT);
  const chave = chaveDoXML(x);
  assert.equal(chave[34], '2');
  assert.match(x, /qrCodMDFe><!\[CDATA\[[^\]]*&sign=/);
  assert.deepEqual(await validarMDFe(x), []);
  simularSefaz(retorno(x, 100, 'Autorizado o uso do MDF-e'));
  const r = await autorizar(x, { cert: CERT });
  assert.equal(r.chave, chave);
  assert.equal(r.autorizado, true);
});

test('verificar: CNPJ, 638, 541 e a referência sem aviso', () => {
  const ok = referencia();
  ok.ide.cMDF = 87654321;
  assert.deepEqual(verificar(ok), []);
  const m = referencia();
  m.ide.cMDF = 87654321;
  m.emit.CNPJ = '11222333000182';
  assert.deepEqual(verificar(m), ['emit/CNPJ inválido: 11222333000182']);
  const n = referencia();
  n.ide.cMDF = 87654321;
  n.infDoc.infMunDescarga[0]!.infNFe = [{ chNFe: '35261211444777000161550010000000011876543211' }];
  assert.ok(verificar(n).some((a) => a.includes('638')));
  const g = referencia();
  g.ide.cMDF = 87654321;
  g.ide.tpEmit = '3';
  assert.ok(verificar(g).some((a) => a.includes('540')));
  assert.ok(verificar(g).some((a) => a.includes('541')));
  g.infDoc.infMunDescarga[0]!.infCTe = undefined;
  assert.ok(!verificar(g).some((a) => a.includes('540')));
});

test('verificar: 226, 247, 458, 639, 666 e 897', () => {
  const m = referencia();
  m.ide.cMDF = 12345678; // código inválido na lista do ACBr
  m.emit.enderEmit.cMun = '3103504';
  m.emit.enderEmit.UF = 'MG';
  m.ide.tpEmit = '2';
  m.ide.dhEmi = new Date('2011-12-31T10:00:00-03:00');
  const a = verificar(m).join('|');
  for (const regra of ['226', '247', '458', '639', '666', '897']) assert.ok(a.includes(regra), `${regra} em ${a}`);
  m.ide.cMDF = m.ide.nMDF;
  assert.ok(verificar(m).some((x) => x.includes('897')));
});

test('autorizar(objeto) devolve os avisos de verificar', async () => {
  const m = referencia();
  m.emit.CNPJ = '11222333000182';
  simularSefaz('<retMDFe versao="3.00"><cStat>215</cStat><xMotivo>x</xMotivo></retMDFe>');
  const r = await autorizar(m, { cert: CERT });
  assert.deepEqual(r.avisos, verificar(m));
  assert.ok(r.avisos.includes('emit/CNPJ inválido: 11222333000182'));
});

test('mdfeReal gera MDF-e válido no XSD (sem rede)', async (t) => {
  const pasta = mkdtempSync(`${tmpdir()}/mdfe-`);
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  const cnpj = titular(CERT).cnpj;
  const chave = `312612${cnpj}578880000000011000000010`;
  const nome = `${chave}-procCTe.xml`;
  writeFileSync(new URL(nome, `file:///${pasta.replaceAll('\\', '/')}/`),
    '<cteProc><CTe><infCte><ide><cMunIni>3106200</cMunIni><xMunIni>BELO HORIZONTE</xMunIni><UFIni>MG</UFIni><cMunFim>3106200</cMunFim>' +
    '<xMunFim>BELO HORIZONTE</xMunFim><UFFim>MG</UFFim><tpAmb>2</tpAmb></ide></infCte></CTe><protCTe><infProt><cStat>100</cStat></infProt></protCTe></cteProc>');
  const url = new URL(`file:///${pasta.replaceAll('\\', '/')}/`);
  assert.equal(cteDoEmitente(cnpj, 0, url)?.chave, nome.slice(0, 44));
  assert.equal(cteDoEmitente('11222333000181', 0, url), undefined);
  const novas = { MDFE_UF: 'MG', MDFE_IE: '1234567890123', MDFE_CMUN: '3106200', MDFE_XMUN: 'BELO HORIZONTE', MDFE_RNTRC: '12345678', MDFE_PLACA: 'ABC1D23' };
  const antes = Object.fromEntries(Object.keys(novas).map((k) => [k, process.env[k]]));
  Object.assign(process.env, novas);
  t.after(() => { for (const [k, v] of Object.entries(antes)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });
  const m = mdfeReal(CERT, 0, url);
  assert.equal(m.ide.tpAmb, '2');
  assert.equal(m.ide.serie, 888);
  assert.deepEqual(await validarMDFe(gerarAssinado(m, CERT)), []);
  assert.throws(() => mdfeReal(CERT, 0, new URL('file:///nao-existe/')), (e) => e instanceof ErroDFe && /Nenhum cteProc/.test(e.message));
});

test('real: status', { skip: !process.env.MDFE_PFX }, async () => {
  const cert = lerCertificado(readFileSync(process.env.MDFE_PFX!), process.env.MDFE_PFX_SENHA!);
  const s = await statusServico((process.env.MDFE_UF ?? 'MG') as 'MG', '2', cert);
  console.log(s.cStat, s.xMotivo);
  assert.equal(s.cStat, 107);
});

test('cMun numérico (JSON da rota): nunca envia e depois lança; os avisos saem antes do envio', async () => {
  const m = referencia();
  (m.emit.enderEmit as { cMun: unknown }).cMun = 3550308;
  const pedidos = simularSefaz('<retMDFe versao="3.00"><cStat>215</cStat><xMotivo>x</xMotivo></retMDFe>');
  let enviou = false;
  const r = await autorizar(m, { cert: CERT, antesDeEnviar: () => { enviou = true; m.emit.CNPJ = '11222333000182'; } }).catch((e) => e);
  assert.ok(!(r instanceof Error) || !enviou || pedidos.length === 0, `enviou e depois lançou: ${r}`);
  assert.ok(!(r instanceof TypeError), String(r));
  assert.ok(!r.avisos.some((a: string) => a.includes('11222333000182')), r.avisos.join('; '));
});
