import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { gerarPdf } from '../../src/comum/pdf.ts';
import { formatarChave } from '../../src/comum/pdfDados.ts';
import {
  gerarEventoAlteracaoPagamento, gerarEventoCancelamento, gerarEventoConfirmacaoServico, gerarEventoEncerramento,
  gerarEventoInclusaoCondutor, gerarEventoInclusaoDFe, gerarEventoPagamentoOperacao, type InfPagEvento,
} from '../../src/mdfe/eventos.ts';
import { COLUNAS_DESCRICAO, desenharPDFEvento, documentoEvento, gerarPDFEvento, linhasDaDescricao, montarDadosEvento } from '../../src/mdfe/pdfEvento.ts';
import { chaveDoXML } from '../../src/mdfe/qrcode.ts';
import type { Rodo } from '../../src/mdfe/modelModais.ts';
import { pfxDeTeste, validar } from '../apoio.ts';
import { REF, referencia } from './apoio.ts';

const NS = 'http://www.portalfiscal.inf.br/mdfe';
const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
const CHAVE = chaveDoXML(REF);
const PROT = '135240000000001';
const dhEvento = new Date('2026-12-18T13:00:00Z');
const base = { chave: CHAVE, tpAmb: '2' as const, dhEvento };
const CHAVE_NFE = '35261211444777000161550010000000011876543211';
const PAG: InfPagEvento[] = (referencia().infModal as { rodo: Rodo }).rodo.infANTT!.infPag!.map((p) => {
  const { indAltoDesemp: _, ...resto } = p;
  return resto;
});
const AGORA = new Date('2026-12-24T09:08:07');

/** `procEventoMDFe` com o retorno da SEFAZ fictício. `tp` é o `tpEvento` do retorno. */
const proc = (evento: string, tp: string, cStat = 135, xMotivo = 'Evento registrado e vinculado a MDF-e') =>
  `<procEventoMDFe xmlns="${NS}" versao="3.00">${assinar(evento, 'infEvento', CERT)}<retEventoMDFe versao="3.00"><infEvento Id="ID135240000000099">` +
  `<tpAmb>2</tpAmb><verAplic>RS20230101</verAplic><cOrgao>35</cOrgao><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo><chMDFe>${CHAVE}</chMDFe>` +
  `<tpEvento>${tp}</tpEvento><xEvento>Evento</xEvento><nSeqEvento>1</nSeqEvento><dhRegEvento>2026-12-18T10:00:05-03:00</dhRegEvento>` +
  `<nProt>135240000000099</nProt></infEvento></retEventoMDFe></procEventoMDFe>`;

const EVENTOS = {
  cancelamento: () => proc(gerarEventoCancelamento({ ...base, nProt: PROT, xJust: 'Cancelamento por erro de digitacao' }), '110111'),
  encerramento: () => proc(gerarEventoEncerramento({ ...base, nProt: PROT, cUF: '31', cMun: '3106200', dtEnc: '2026-12-18' }), '110112'),
  condutor: () => proc(gerarEventoInclusaoCondutor({ ...base, condutor: { xNome: 'MARIA DA SILVA', CPF: '11144477735' } }), '110114'),
  inclusaoDFe: () => proc(gerarEventoInclusaoDFe({
    ...base, nProt: PROT, cMunCarrega: '3550308', xMunCarrega: 'SAO PAULO',
    infDoc: [{ cMunDescarga: '2927408', xMunDescarga: 'SALVADOR', chNFe: CHAVE_NFE }, { cMunDescarga: '2910800', xMunDescarga: 'FEIRA DE SANTANA', chNFe: CHAVE_NFE }],
  }), '110115'),
  pagamento: () => proc(gerarEventoPagamentoOperacao({ ...base, nProt: PROT, infViagens: { qtdViagens: 1, nroViagem: 2 }, infPag: PAG }), '110116'),
  confirmacao: () => proc(gerarEventoConfirmacaoServico({ ...base, nProt: PROT }), '110117'),
  alteracao: () => proc(gerarEventoAlteracaoPagamento({ ...base, nProt: PROT, infPag: PAG }), '110118'),
};
const dados = (nome: keyof typeof EVENTOS, opcoes = {}) => montarDadosEvento(EVENTOS[nome](), opcoes, AGORA);
const paginasDoPdf = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length;

test('PDF de evento: os 7 eventos passam no XSD do procEventoMDFe', async () => {
  for (const nome of Object.keys(EVENTOS) as (keyof typeof EVENTOS)[]) {
    assert.deepEqual(await validar(EVENTOS[nome](), 'mdfe/procEventoMDFe_v3.00.xsd'), [], nome);
  }
});

test('PDF de evento: título, quadro do evento e retorno, por tipo', () => {
  const titulos: Record<string, [string, string, string, string]> = {
    cancelamento: ['CANCELAMENTO', 'CANCELAMENTO', 'Não possui valor fiscal, simples representação do Cancelamento indicado abaixo.', 'CONSULTE A AUTENTICIDADE DO CANCELAMENTO NO SITE DA SEFAZ AUTORIZADORA.'],
    encerramento: ['ENCERRAMENTO', 'ENCERRAMENTO', 'Não possui valor fiscal, simples representação do Encerramento indicado abaixo.', 'CONSULTE A AUTENTICIDADE DO ENCERRAMENTO NO SITE DA SEFAZ AUTORIZADORA.'],
    condutor: ['INCLUSÃO DE CONDUTOR', 'INCLUSÃO DE CONDUTOR', 'Não possui valor fiscal, simples representação da Inclusão de Condutor indicada abaixo.', 'CONSULTE A AUTENTICIDADE DA INCLUSÃO DE CONDUTOR NO SITE DA SEFAZ AUTORIZADORA.'],
    inclusaoDFe: ['INCLUSÃO DE DOCUMENTOS FISCAIS ELETRÔNICOS', 'INCLUSÃO DE DF-e', 'Não possui valor fiscal, simples representação da Inclusão de DF-e indicada abaixo.', 'CONSULTE A AUTENTICIDADE DA INCLUSÃO DE DF-e NO SITE DA SEFAZ AUTORIZADORA.'],
    pagamento: ['PAGAMENTO DA OPERAÇÃO DE TRANSPORTE', 'PAGAMENTO DA OPERAÇÃO DE TRANSPORTE', 'Não possui valor fiscal, simples representação do Pagamento da Operação de Transporte indicada abaixo.', 'CONSULTE A AUTENTICIDADE DO PAGAMENTO DA OPERAÇÃO NO SITE DA SEFAZ AUTORIZADORA.'],
    confirmacao: ['CONFIRMAÇÃO DO SERVIÇO DE TRANSPORTE', 'CONFIRMAÇÃO DO SERVIÇO DE TRANSPORTE', 'Não possui valor fiscal, simples representação da Confirmação do Serviço de Transp. indicada abaixo.', 'CONSULTE A AUTENTICIDADE DA CONFIRMAÇÃO DO SERVIÇO DE TRANSPORTE NO SITE DA SEFAZ AUTORIZADORA.'],
    alteracao: ['CANCELAMENTO DO PAGAMENTO DA OPERAÇÃO DE TRANSPORTE', 'CANCELAMENTO DO PAG. DA OPERAÇÃO DE TRANSP.', 'Não possui valor fiscal, simples representação do Cancelamento do Pag. da Operação de Transp. indicada abaixo.', 'CONSULTE A AUTENTICIDADE DO CANCELAMENTO DO PAG. DA OPERAÇÃO NO SITE DA SEFAZ AUTORIZADORA.'],
  };
  for (const [nome, [titulo, curto, linha2, linha3]] of Object.entries(titulos)) {
    const d = dados(nome as keyof typeof EVENTOS);
    assert.deepEqual([d.titulo, d.evento.titulo, d.linha2, d.linha3], [titulo, curto, linha2, linha3], nome);
    assert.equal(d.evento.status, '135 - Evento registrado e vinculado a MDF-e');
    assert.equal(d.evento.protocolo, '135240000000099 18/12/2026 10:00:05');
    assert.equal(d.evento.ambiente, 'HOMOLOGAÇÃO - SEM VALOR FISCAL');
    assert.equal(d.evento.orgao, '35');
    assert.equal(d.evento.sequencia, '1');
    assert.equal(d.evento.emissao, '18/12/2026 10:00:00');
    assert.equal(d.homologacao, true);
  }
  assert.equal(dados('cancelamento').evento.tipo, '110111');
  assert.equal(dados('alteracao').evento.tipo, '110118');
  assert.equal(dados('cancelamento').evento.descricao, 'Cancelamento');
  assert.equal(dados('condutor').evento.descricao, 'Inclusao Condutor');
});

test('PDF de evento: linhas da descrição, com os rótulos do ACBr', () => {
  assert.deepEqual(dados('cancelamento').descricao, [
    `Protocolo do MDFe Cancelado: ${PROT}`, 'Motivo do Cancelamento     : Cancelamento por erro de digitacao',
  ]);
  assert.deepEqual(dados('encerramento').descricao, [
    `Protocolo do MDFe Encerrado: ${PROT}`, 'Data do Encerramento       : 18/12/2026',
    'Código da UF               : 31', 'Código do Município        : 3106200',
  ]);
  assert.deepEqual(dados('condutor').descricao, ['Dados do Motorista', 'CPF : 11144477735', 'Nome: MARIA DA SILVA']);
  assert.deepEqual(dados('inclusaoDFe').descricao, [
    'Chaves das NF-e - Local de Carregamento: SAO PAULO', `${CHAVE_NFE} - SALVADOR`, `${CHAVE_NFE} - FEIRA DE SANTANA`,
  ]);
  assert.deepEqual(dados('pagamento').descricao, [`Protocolo do MDFe Pago: ${PROT}`]);
  assert.deepEqual(dados('alteracao').descricao, [`Protocolo de Alteração do MDFe Pago: ${PROT}`]);
  assert.deepEqual(dados('confirmacao').descricao, [`Protocolo de Confirmação do Serviço: ${PROT}`]);
});

test('PDF de evento: produção sem tarja, eventoMDFe sem retorno com status em branco', () => {
  const xml = gerarEventoCancelamento({ ...base, tpAmb: '1', nProt: PROT, xJust: 'Cancelamento por erro de digitacao' });
  const d = montarDadosEvento(xml, {}, AGORA);
  assert.equal(d.homologacao, false);
  assert.equal(d.evento.ambiente, 'PRODUÇÃO');
  assert.equal(d.evento.status, '');
  assert.equal(d.evento.protocolo, '');
  assert.equal(d.descricao.length, 2);
});

test('PDF de evento: quadros do documento e do emitente só com `mdfe`', () => {
  assert.equal(dados('cancelamento').documento, null);
  assert.equal(dados('cancelamento').emitente, null);
  const prot = `<mdfeProc versao="3.00" xmlns="${NS}">${REF}<protMDFe versao="3.00"><infProt><tpAmb>2</tpAmb><cStat>100</cStat><nProt>1</nProt></infProt></protMDFe></mdfeProc>`;
  for (const mdfe of [REF, prot]) {
    const d = dados('cancelamento', { mdfe });
    assert.equal(d.documento!.modelo, '58');
    assert.equal(d.documento!.serie, '1');
    assert.equal(d.documento!.numero, '000.000.001');
    assert.equal(d.documento!.chave, formatarChave(CHAVE));
    assert.equal(d.documento!.chaveNumerica, CHAVE);
    assert.equal(d.documento!.emissao, '10/12/2026 10:00:00');
    assert.equal(d.emitente!.nome, 'EMPRESA DE TESTE LTDA');
    assert.equal(d.emitente!.documento, '11.222.333/0001-81');
    assert.equal(d.emitente!.endereco, 'RUA DE TESTE, 100');
    assert.equal(d.emitente!.municipio, 'SAO PAULO - SP');
    assert.equal(d.emitente!.ie, '111111111111');
    assert.equal(d.emitente!.cep, '01001-000');
  }
  assert.throws(() => dados('cancelamento', { mdfe: '<CTe><infCte/></CTe>' }), (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao');
});

test('PDF de evento: `mdfe` de outra chave ou de outro modelo lança ErroDFe', () => {
  const outraChave = REF.replace(/Id="MDFe\d{44}"/, `Id="MDFe${'1'.repeat(44)}"`);
  const mod57 = REF.replace('<mod>58</mod>', '<mod>57</mod>');
  for (const mdfe of [outraChave, mod57, `<mdfeProc xmlns="${NS}">${outraChave}</mdfeProc>`]) {
    assert.throws(() => dados('cancelamento', { mdfe }), (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao', mdfe.slice(0, 80));
  }
  assert.ok(dados('cancelamento', { mdfe: REF }).documento, 'a chave certa continua aceita');
});

test('PDF de evento: tpEvento herdado do Object (`constructor`) é recusado', () => {
  const xml = EVENTOS.cancelamento().replaceAll('110111', 'constructor');
  assert.throws(() => montarDadosEvento(xml), (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao');
});

test('PDF de evento: a descrição passa por WinAnsi (≥ vira ?) e a tarja é cinza claro', () => {
  // O gerador já limpa o texto; o ≥ chega por um XML de outra origem.
  const xml = proc(gerarEventoCancelamento({ ...base, nProt: PROT, xJust: 'Valor maior ou igual ZZZ 100 reais no motivo' }), '110111').replace('ZZZ', '≥');
  const json = JSON.stringify(documentoEvento(montarDadosEvento(xml, {}, AGORA)).content);
  assert.ok(!json.includes('≥') && json.includes('igual ? 100'));
  assert.ok(json.includes('#D0D0D0') && !json.includes('#808080'));
});

test('PDF de evento: o rodapé não fica sozinho numa página', async () => {
  const paginas = async (n: number, opcoes = {}) => paginasDoPdf(await gerarPdf(documentoEvento(montarDadosEvento(inclusao(n), opcoes, AGORA))));
  assert.equal(await paginas(59), 1);
  assert.equal(await paginas(136), 2);
  for (const [n, esperado] of [[44, 1], [120, 2], [196, 3]] as const) assert.equal(await paginas(n, { mdfe: REF }), esperado, `${n} chaves com mdfe`);
});

test('PDF de evento: recusa tpEvento fora dos 7 e XML sem infEvento', () => {
  const fisco = EVENTOS.cancelamento().replaceAll('110111', '310112');
  assert.throws(() => montarDadosEvento(fisco), (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao' && /310112/.test(e.message));
  const passagem = EVENTOS.cancelamento().replaceAll('110111', '510620');
  assert.throws(() => montarDadosEvento(passagem), (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao');
  for (const xml of [`<eventoMDFe xmlns="${NS}"><x/></eventoMDFe>`, `<procEventoMDFe xmlns="${NS}"/>`, '<outra/>', '<eventoMDFe']) {
    assert.throws(() => montarDadosEvento(xml), (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao', xml);
  }
});

const chaves = (n: number) => Array.from({ length: n }, (_, i) => ({
  cMunDescarga: '2927408', xMunDescarga: `MUNICIPIO ${i}`, chNFe: CHAVE_NFE,
}));
const inclusao = (n: number) => proc(gerarEventoInclusaoDFe({ ...base, nProt: PROT, cMunCarrega: '3550308', xMunCarrega: 'SAO PAULO', infDoc: chaves(n) }), '110115');

test('PDF de evento: inclusão com 12 chaves tem 13 linhas e 1 página; com 80, 2 páginas', async () => {
  assert.equal(montarDadosEvento(inclusao(12), {}, AGORA).descricao.length, 13);
  assert.equal(paginasDoPdf(await gerarPdf(documentoEvento(montarDadosEvento(inclusao(12), {}, AGORA)))), 1);
  const com80 = montarDadosEvento(inclusao(80), {}, AGORA);
  assert.equal(com80.descricao.length, 81);
  assert.equal(paginasDoPdf(await gerarPdf(documentoEvento(com80))), 2);
  const json = JSON.stringify(documentoEvento(com80).content);
  assert.equal(json.split('MUNICIPIO 79').length - 1, 1, 'a última chave sai no documento');
  // Com o MDF-e (documento e emitente), 80 chaves ainda cabem em 2 páginas.
  assert.equal(paginasDoPdf(await gerarPdf(documentoEvento(montarDadosEvento(inclusao(80), { mdfe: REF }, AGORA)))), 2);
});

test('PDF de evento: texto longo não é cortado (xJust de 255, xNome de 60, xMotivo longo)', () => {
  const xJust = 'Cancelamento porque o motivo desta justificativa e longo '.repeat(6).slice(0, 255);
  const xMotivo = 'Rejeicao: ' + 'motivo longo de rejeicao '.repeat(8).trim();
  const longo = proc(gerarEventoCancelamento({ ...base, nProt: PROT, xJust }), '110111', 539, xMotivo);
  const d = montarDadosEvento(longo, {}, AGORA);
  const linhas = linhasDaDescricao(d.descricao);
  assert.ok(linhas.length >= 4, 'o xJust quebra em linhas');
  assert.ok(linhas.every((l) => l.length <= COLUNAS_DESCRICAO), 'nenhuma linha passa das 110 colunas do memo');
  assert.equal(linhas.slice(1).join(' '), d.descricao[1], 'o texto da justificativa fica inteiro');
  const json = JSON.stringify(documentoEvento(d).content);
  for (const palavra of xJust.split(' ').filter(Boolean)) assert.ok(json.includes(palavra), palavra);
  assert.ok(json.includes(xMotivo.split(' ').at(-1)!), 'o xMotivo longo vai inteiro para o PDF');
  const condutor = proc(gerarEventoInclusaoCondutor({ ...base, condutor: { xNome: 'N'.repeat(60), CPF: '11144477735' } }), '110114');
  assert.ok(JSON.stringify(documentoEvento(montarDadosEvento(condutor, {}, AGORA)).content).includes('N'.repeat(60)));
});

test('PDF de evento: rodapé com data da impressão e sistema', () => {
  const d = dados('cancelamento', {});
  assert.equal(d.impressao, 'DATA E HORA DA IMPRESSÃO: 24/12/2026 09:08:07');
  assert.equal(d.sistema, '');
  assert.equal(dados('cancelamento', { sistema: 'Sistema de teste' }).sistema, 'Sistema de teste');
  const def = documentoEvento(dados('cancelamento', { sistema: 'Sistema de teste' }));
  const rodape = JSON.stringify(def.footer(1, 1, { height: 841.89 }));
  assert.ok(rodape.includes('Sistema de teste') && rodape.includes('DATA E HORA DA IMPRESSÃO'));
});

test('PDF de evento: gerarPDFEvento (thread) e desenharPDFEvento devolvem %PDF-', async () => {
  for (const nome of Object.keys(EVENTOS) as (keyof typeof EVENTOS)[]) {
    const pdf = await desenharPDFEvento(EVENTOS[nome](), { mdfe: REF });
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-', nome);
  }
  const thread = await gerarPDFEvento(EVENTOS.encerramento(), { sistema: 'Sistema de teste' });
  assert.equal(thread.subarray(0, 5).toString(), '%PDF-');
  await assert.rejects(gerarPDFEvento('<x/>'), (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao');
});

test('PDF de evento: grava os PDF em saida/ para conferir no olho', async () => {
  const pasta = new URL('../../saida/', import.meta.url);
  mkdirSync(pasta, { recursive: true });
  const nomes: Record<string, keyof typeof EVENTOS> = {
    cancelamento: 'cancelamento', encerramento: 'encerramento', condutor: 'condutor', 'inclusao-dfe': 'inclusaoDFe',
    pagamento: 'pagamento', confirmacao: 'confirmacao', 'alteracao-pagamento': 'alteracao',
  };
  for (const [arquivo, nome] of Object.entries(nomes)) {
    writeFileSync(new URL(`evento-mdfe-${arquivo}.pdf`, pasta), await gerarPDFEvento(EVENTOS[nome](), { mdfe: REF, sistema: 'Sistema de teste' }));
  }
  writeFileSync(new URL('evento-mdfe-inclusao-dfe-80chaves.pdf', pasta), await gerarPDFEvento(inclusao(80), { mdfe: REF }));
  const longo = proc(gerarEventoCancelamento({ ...base, nProt: PROT, xJust: 'Cancelamento porque o motivo desta justificativa e longo '.repeat(6).slice(0, 255) }), '110111');
  writeFileSync(new URL('evento-mdfe-cancelamento-xjust-longo.pdf', pasta), await gerarPDFEvento(longo, { mdfe: REF }));
  const rejeitado = proc(gerarEventoCancelamento({ ...base, nProt: PROT, xJust: 'Cancelamento por erro de digitacao' }), '110111', 539,
    ('Rejeicao: Duplicidade de evento, com diferenca na chave de acesso informada no pedido. ' .repeat(4)).slice(0, 255));
  writeFileSync(new URL('evento-mdfe-xmotivo-longo.pdf', pasta), await gerarPDFEvento(rejeitado, { mdfe: REF }));
});
