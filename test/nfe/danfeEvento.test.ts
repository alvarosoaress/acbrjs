import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desenharPDFEvento, imprimir, montarDadosEvento, eventoDaNota } from '../../src/nfe/danfeEvento.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { gerarEPEC } from '../../src/nfe/epec.ts';
import { gerarManifestacao } from '../../src/nfe/manifestar.ts';
import { CHAVE, ref } from './apoio.ts';

const NFE = ref('NFe-Simples-CST00');
const COND_USO = 'A Carta de Correcao e disciplinada pelo paragrafo 1o-A do art. 7o do Convenio S/N, de 15 de dezembro de 1970 e pode ser ' +
  'utilizada para regularizacao de erro ocorrido na emissao de documento fiscal, desde que o erro nao esteja relacionado com: ' +
  'I - as variaveis que determinam o valor do imposto tais como: base de calculo, aliquota, diferenca de preco, quantidade, valor da ' +
  'operacao ou da prestacao; II - a correcao de dados cadastrais que implique mudanca do remetente ou do destinatario; ' +
  'III - a data de emissao ou de saida.';

const procEvento = (tp: string, det: string, dhReg = '2024-08-15T10:00:00-03:00', chave = CHAVE) =>
  `<procEventoNFe versao="1.00" xmlns="http://www.portalfiscal.inf.br/nfe"><evento versao="1.00"><infEvento Id="ID${tp}${chave}01">` +
  `<cOrgao>35</cOrgao><tpAmb>2</tpAmb><CNPJ>92390477000149</CNPJ><chNFe>${chave}</chNFe><dhEvento>2024-08-15T09:59:00-03:00</dhEvento>` +
  `<tpEvento>${tp}</tpEvento><nSeqEvento>1</nSeqEvento><verEvento>1.00</verEvento><detEvento versao="1.00">${det}</detEvento>` +
  `</infEvento></evento><retEvento versao="1.00"><infEvento><tpAmb>2</tpAmb><verAplic>SP_EVENTOS</verAplic><cOrgao>35</cOrgao>` +
  `<cStat>135</cStat><xMotivo>Evento registrado e vinculado a NF-e</xMotivo><chNFe>${chave}</chNFe><tpEvento>${tp}</tpEvento>` +
  `<nSeqEvento>1</nSeqEvento><dhRegEvento>${dhReg}</dhRegEvento><nProt>135240000000002</nProt></infEvento></retEvento></procEventoNFe>`;

const cancelamento = (dhReg?: string) =>
  procEvento('110111', '<descEvento>Cancelamento</descEvento><nProt>135240000000001</nProt><xJust>Erro na digitacao dos itens</xJust>', dhReg);
const cce = (dhReg?: string) => procEvento('110110',
  `<descEvento>Carta de Correcao</descEvento><xCorrecao>Peso bruto correto: 110,500 kg|Volumes: 3</xCorrecao><xCondUso>${COND_USO}</xCondUso>`, dhReg);
const paginas = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;

test('Evento: cancelamento formatado como o TfrlDANFeEventoRLRetrato', () => {
  const d = montarDadosEvento(cancelamento(), { nfe: NFE });
  assert.equal(d.titulo, 'Cancelamento');
  assert.deepEqual(d.nfe, {
    modelo: '55', serie: '001', numero: '000.000.001', mesAno: '08/24',
    chave: '3524 0892 3904 7700 0149 5500 1000 0000 0119 1943 3380', chaveNumerica: CHAVE,
  });
  assert.deepEqual(d.evento, {
    orgao: '35', ambiente: 'HOMOLOGAÇÃO - SEM VALOR FISCAL', dataHora: '15/08/2024 09:59:00', tipo: '110111',
    descricao: 'Cancelamento', sequencia: '1', versao: '1.00', status: '135 - Evento registrado e vinculado a NF-e',
    protocolo: '135240000000002', registro: '15/08/2024 10:00:00',
  });
  assert.equal(d.justificativa, 'Erro na digitacao dos itens');
  assert.equal(d.condUso, null);
  assert.equal(d.correcao, null);
  assert.equal(d.emitente?.nome, 'RAZAO SOCIAL');
  assert.equal(d.emitente?.documento, '92.390.477/0001-49');
  assert.equal(d.destinatario?.endereco, 'Rua Coronel Aureliano de Camargo, 973');
  // Sem a nota, os quadros do emitente e do destinatário somem.
  assert.equal(montarDadosEvento(cancelamento()).emitente, null);
});

test('Evento: CC-e quebra as condições de uso em ": I" e a correção em "|"', () => {
  const d = montarDadosEvento(cce());
  assert.equal(d.justificativa, null);
  assert.equal(d.condUso?.titulo, 'CONDIÇÕES DE USO');
  assert.match(d.condUso!.texto, /relacionado com:\nI - as variaveis/);
  assert.equal(d.correcao, 'Peso bruto correto: 110,500 kg\nVolumes: 3');
});

test('Evento: evento sem retorno não tem status nem registro; XML que não é evento é recusado', () => {
  const evento = cancelamento().match(/<evento [\s\S]*<\/evento>/)![0];
  const d = montarDadosEvento(evento);
  assert.equal(d.evento.status, '');
  assert.equal(d.evento.registro, '');
  assert.throws(() => montarDadosEvento(NFE), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
});

test('Evento: escolhe como o ACBr, o primeiro da chave da nota ou, sem ele, o primeiro da lista sem a nota', () => {
  const canc = cancelamento();
  const carta = cce();
  const outraChave = procEvento('110111', '<descEvento>Cancelamento</descEvento>', undefined, '1'.repeat(44));
  assert.deepEqual(eventoDaNota([outraChave, carta, canc], CHAVE), { evento: carta, comNFe: true });
  assert.deepEqual(eventoDaNota([canc, carta], CHAVE), { evento: canc, comNFe: true });
  assert.deepEqual(eventoDaNota([outraChave], CHAVE), { evento: outraChave, comNFe: false });
  assert.equal(eventoDaNota([], CHAVE), undefined);
});

test('Evento: gera PDF de uma página; imprimir devolve o DANFE sem evento e o evento quando há', async () => {
  for (const xml of [cancelamento(), cce()]) {
    const pdf = await desenharPDFEvento(xml, { nfe: NFE, sistema: 'Meu sistema' });
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    assert.equal(paginas(pdf), 1);
  }
  const danfe = await imprimir(NFE);
  const evento = await imprimir(NFE, [cancelamento()]);
  // Só o PDF do evento leva o assunto (o título do evento).
  assert.doesNotMatch(danfe.toString('latin1'), /\/Subject/);
  assert.match(evento.toString('latin1'), /\/Subject/);
  assert.equal(paginas(evento), 1);
});

// A nota do EPEC: tpEmis 4 no `ide` e na chave (é a nota certa do evento 110140).
const CHAVE_EPEC = CHAVE.slice(0, 34) + '4' + CHAVE.slice(35);
const NFE_EPEC = NFE.replace('<tpEmis>1</tpEmis>', '<tpEmis>4</tpEmis>').replace(CHAVE, CHAVE_EPEC);

test('Evento: nota de outra chave em `nfe` é recusada', () => {
  for (const xml of [cancelamento(), cce()]) {
    assert.throws(() => montarDadosEvento(xml, { nfe: NFE_EPEC }),
      (e) => e instanceof ErroDFe && e.tipo === 'validacao' && /chaves diferentes/.test(e.message));
  }
});

test('Evento: a nota certa é aceita na CC-e, no cancelamento, no EPEC, na manifestação e por imprimir', async () => {
  for (const xml of [cancelamento(), cce()]) assert.equal(montarDadosEvento(xml, { nfe: NFE }).emitente?.nome, 'RAZAO SOCIAL');
  const epec = gerarEPEC(NFE_EPEC);
  assert.equal(montarDadosEvento(epec, { nfe: NFE_EPEC }).emitente?.nome, 'RAZAO SOCIAL');
  const ciencia = gerarManifestacao({ chave: CHAVE, tpAmb: '2', cnpj: '11222333000181', tipo: '210210' });
  assert.equal(montarDadosEvento(ciencia, { nfe: NFE }).emitente?.nome, 'RAZAO SOCIAL');
  for (const [nfe, evento] of [[NFE, cancelamento()], [NFE, cce()], [NFE_EPEC, epec]] as const) {
    assert.equal((await imprimir(nfe, [evento])).subarray(0, 5).toString(), '%PDF-');
  }
});
