import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desenharDACTE, montarDados } from '../../src/cte/dacte.ts';
import { documentoDACTEA5 } from '../../src/cte/dacteA5.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { REF, ref } from './apoio.ts';
import { REF as REF_OS } from '../cteos/apoio.ts';
import { comModal, comTipo } from './dacteApoio.ts';

const CHAVE_NFE = '42210117089484000190550110000091001371413248';
const A5 = { leiaute: 'a5' as const };

/** REF com `n` NF-e (dois documentos por registro), sem docAnt nem veicNovos. */
const comNFe = (n: number, xml = REF) => xml
  .replace(/<infDoc>.*<\/infDoc>/, `<infDoc>${`<infNFe><chave>${CHAVE_NFE}</chave></infNFe>`.repeat(n)}</infDoc>`)
  .replace(/<docAnt>.*<\/docAnt>/, '')
  .replace(/<veicNovos>.*<\/veicNovos>/, '');
/** Sem expedidor e recebedor: sem a banda de redespacho. */
const semRedespacho = (xml: string) => xml.replace(/<exped>.*<\/exped>/, '').replace(/<receb>.*<\/receb>/, '');

const paginas = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length;
const desenho = (xml: string) => JSON.stringify(documentoDACTEA5(montarDados(xml, A5)));

test('DACTE A5: montarDados é o mesmo do A4, com os dados do A5', () => {
  assert.deepEqual(montarDados(REF, A5), montarDados(REF));
  const a5 = montarDados(REF).a5;
  assert.equal(a5.serie, '001');
  assert.equal(a5.tomadorServico, 'OUTROS');
  // 2 NF-e e 2 CT-e anteriores: 2 registros de duas colunas.
  assert.equal(a5.documentos.length, 2);
  assert.deepEqual(a5.documentos[0]![0], { tipo: 'NF-E 000009100', cnpj: '4221 0117 0894 8400 0190 5501 1000 0091 0013 7141 3248', documento: '' });
  assert.equal(a5.documentos[1]![1]?.tipo, 'CT-E');
  assert.deepEqual(a5.observacao, ['Observacao livre', 'ObsCont01: Valor de ObsCont01', 'ObsCont02: Valor de ObsCont02']);
  assert.deepEqual(a5.obsFisco, ['ObsFisco01: Valor de ObsFisco01', 'ObsFisco02: Valor de ObsFisco02']);
  assert.equal(a5.mensagem, 'AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL');
  assert.equal(montarDados(REF.replace('<tpAmb>2</tpAmb>', '<tpAmb>1</tpAmb>')).a5.mensagem, 'CT-E NÃO ENVIADO PARA SEFAZ');
  // toma3 = 0
  assert.equal(montarDados(REF.replace(/<toma4>.*<\/toma4>/, '<toma3><toma>0</toma></toma3>')).a5.tomadorServico, 'REMETENTE');
});

test('DACTE A5: página A5 em paisagem (595 x 420 pt)', async () => {
  const pdf = await desenharDACTE(REF, A5);
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  const caixa = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf.toString('latin1'))!;
  assert.deepEqual([Math.round(Number(caixa[1])), Math.round(Number(caixa[2]))], [595, 420]);
});

test('DACTE A5: 3 registros de documentos por página; as continuações repetem o cabeçalho', async () => {
  // Sem redespacho, 2 registros cabem na 1ª página; o 3º já não cabe e vai, com o cabeçalho, para a 2ª.
  assert.equal(paginas(await desenharDACTE(comNFe(4, semRedespacho(REF)), A5)), 1);
  assert.equal(paginas(await desenharDACTE(comNFe(6, semRedespacho(REF)), A5)), 2);
  // Com redespacho, as observações já passam para a 2ª página, que leva até 3 registros.
  assert.equal(paginas(await desenharDACTE(comNFe(6), A5)), 2);
  assert.equal(paginas(await desenharDACTE(comNFe(7), A5)), 3);
  const d = desenho(comNFe(7));
  assert.equal(d.match(/Documento Auxiliar do Conhecimento/g)?.length, 3);
  for (const folha of ['01/03', '02/03', '03/03']) assert.ok(d.includes(folha), folha);
  assert.equal(d.match(/NF-E 000009100/g)?.length, 7);
});

test('DACTE A5: recusa modelo 67, Simplificado e leiaute desconhecido', () => {
  const recusa = (xml: string, opcoes: object, msg: RegExp) =>
    assert.throws(() => montarDados(xml, opcoes), (e) => e instanceof ErroDFe && e.tipo === 'validacao' && msg.test(e.message));
  recusa(REF_OS, A5, /A5 só existe para o CT-e 57/);
  recusa(ref('CTeSimp-referencia'), A5, /A5 só existe para o CT-e 57/);
  recusa(REF, { leiaute: 'paisagem' }, /leiaute/);
});

test('DACTE A5: complementar e substituto sem recibo e sem documentos', () => {
  for (const tp of ['1', '3'] as const) {
    const d = desenho(comTipo(REF, tp));
    assert.ok(!d.includes('ASSINATURA / CARIMBO'), tp);
    assert.ok(!d.includes('TP DOC.'), tp);
    assert.ok(!d.includes('PRODUTO PREDOMINANTE'), tp);
  }
  const normal = desenho(REF);
  assert.ok(normal.includes('ASSINATURA / CARIMBO'));
  assert.ok(normal.includes('TP DOC.'));
});

test('DACTE A5: aéreo com recibo próprio e banda do modal; rodoviário sem banda', () => {
  const aereo = desenho(comModal('Aereo'));
  assert.ok(aereo.includes('transporte Aéreo.'));
  assert.ok(aereo.includes('INFORMAÇÕES ESPECÍFICAS DO MODAL AÉREO'));
  assert.ok(!aereo.includes('ASSINATURA / CARIMBO'));
  assert.ok(!desenho(REF).includes('MODAL AÉREO'));
  assert.ok(!desenho(comModal('Aquaviario')).includes('MODAL AQUAVIÁRIO'));
});
