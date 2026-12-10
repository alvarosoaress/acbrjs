import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SignedXml } from 'xml-crypto';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { cancelar, gerarCancelamento } from '../../src/nfe/cancelar.ts';
import { gerarCCe } from '../../src/nfe/cce.ts';
import { consultar, gerarConsSitNFe, lerConsulta } from '../../src/nfe/consultar.ts';
import { gerarEvento, lerRetornoEvento } from '../../src/nfe/evento.ts';
import { ambiente, pfxDeTeste, reservada, validar } from '../apoio.ts';
import { CHAVE, restaurarSefaz, retEnvEvento as retEvento, simularSefaz, validarEvento } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
const ciencia = (nSeqEvento = 1) => gerarEvento({
  chave: CHAVE, tpAmb: '2', tpEvento: '210210', nSeqEvento, det: '<descEvento>Ciencia da Operacao</descEvento>',
  dhEvento: new Date('2026-11-12T13:00:00Z'),
});

test('Id do evento tem 54 caracteres e termina com nSeqEvento em 2 dígitos', () => {
  const id = ciencia(3).match(/Id="([^"]+)"/)![1]!;
  assert.equal(id.length, 54);
  assert.equal(id, `ID210210${CHAVE}03`);
  // Sem cOrgao e sem cnpj: UF e CNPJ da chave.
  assert.match(ciencia(), new RegExp(`<cOrgao>35</cOrgao><tpAmb>2</tpAmb><CNPJ>${CHAVE.slice(6, 20)}</CNPJ>`));
  assert.match(ciencia(), /<dhEvento>2026-11-12T10:00:00-03:00<\/dhEvento>/);
});

test('assinatura do evento é verificável', () => {
  const xml = assinar(ciencia(), 'infEvento', CERT);
  const verificar = (doc: string) => {
    const sig = new SignedXml({ publicCert: CERT.certPEM });
    sig.loadSignature(doc.match(/<Signature.*<\/Signature>/)![0]);
    return sig.checkSignature(doc);
  };
  assert.equal(verificar(xml), true);
  assert.equal(verificar(xml.replace('<nSeqEvento>1<', '<nSeqEvento>2<')), false);
});

test('retorno 128 + 135 monta o procEventoNFe, que passa no XSD', async () => {
  const xmlEvento = assinar(ciencia(), 'infEvento', CERT);
  const r = lerRetornoEvento(retEvento(135, 'Evento registrado e vinculado a NF-e'), xmlEvento);
  assert.deepEqual([r.sucesso, r.cStat, r.nProt], [true, 135, '891260000000001']);
  assert.deepEqual(await validarEvento(r.xmlProc!, 'procConfRecebtoNFe_v1.00.xsd'), []);
});

test('rejeição e duplicidade voltam no resultado, sem exceção', () => {
  const xmlEvento = assinar(ciencia(), 'infEvento', CERT);
  const r = lerRetornoEvento(retEvento(573, 'Rejeicao: Duplicidade de evento'), xmlEvento);
  assert.deepEqual([r.sucesso, r.cStat, r.xMotivo, r.xmlProc], [false, 573, 'Rejeicao: Duplicidade de evento', undefined]);
  // Lote rejeitado, sem retEvento: vale o cStat do lote.
  const lote = lerRetornoEvento('<retEnvEvento><cStat>489</cStat><xMotivo>Rejeicao: CNPJ invalido</xMotivo></retEnvEvento>', xmlEvento);
  assert.deepEqual([lote.sucesso, lote.cStat, lote.nProt], [false, 489, undefined]);
});

// --- Parte 09: cancelamento, carta de correção e consulta. ---

const NS = 'xmlns="http://www.portalfiscal.inf.br/nfe"';
const envEvento = (xml: string) => `<envEvento ${NS} versao="1.00"><idLote>1</idLote>${xml}</envEvento>`;
const detEvento = (xml: string) => xml.match(/<detEvento.*<\/detEvento>/)![0].replace('<detEvento', `<detEvento ${NS}`);
const dhEvento = new Date('2026-11-12T13:00:00Z');
const cancelamento = () => gerarCancelamento({
  chave: CHAVE, tpAmb: '2', nProt: '135240000000001', xJust: 'Nota emitida com erro de digitação', dhEvento,
});
const cce = () => gerarCCe({ chave: CHAVE, tpAmb: '2', nSeqEvento: 2, xCorrecao: 'Endereço de entrega: Rua & Cia, 10', dhEvento });
/** O `retEnvEvento` de exemplo, trocado para o evento dado. */
const retEventoDe = (tpEvento: string, xEvento: string) =>
  retEvento(135, 'Evento registrado e vinculado a NF-e').replace('210210', tpEvento).replace('Ciencia da Operacao', xEvento);

test('cancelamento assinado passa no XSD do envEvento e do detEvento', async () => {
  const xml = assinar(cancelamento(), 'infEvento', CERT);
  assert.match(xml, new RegExp(`Id="ID110111${CHAVE}01"`));
  assert.match(xml, /<detEvento versao="1.00"><descEvento>Cancelamento<\/descEvento><nProt>135240000000001<\/nProt><xJust>Nota emitida com erro de digitacao<\/xJust><\/detEvento>/);
  assert.deepEqual(await validar(envEvento(xml), 'nfe/envEventoCancNFe_v1.00.xsd'), []);
  assert.deepEqual(await validar(detEvento(xml), 'nfe/e110111_v1.00.xsd'), []);
  const r = lerRetornoEvento(retEventoDe('110111', 'Cancelamento registrado'), xml);
  assert.equal(r.sucesso, true);
  assert.deepEqual(await validar(r.xmlProc!, 'nfe/procEventoCancNFe_v1.00.xsd'), []);
});

test('carta de correção assinada passa no XSD do envEvento e do detEvento', async () => {
  const xml = assinar(cce(), 'infEvento', CERT);
  assert.match(xml, new RegExp(`Id="ID110110${CHAVE}02"`));
  assert.match(xml, /<xCorrecao>Endereco de entrega: Rua &amp; Cia, 10<\/xCorrecao><xCondUso>A Carta de Correcao e disciplinada/);
  assert.deepEqual(await validarEvento(envEvento(xml), 'envCCe_v1.00.xsd'), []);
  assert.deepEqual(await validar(detEvento(xml), 'nfe/e110110_v1.00.xsd'), []);
  const r = lerRetornoEvento(retEventoDe('110110', 'Carta de Correcao registrada'), xml);
  assert.deepEqual(await validarEvento(r.xmlProc!, 'procCCeNFe_v1.00.xsd'), []);
});

test('cancelamento e carta de correção recusam texto fora do tamanho', () => {
  assert.throws(() => gerarCancelamento({ chave: CHAVE, tpAmb: '2', nProt: '135240000000001', xJust: 'curta' }), ErroDFe);
  assert.throws(() => gerarCancelamento({ chave: CHAVE, tpAmb: '2', nProt: '123', xJust: 'Nota emitida com erro' }), ErroDFe);
  assert.throws(() => gerarCCe({ chave: CHAVE, tpAmb: '2', nSeqEvento: 1, xCorrecao: 'curta' }), ErroDFe);
});

test('cancelar envia o envEvento à UF da chave', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefaz(retEventoDe('110111', 'Cancelamento registrado'));
  const r = await cancelar({ chave: CHAVE, tpAmb: '2', nProt: '135240000000001', xJust: 'Nota emitida com erro de digitacao' }, CERT);
  assert.deepEqual([r.sucesso, r.nProt], [true, '891260000000001']);
  assert.match(pedidos[0]!.url, /fazenda\.sp\.gov\.br/i);
  assert.match(pedidos[0]!.soapAction, /NFeRecepcaoEvento4\/nfeRecepcaoEvento"$/);
  assert.deepEqual(await validar(pedidos[0]!.corpo.match(/<envEvento.*<\/envEvento>/)![0], 'nfe/envEventoCancNFe_v1.00.xsd'), []);
});

test('consSitNFe passa no XSD; lerConsulta separa protNFe e eventos', async () => {
  assert.deepEqual(await validar(gerarConsSitNFe(CHAVE, '2'), 'nfe/consSitNFe_v4.00.xsd'), []);
  const prot = `<protNFe versao="4.00"><infProt><tpAmb>2</tpAmb><verAplic>SP</verAplic><chNFe>${CHAVE}</chNFe>` +
    '<dhRecbto>2026-11-12T10:00:00-03:00</dhRecbto><nProt>135260000000001</nProt><digVal>abc=</digVal><cStat>100</cStat>' +
    '<xMotivo>Autorizado o uso da NF-e</xMotivo></infProt></protNFe>';
  const proc = `<procEventoNFe versao="1.00" ${NS}><evento/><retEvento/></procEventoNFe>`;
  const c = lerConsulta(
    `<retConsSitNFe ${NS} versao="4.00"><tpAmb>2</tpAmb><verAplic>SP</verAplic><cStat>101</cStat>` +
    `<xMotivo>Cancelamento de NF-e homologado</xMotivo><cUF>35</cUF><dhRecbto>2026-11-12T11:00:00-03:00</dhRecbto>` +
    `<chNFe>${CHAVE}</chNFe>${prot}${proc}</retConsSitNFe>`,
  );
  assert.deepEqual([c.cStat, c.nProt, c.protNFe, c.eventos], [101, '135260000000001', prot, [proc]]);
});

/** Testes reais: a chave tem de ser de série 888 (regra do certificado de testes). Variáveis: CTE_PFX, CTE_PFX_SENHA. */
const serie888 = (chave: string) => assert.equal(chave.slice(22, 25), '888', 'só série 888 com o certificado de testes');
const certReal = () => lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);

test('consulta NF-e real em homologação', { skip: !process.env.NFE_CHAVE || !process.env.CTE_PFX }, async () => {
  const chave = process.env.NFE_CHAVE!;
  serie888(chave);
  const c = await consultar(chave, ambiente('NFE'), certReal());
  console.log(`${chave}: ${c.cStat} ${c.xMotivo} ${c.nProt ?? ''} eventos ${c.eventos.length}`);
  assert.ok([100, 101, 150, 151].includes(c.cStat), c.xml);
});

test('cancela NF-e real em homologação', { skip: process.env.NFE_CANCELAR !== '1' }, async () => {
  const chave = process.env.NFE_CHAVE!;
  serie888(chave);
  assert.ok(!reservada(chave), 'nota reservada em saida/reservadas.txt');
  const r = await cancelar({ chave, tpAmb: ambiente('NFE'), nProt: process.env.NFE_NPROT!, xJust: 'Teste de cancelamento do acbrjs' }, certReal());
  console.log(`${chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.sucesso) console.log(r.xmlRetorno);
  assert.equal(r.sucesso, true);
  assert.deepEqual(await validar(r.xmlProc!, 'nfe/procEventoCancNFe_v1.00.xsd'), []);
});
