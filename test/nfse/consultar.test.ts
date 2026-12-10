import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { consultar, consultarDPS, consultarEventos } from '../../src/nfse/consultar.ts';
import { ambiente, pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz } from '../nfe/apoio.ts';
import { referencia, simularSefin } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-12-03T12:00:00Z'));
const NFSE = readFileSync(new URL('NFSe-exemplo.xml', import.meta.url), 'utf8');
const CHAVE = '14001591299999999999999000000000000022097579757684';
const SEFIN = 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional';
const gz = (x: string) => gzipSync(Buffer.from(x, 'utf8')).toString('base64');
const cfg = { cert: CERT, tpAmb: '2' as const };
// Respostas vistas na produção restrita em 2026-12-03.
const naoEncontrada = { tipoAmbiente: 2, erro: { codigo: 'E2401', descricao: 'Chave de acesso não encontrada.' } };

test('consultar: GET /nfse/{chave} devolve a NFS-e descompactada', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefin(200, { tipoAmbiente: 2, chaveAcesso: CHAVE, nfseXmlGZipB64: gz(NFSE) });
  const r = await consultar(CHAVE, cfg);
  assert.deepEqual(pedidos.map((p) => [p.method, p.url, p.corpo]), [['GET', `${SEFIN}/nfse/${CHAVE}`, undefined]]);
  assert.deepEqual(r, { encontrada: true, chave: CHAVE, xmlNFSe: NFSE, nNFSe: '25', dhProc: '2022-09-23T10:20:19-03:00', erros: [] });
});

test('consultar: 404 e 400 com erro voltam como resultado', async (t) => {
  t.after(restaurarSefaz);
  simularSefin(404, naoEncontrada);
  assert.deepEqual(await consultar(CHAVE, cfg), {
    encontrada: false, chave: undefined, xmlNFSe: undefined, nNFSe: undefined, dhProc: undefined,
    erros: [{ codigo: 'E2401', descricao: 'Chave de acesso não encontrada.', complemento: undefined }],
  });
  restaurarSefaz();
  simularSefin(400, { erros: [{ Codigo: 'E2406', Descricao: 'A chave de acesso consultada deve conter 50 números.' }] });
  const r = await consultar('123', { ...cfg, tpAmb: '1' });
  assert.deepEqual([r.encontrada, r.erros.map((e) => e.codigo)], [false, ['E2406']]);
});

test('consultar: 200 sem NFS-e e sem erros lança ErroDFe sefaz', async (t) => {
  t.after(restaurarSefaz);
  simularSefin(200, { chaveAcesso: CHAVE });
  await assert.rejects(consultar(CHAVE, cfg), (e) => e instanceof ErroDFe && e.tipo === 'sefaz');
});

test('consultarDPS: GET /dps/{Id sem o prefixo}, pelo Id ou pela DPS', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefin(200, { tipoAmbiente: 2, chaveAcesso: CHAVE });
  const id = 'DPS140015929999999999999900900000001559999999';
  assert.deepEqual(await consultarDPS(id, cfg), { encontrada: true, chave: CHAVE, erros: [] });
  assert.deepEqual(await consultarDPS(referencia(), cfg), { encontrada: true, chave: CHAVE, erros: [] });
  assert.deepEqual(pedidos.map((p) => [p.method, p.url]), [['GET', `${SEFIN}/dps/${id.slice(3)}`], ['GET', `${SEFIN}/dps/${id.slice(3)}`]]);

  restaurarSefaz();
  simularSefin(404, { tipoAmbiente: 0, erro: { codigo: 'E2404', descricao: 'Não foi gerada uma NFS-e com o identificador de DPS informado' } });
  const r = await consultarDPS(id, cfg);
  assert.deepEqual([r.encontrada, r.chave, r.erros.map((e) => e.codigo)], [false, undefined, ['E2404']]);
});

test('consultarEventos: GET /nfse/{chave}/eventos/{tipo}/{nSeq}, base64 simples ou dobrado', async (t) => {
  t.after(restaurarSefaz);
  const evento = (tipo: string, n: number) =>
    `<evento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infEvento Id="EVT${CHAVE}${tipo}${String(n).padStart(3, '0')}"><nSeqEvento>${n}</nSeqEvento></infEvento></evento>`;
  const pedidos = simularSefin(200, {
    eventos: [
      { chaveAcesso: CHAVE, tipoEvento: '101101', arquivoXml: gz(evento('101101', 1)) },
      { ChaveAcesso: CHAVE, TipoEvento: '105102', ArquivoXml: Buffer.from(gz(evento('105102', 2))).toString('base64') },
    ],
  });
  const r = await consultarEventos(CHAVE, '101101', cfg);
  assert.deepEqual(pedidos.map((p) => [p.method, p.url]), [['GET', `${SEFIN}/nfse/${CHAVE}/eventos/101101/001`]]);
  assert.deepEqual(r, {
    eventos: [
      { tipo: '101101', nSeq: 1, xmlEvento: evento('101101', 1) },
      { tipo: '105102', nSeq: 2, xmlEvento: evento('105102', 2) },
    ],
    erros: [],
  });
});

test('consultarEventos: 404 sem evento é lista vazia; erro volta em erros', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefin(404, { tipoAmbiente: 2, dataHoraProcessamento: '2026-12-03T10:25:55-03:00' });
  assert.deepEqual(await consultarEventos(CHAVE, '105102', { ...cfg, nSeq: 12 }), { eventos: [], erros: [] });
  assert.equal(pedidos[0]!.url, `${SEFIN}/nfse/${CHAVE}/eventos/105102/012`);
  restaurarSefaz();
  simularSefin(404, naoEncontrada);
  assert.deepEqual((await consultarEventos(CHAVE, '101101', cfg)).erros.map((e) => e.codigo), ['E2401']);
});

/**
 * Consulta real na produção restrita, sem efeito: `NFSE_CHAVE=<chave> node --env-file=.env --test test/nfse/consultar.test.ts`.
 * Consulta a NFS-e, a DPS que a gerou (Id tirado da NFS-e) e o cancelamento.
 */
test('consulta NFS-e, DPS e cancelamento na produção restrita', { skip: !process.env.NFSE_CHAVE }, async () => {
  const cert = lerCertificado(readFileSync(process.env.NFSE_PFX!), process.env.NFSE_PFX_SENHA!);
  const real = { cert, tpAmb: ambiente('NFSE') };
  const n = await consultar(process.env.NFSE_CHAVE!, real);
  console.log(`encontrada=${n.encontrada} nNFSe=${n.nNFSe ?? '-'} ${n.erros.map((e) => `${e.codigo} ${e.descricao}`).join('; ')}`);
  assert.equal(n.encontrada, true);
  const d = await consultarDPS(n.xmlNFSe!.match(/<infDPS[^>]*\sId="([^"]+)"/)![1]!, real);
  assert.deepEqual([d.encontrada, d.chave], [true, n.chave]);
  const e = await consultarEventos(n.chave!, '101101', real);
  console.log(`eventos 101101: ${e.eventos.length}`);
});
