import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import forge from 'node-forge';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import type { UF } from '../../src/comum/util.ts';
import { validarXSD } from '../../src/comum/xsd.ts';
import { autorizarTM, lerRetorno } from '../../src/bpe/autorizar.ts';
import { chaveDoXML, gerarBPeTM } from '../../src/bpe/gerar.ts';
import { gerarConsStatServ, lerStatus, statusServico } from '../../src/bpe/status.ts';
import { ambiente, pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { referencia } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-16T12:00:00Z'));
const assinado = () => assinar(gerarBPeTM(referencia()), 'infBPe', CERT);

const retorno = (xml: string, cStat: number, xMotivo: string) =>
  '<retBPe xmlns="http://www.portalfiscal.inf.br/bpe" versao="1.00"><tpAmb>2</tpAmb><cUF>31</cUF><verAplic>MG-BPe</verAplic>' +
  '<cStat>100</cStat><xMotivo>Autorizado o uso do BP-e</xMotivo><protBPe versao="1.00"><infProt Id="BPe131260000000001">' +
  `<tpAmb>2</tpAmb><verAplic>MG-BPe</verAplic><chBPe>${chaveDoXML(xml)}</chBPe><dhRecbto>2026-11-16T10:00:05-03:00</dhRecbto>` +
  `<nProt>131260000000001</nProt><digVal>${xml.match(/<DigestValue>([^<]+)</)![1]}</digVal>` +
  `<cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></infProt></protBPe></retBPe>`;

test('consStatServBPe passa no XSD', async () => {
  assert.equal(gerarConsStatServ('2'), '<consStatServBPe xmlns="http://www.portalfiscal.inf.br/bpe" versao="1.00"><tpAmb>2</tpAmb><xServ>STATUS</xServ></consStatServBPe>');
  assert.deepEqual(await validarXSD(gerarConsStatServ('2'), 'bpe/consStatServBPe_v1.00.xsd'), []);
  assert.equal(lerStatus('<retConsStatServBPe><cStat>107</cStat><xMotivo>Servico em Operacao</xMotivo><tMed>1</tMed></retConsStatServBPe>').emOperacao, true);
});

test('retorno autorizado monta o bpeTMProc, que passa no XSD', async () => {
  const xml = assinado();
  const r = lerRetorno(retorno(xml, 100, 'Autorizado o uso do BP-e'), xml);
  assert.deepEqual([r.autorizado, r.cStat, r.nProt, r.chave], [true, 100, '131260000000001', chaveDoXML(xml)]);
  assert.ok(r.xmlProc!.startsWith(`<bpeTMProc xmlns="http://www.portalfiscal.inf.br/bpe" versao="1.00">${xml}<protBPe versao="1.00">`));
  assert.deepEqual(await validarXSD(r.xmlProc!, 'bpe/procBPeTM_v1.00.xsd'), []);
});

test('rejeição volta como resultado, sem bpeTMProc', () => {
  const xml = assinado();
  const r = lerRetorno(retorno(xml, 539, 'Rejeicao: Duplicidade de BP-e'), xml);
  assert.deepEqual([r.autorizado, r.cStat, r.xMotivo, r.xmlProc], [false, 539, 'Rejeicao: Duplicidade de BP-e', undefined]);
  const semProt = lerRetorno('<retBPe><cStat>225</cStat><xMotivo>Rejeicao: Falha no Schema XML</xMotivo></retBPe>', xml);
  assert.deepEqual([semProt.autorizado, semProt.cStat, semProt.nProt], [false, 225, undefined]);
});

test('autorizarTM envia o BP-e TM assinado em gzip + base64 para o BPeRecepcaoTM de MG', async (t) => {
  t.after(restaurarSefaz);
  const enviados: string[] = [];
  // O retorno precisa da chave e do digest do XML que vai ser gerado: a SEFAZ falsa responde com o que for enviado.
  const pedidos = simularSefaz('<retBPe><cStat>225</cStat><xMotivo>Rejeicao</xMotivo></retBPe>');
  const r = await autorizarTM(referencia(), { cert: CERT, validarXSD: true, antesDeEnviar: (x) => enviados.push(x) });
  assert.equal(pedidos.length, 1);
  const p = pedidos[0]!;
  assert.equal(p.url, 'https://hbpe.fazenda.mg.gov.br/bpe/services/BPeRecepcaoTM');
  assert.equal(p.soapAction, '"http://www.portalfiscal.inf.br/bpe/wsdl/BPeRecepcaoTM/bpeRecepcaoTM"');
  const dados = p.corpo.match(/<bpeDadosMsg xmlns="http:\/\/www\.portalfiscal\.inf\.br\/bpe\/wsdl\/BPeRecepcaoTM">([^<]+)<\/bpeDadosMsg>/)![1]!;
  assert.equal(gunzipSync(Buffer.from(dados, 'base64')).toString('utf8'), r.xmlAssinado);
  assert.deepEqual(enviados, [r.xmlAssinado]);
  assert.deepEqual([r.autorizado, r.cStat], [false, 225]);
});

// Testes reais em homologação. Certificado em BPETM_PFX (ou CTE_PFX): `node --env-file=.env --test test/bpe/autorizar.test.ts`.
const PFX = process.env.BPETM_PFX ?? process.env.CTE_PFX;
const SENHA = process.env.BPETM_PFX_SENHA ?? process.env.CTE_PFX_SENHA;
const certReal = () => lerCertificado(readFileSync(PFX!), SENHA!);

test('status do BP-e em homologação responde 107', { skip: !SENHA }, async () => {
  const uf = (process.env.BPE_UF ?? 'MG') as UF;
  const s = await statusServico(uf, ambiente('BPETM'), certReal());
  console.log(`${uf}: ${s.cStat} ${s.xMotivo}`);
  assert.equal(s.cStat, 107, s.xml);
});

/**
 * Emissão real. Só com BPE_EMITIR=1: cria um BP-e TM em homologação, série 888. Nunca em loop.
 * O emitente é o titular do certificado (CNPJ do CN). BPE_IE, BPE_TAR, BPE_CMUN, BPE_XMUN e BPE_CEP vêm do cadastro na SEFAZ-MG.
 */
test('emite BP-e TM em homologação', { skip: process.env.BPE_EMITIR !== '1' }, async () => {
  const cert = certReal();
  const cn = forge.pki.certificateFromPem(cert.certPEM).subject.getField('CN').value as string;
  const [razao, cnpj] = cn.split(':') as [string, string];
  const env = (k: string) => process.env[k] ?? assert.fail(`Falta ${k}`);
  const cMun = env('BPE_CMUN');
  const b = referencia();
  // CFOP 5351 (transporte intermunicipal) e CNAE 4921302, perfil já autorizado em MG.
  b.ide = { ...b.ide, tpAmb: ambiente('BPETM'), serie: 888, nBP: (Math.floor(Date.now() / 1000) % 999_999_999) + 1, dhEmi: new Date(), cBP: undefined, verProc: 'acbrjs 0.1', CFOP: '5351' };
  b.ide.dCompet = b.ide.dhEmi.toISOString().slice(0, 10);
  b.emit = {
    // Modal rodoviário exige o TAR (rejeição 414).
    ...b.emit, CNPJ: cnpj, IE: env('BPE_IE'), TAR: env('BPE_TAR'), xNome: razao, xFant: undefined, IM: '00000', CNAE: '4921302',
    enderEmit: { ...b.emit.enderEmit, cMun, xMun: env('BPE_XMUN'), CEP: env('BPE_CEP'), xCpl: undefined },
  };
  // Perfil do BP-e TM autorizado: ICMS isento (CST 40) e IBS/CBS isento (CST 400), totais de imposto zerados.
  // Com ICMS00 a SEFAZ-MG devolveu 700 mesmo com a base fechando (ver PROGRESSO.md).
  for (const e of b.detBPeTM) for (const d of e.det) {
    Object.assign(d, { cMunIni: cMun, cMunFim: cMun });
    d.imp = { ICMS: { tipo: 'ICMS45', CST: '40' }, IBSCBS: { CST: '400', cClassTrib: '400001' } };
  }
  b.total = {
    qPass: 10, vBP: 100, ICMSTot: { vBC: 0, vICMS: 0 }, vTotDFe: 100,
    IBSCBSTot: {
      vBCIBSCBS: 0,
      gIBS: { gIBSUF: { vDif: 0, vDevTrib: 0, vIBSUF: 0 }, gIBSMun: { vDif: 0, vDevTrib: 0, vIBSMun: 0 }, vIBS: 0 },
      gCBS: { vDif: 0, vDevTrib: 0, vCBS: 0 },
    },
  };
  b.infRespTec = { ...b.infRespTec!, CNPJ: cnpj };

  assert.equal(b.ide.tpAmb, ambiente('BPETM'));
  assert.equal(b.ide.serie, 888);
  const r = await autorizarTM(b, { cert, validarXSD: true });
  console.log(`${r.cStat} ${r.xMotivo} chave=${r.chave} nProt=${r.nProt ?? '-'}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../../saida/${r.chave}-bpeTMProc.xml`, import.meta.url), r.xmlProc!);
});
