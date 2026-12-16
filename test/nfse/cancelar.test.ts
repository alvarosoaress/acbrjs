import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { SignedXml } from 'xml-crypto';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { cancelar, gerarPedidoCancelamento, type PedidoCancelamento } from '../../src/nfse/cancelar.ts';
import { consultarEventos } from '../../src/nfse/consultar.ts';
import { emitir } from '../../src/nfse/emitir.ts';
import { validarEvento } from '../../src/nfse/xsd.ts';
import { pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz } from '../nfe/apoio.ts';
import { referencia, simularSefin } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-12-03T12:00:00Z'));
const CHAVE = '31319012211222333000181000000000003826120430756762';
const pedido = (tpAmb: '1' | '2' = '2'): PedidoCancelamento => ({
  chave: CHAVE, cMotivo: '1', xMotivo: 'Erro na emissão da nota', tpAmb, dhEvento: new Date('2026-12-03T13:00:00Z'),
});
const corpo = (p: { corpo?: string }) => JSON.parse(p.corpo!) as Record<string, string>;
const descompactar = (b64: string) => gunzipSync(Buffer.from(b64, 'base64')).toString('utf8');

// Evento como a Sefin devolveria: o pedido dentro de infEvento (TCInfEvento do XSD).
const evento = (pedRegEvento: string) =>
  `<evento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infEvento Id="EVT${CHAVE}101101001">` +
  `<verAplic>SefinNac</verAplic><ambGer>2</ambGer><nSeqEvento>1</nSeqEvento><dhProc>2026-12-03T10:00:05-03:00</dhProc>` +
  `<nDFSe>1</nDFSe>${pedRegEvento}</infEvento></evento>`;

test('pedRegEvento: Id PRE + chave + 101101 (59), autor da chave, ordem do XSD', () => {
  const xml = gerarPedidoCancelamento(pedido());
  assert.equal(xml,
    `<pedRegEvento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.02"><infPedReg Id="PRE${CHAVE}101101">` +
    '<tpAmb>2</tpAmb><verAplic>acbrjs</verAplic><dhEvento>2026-12-03T10:00:00-03:00</dhEvento>' +
    `<CNPJAutor>11222333000181</CNPJAutor><chNFSe>${CHAVE}</chNFSe>` +
    '<e101101><xDesc>Cancelamento de NFS-e</xDesc><cMotivo>1</cMotivo><xMotivo>Erro na emissao da nota</xMotivo></e101101>' +
    '</infPedReg></pedRegEvento>');
  assert.equal(xml.match(/Id="([^"]+)"/)![1]!.length, 59);
  // Prestador CPF (tpInsc 1): os 11 últimos dígitos da inscrição.
  const cpf = gerarPedidoCancelamento({ ...pedido(), chave: '31319012100012345678909' + CHAVE.slice(23) });
  assert.match(cpf, /<CPFAutor>12345678909<\/CPFAutor>/);
  assert.match(gerarPedidoCancelamento({ ...pedido(), autor: '123.456.789-09' }), /<CPFAutor>12345678909<\/CPFAutor>/);
});

test('pedido inválido lança ErroDFe validacao', () => {
  const validacao = (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao';
  assert.throws(() => gerarPedidoCancelamento({ ...pedido(), chave: '123' }), validacao);
  assert.throws(() => gerarPedidoCancelamento({ ...pedido(), xMotivo: 'curto' }), validacao);
});

test('cancelar assina infPedReg, passa no XSD dos dois ambientes e devolve o evento descompactado', async (t) => {
  t.after(restaurarSefaz);
  for (const tpAmb of ['1', '2'] as const) {
    restaurarSefaz();
    const pedidos = simularSefin(201, {
      tipoAmbiente: Number(tpAmb), dataHoraProcessamento: '2026-12-03T10:00:05-03:00',
      eventoXmlGZipB64: gzipSync(Buffer.from(evento(gerarPedidoCancelamento(pedido(tpAmb))))).toString('base64'),
    });
    const r = await cancelar(pedido(tpAmb), { cert: CERT, validarXSD: true });
    assert.equal(pedidos[0]!.method, 'POST');
    assert.equal(pedidos[0]!.url, tpAmb === '1'
      ? `https://sefin.nfse.gov.br/sefinnacional/nfse/${CHAVE}/eventos`
      : `https://sefin.producaorestrita.nfse.gov.br/SefinNacional/nfse/${CHAVE}/eventos`);
    assert.deepEqual(Object.keys(corpo(pedidos[0]!)), ['pedidoRegistroEventoXmlGZipB64']);
    assert.equal(descompactar(corpo(pedidos[0]!).pedidoRegistroEventoXmlGZipB64!), r.xmlPedido);
    assert.match(r.xmlPedido, /^<\?xml version="1\.0" encoding="UTF-8"\?><pedRegEvento .*<\/infPedReg><Signature .*<\/Signature><\/pedRegEvento>$/);
    const sig = new SignedXml({ publicCert: CERT.certPEM });
    sig.loadSignature(r.xmlPedido.match(/<Signature.*<\/Signature>/)![0]);
    assert.equal(sig.checkSignature(r.xmlPedido), true);
    assert.deepEqual(await validarEvento(r.xmlPedido, tpAmb), []);
    assert.deepEqual([r.sucesso, r.nSeqEvento, r.dhProc, r.erros], [true, 1, '2026-12-03T10:00:05-03:00', []]);
    assert.match(r.xmlEvento!, /^<evento .*<pedRegEvento .*<\/evento>$/);
  }
});

test('erros são resultado; resposta sem evento nem erros lança ErroDFe sefaz', async (t) => {
  t.after(restaurarSefaz);
  simularSefin(400, { erros: [{ codigo: 'E0840', descricao: 'NFS-e já cancelada' }], dataHoraProcessamento: '2026-12-03T10:00:05-03:00' });
  const r = await cancelar(pedido(), { cert: CERT });
  assert.deepEqual([r.sucesso, r.xmlEvento, r.dhProc, r.erros.map((e) => e.codigo)], [false, undefined, '2026-12-03T10:00:05-03:00', ['E0840']]);
  restaurarSefaz();
  simularSefin(201, { tipoAmbiente: 2 });
  await assert.rejects(cancelar(pedido(), { cert: CERT }), (e) => e instanceof ErroDFe && e.tipo === 'sefaz');
});

test('substituição: emitir manda a DPS com subst ao POST /nfse', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefin(400, { erros: [{ codigo: 'E0001', descricao: 'simulada' }] });
  const d = referencia();
  await emitir(d, { cert: CERT, validarXSD: true });
  assert.match(descompactar(corpo(pedidos[0]!).dpsXmlGZipB64!),
    new RegExp(`<subst><chSubstda>${d.subst!.chSubstda}</chSubstda><cMotivo>99</cMotivo><xMotivo>Correcao do valor do servico</xMotivo></subst>`));
});

/**
 * Cancelamento real na produção restrita. Só com NFSE_CANCELAR=1, nunca em loop: o cancelamento é definitivo.
 * `NFSE_CANCELAR=1 NFSE_CHAVE=<chave> node --env-file=.env --test --test-name-pattern=cancela test/nfse/cancelar.test.ts`.
 */
test('cancela NFS-e na produção restrita', { skip: process.env.NFSE_CANCELAR !== '1' }, async () => {
  const cert = lerCertificado(readFileSync(process.env.NFSE_PFX!), process.env.NFSE_PFX_SENHA!);
  const chave = process.env.NFSE_CHAVE!;
  const r = await cancelar({ chave, cMotivo: '1', xMotivo: 'Teste de cancelamento do acbrjs', tpAmb: '2' }, { cert, validarXSD: true });
  console.log(`sucesso=${r.sucesso} nSeq=${r.nSeqEvento ?? '-'} ${r.erros.map((e) => `${e.codigo} ${e.descricao}`).join('; ')}`);
  assert.equal(r.sucesso, true);
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../../saida/${chave}-101101-evento.xml`, import.meta.url), r.xmlEvento!);
  const e = await consultarEventos(chave, '101101', { cert, tpAmb: '2' });
  assert.equal(e.eventos[0]?.xmlEvento, r.xmlEvento);
});

test('pedRegEvento: versao 1.02 em tpAmb 2, 1.01 em 1; chave alfanumérica (1.02) aceita e valida no XSD', async () => {
  assert.match(gerarPedidoCancelamento({ ...pedido(), tpAmb: '1' }), /versao="1.01"/);
  // 8 dígitos, tpInsc, CNPJ, 22 dígitos, 4 alfanuméricos e o DV (TSChaveNFSe 1.02)
  const alfa = '31319012' + '2' + '11222333000181' + '1234567890123' + '2612' + '12345' + '04AB' + '5';
  assert.equal(alfa.length, 50);
  const xml = gerarPedidoCancelamento({ ...pedido(), chave: alfa });
  assert.match(xml, new RegExp(`Id="PRE${alfa}101101"`));
  assert.throws(() => gerarPedidoCancelamento({ ...pedido(), chave: alfa.slice(0, 49) + 'A' }), /Chave da NFS-e inválida/);
  // O XSD 1.02 precisa aceitar o formato da chave (a assinatura falta; só o erro de Id/chave importa).
  const erros = await validarEvento(xml, '2');
  assert.deepEqual(erros.filter((e) => /Id|chNFSe|pattern/i.test(e)), [], erros.join('\n'));
});
