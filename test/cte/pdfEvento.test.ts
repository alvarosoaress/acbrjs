import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desenharPDFEvento, montarDadosEvento } from '../../src/cte/pdfEvento.ts';
import { gerarPDFEvento } from '../../src/cte/index.ts';
import * as cteos from '../../src/cte/os/index.ts';
import { gerarEventoCancelamento } from '../../src/cte/cancelar.ts';
import { gerarEventoCCe } from '../../src/cte/cce.ts';
import { gerarEPEC } from '../../src/cte/epec.ts';
import {
  gerarEventoCancelamentoComprovante, gerarEventoCancelamentoInsucesso, gerarEventoComprovanteEntrega, gerarEventoInsucessoEntrega,
} from '../../src/cte/entrega.ts';
import { gerarEventoGTV, gerarEventoRegistroMultimodal, gerarEventoVinculacaoPagamento } from '../../src/cte/eventosEmitente.ts';
import { gerarEventoApropriacaoCredito, gerarEventoCancelamentoDesacordo, gerarEventoDesacordo } from '../../src/cte/eventosTomador.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { REF } from './apoio.ts';
import { REF as REF_OS } from '../cteos/apoio.ts';

const NS = 'http://www.portalfiscal.inf.br/cte';
// Chaves dos XML de referência do ACBr (dados fictícios).
const CHAVE = '35240118760500000000570010000000011121942170';
const CHAVE_OS = '35240118760500000000670010000000011434778690';
const PROT = '135240000000001';
const dhEvento = new Date('2024-01-15T10:00:00-03:00');
const base = { chave: CHAVE, tpAmb: '2' as const, dhEvento };

/** `procEventoCTe` com um retorno da SEFAZ fictício. */
const proc = (evento: string, cStat = 135, xMotivo = 'Evento registrado e vinculado a CT-e') =>
  `<procEventoCTe xmlns="${NS}" versao="4.00">${evento}<retEventoCTe versao="4.00"><infEvento><tpAmb>2</tpAmb><verAplic>W</verAplic>` +
  `<cOrgao>35</cOrgao><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo><chCTe>${CHAVE}</chCTe><tpEvento>110111</tpEvento>` +
  `<nSeqEvento>1</nSeqEvento><dhRegEvento>2024-01-15T10:00:05-03:00</dhRegEvento><nProt>135240000000099</nProt></infEvento></retEventoCTe></procEventoCTe>`;

// O CT-e do EPEC tem tpEmis 4 também na chave; é ele o `cte` certo do evento.
const REF_EPEC = REF.replace('<tpEmis>1</tpEmis>', '<tpEmis>4</tpEmis>').replace(CHAVE, CHAVE.slice(0, 34) + '4' + CHAVE.slice(35));
const HASH = 'AAAAAAAAAAAAAAAAAAAAAAAAAAA=';
const EVENTOS = {
  cce: () => gerarEventoCCe({
    ...base, nSeqEvento: 1,
    correcoes: [{ grupoAlterado: 'ide', campoAlterado: 'natOp', valorAlterado: 'PRESTACAO DE SERVICO' }, { grupoAlterado: 'compl', campoAlterado: 'xObs', valorAlterado: 'Nova obs', nroItemAlterado: 2 }],
  }),
  cancelamento: () => gerarEventoCancelamento({ ...base, nProt: PROT, xJust: 'Cancelamento por erro de digitacao' }),
  epec: () => gerarEPEC(REF_EPEC,
    { xJust: 'Problemas tecnicos na SEFAZ autorizadora', dhEvento }),
  multimodal: () => gerarEventoRegistroMultimodal({ ...base, xRegistro: 'Registro do multimodal de teste', nDoc: '123' }),
  desacordo: () => gerarEventoDesacordo({ ...base, autor: '11222333000181', xObs: 'Servico prestado em desacordo' }),
  cancDesacordo: () => gerarEventoCancelamentoDesacordo({ ...base, autor: '11222333000181', nProtEvPrestDes: '135240000000077' }),
  gtv: () => gerarEventoGTV({
    ...base,
    infGTV: [{
      nDoc: '1234', id: 'ID99', dEmi: '2024-01-15', nDV: '1', qCarga: 2, infEspecie: [{ tpEspecie: '1', vEspecie: 10 }],
      rem: { CNPJ: '11222333000181', UF: 'SP', xNome: 'Remetente' }, dest: { CNPJ: '11444777000161', UF: 'SP', xNome: 'Destinatario' },
    }],
  }),
  comprovante: () => gerarEventoComprovanteEntrega({
    ...base, nProt: PROT, dhEntrega: dhEvento, nDoc: '12345678', xNome: 'Recebedor de teste', latitude: -19.5, longitude: -42.25,
    hashEntrega: HASH, dhHashEntrega: dhEvento,
  }),
  cancComprovante: () => gerarEventoCancelamentoComprovante({ ...base, nProt: PROT, nProtCE: '135240000000055' }),
  insucesso: () => gerarEventoInsucessoEntrega({
    ...base, nProt: PROT, dhTentativaEntrega: dhEvento, nTentativa: 2, tpMotivo: '2', latitude: -19.5, longitude: -42.25,
  }),
  insucessoOutro: () => gerarEventoInsucessoEntrega({
    ...base, nProt: PROT, dhTentativaEntrega: dhEvento, tpMotivo: '4', xJustMotivo: 'Portaria fechada no horario',
  }),
  cancInsucesso: () => gerarEventoCancelamentoInsucesso({ ...base, nProt: PROT, nProtIE: '135240000000066' }),
};

const dados = (nome: keyof typeof EVENTOS, cte?: string) => montarDadosEvento(proc(EVENTOS[nome]()), cte ? { cte } : {});

test('PDF de evento: título e condições da CC-e, com as correções', () => {
  const d = dados('cce');
  assert.equal(d.titulo, 'CARTA DE CORREÇÃO ELETRÔNICA');
  assert.equal(d.evento.titulo, 'CARTA DE CORREÇÃO ELETRÔNICA');
  assert.equal(d.condicoes.titulo, 'CONDIÇÕES DE USO');
  assert.equal(d.condicoes.linhas.length, 5);
  assert.match(d.condicoes.linhas[0]!, /^A Carta de Correção e disciplinada pelo Art. 58-B/);
  assert.equal(d.condicoes.linhas[4], 'III - a data de emissão ou de saída.');
  assert.deepEqual(d.correcoes, {
    item: ['0', '2'], grupo: ['ide', 'compl'], campo: ['natOp', 'xObs'], valor: ['PRESTACAO DE SERVICO', 'Nova obs'],
  });
  assert.equal(d.evento.ambiente, 'HOMOLOGAÇÃO - SEM VALOR FISCAL');
  assert.equal(d.evento.tipo, '110110');
  assert.equal(d.evento.sequencia, '1');
  assert.equal(d.evento.emissao, '15/01/2024 10:00:00');
  assert.equal(d.evento.status, '135 - Evento registrado e vinculado a CT-e');
  assert.equal(d.evento.protocolo, '135240000000099 15/01/2024 10:00:05');
  assert.equal(d.homologacao, true);
});

test('PDF de evento: condições de cada tipo', () => {
  const linhas = (nome: keyof typeof EVENTOS) => dados(nome).condicoes.linhas;
  assert.deepEqual(linhas('cancelamento'), [
    `Protocolo do CTe Cancelado: ${PROT}`,
    'Motivo do Cancelamento    : Cancelamento por erro de digitacao',
    `Chave do CTe Cancelado    : ${CHAVE}`,
  ]);
  assert.equal(dados('cancelamento').titulo, 'CANCELAMENTO');
  const epec = dados('epec');
  assert.equal(epec.titulo, 'EVENTO PRÉVIO DE EMISSÃO EM CONTINGÊNCIA - EPEC');
  assert.equal(epec.evento.titulo, 'EVENTO PRÉVIO DE EMISSÃO EM CONTINGÊNCIA');
  assert.deepEqual(epec.condicoes.linhas, [
    'Motivo do EPEC     : Problemas tecnicos na SEFAZ autorizadora',
    'Valor do ICMS      : 7,00',
    'Valor da Prestação : 100,00',
    'Valor da Carga     : 5000,00',
    'UF de inicio/fim da prestação: MG / BA',
  ]);
  assert.deepEqual(linhas('multimodal'), ['Registro : Registro do multimodal de teste', 'Documento: 123']);
  assert.equal(dados('desacordo').condicoes.titulo, 'JUSTIFICATIVA');
  assert.deepEqual(linhas('desacordo'), ['Servico prestado em desacordo']);
  assert.equal(dados('cancDesacordo').titulo, 'CANCELAMENTO PRESTAÇÃO DE SERVIÇO EM DESACORDO');
  assert.deepEqual(linhas('cancDesacordo'), ['Protocolo do Evento de Prestação Cancelado: 135240000000077']);
  assert.equal(dados('gtv').condicoes.titulo, 'INFORMAÇÕES DO GTV');
  assert.deepEqual(linhas('gtv'), ['Documento    : 1234', 'Identificador: ID99']);
  assert.equal(dados('comprovante').titulo, 'COMPROVANTE DE ENTREGA');
  assert.deepEqual(linhas('comprovante'), ['Documento: 12345678', 'Nome     : Recebedor de teste', 'Latitude : -19,500000', 'Longitude: -42,250000']);
  assert.deepEqual(linhas('cancComprovante'), ['Protocolo do Evento de Cancelamento: 135240000000055']);
  assert.equal(dados('insucesso').titulo, 'INSUCESSO NA ENTREGA');
  assert.deepEqual(linhas('insucesso'), [
    `Protocolo: ${PROT}`, 'Data/Hora: 15/01/2024 10:00:00', 'Tentativa: 2', 'Latitude : -19,500000', 'Longitude: -42,250000', 'Motivo   : Recusa',
  ]);
  assert.equal(linhas('insucessoOutro').at(-1), 'Motivo   : Portaria fechada no horario');
  assert.equal(dados('cancInsucesso').titulo, 'CANCELAMENTO DO INSUCESSO NA ENTREGA');
  assert.deepEqual(linhas('cancInsucesso'), ['Protocolo do Evento de Cancelamento: 135240000000066']);
  // Só a CC-e tem o quadro de correções.
  assert.equal(dados('cancelamento').correcoes, null);
});

test('PDF de evento: documento, emitente e tomador só com o CT-e', () => {
  assert.equal(dados('cancelamento').documento, null);
  assert.equal(dados('cancelamento').emitente, null);
  assert.equal(dados('cancelamento').tomador, null);
  const d = dados('cancelamento', REF);
  assert.deepEqual(d.documento, {
    modelo: '57', serie: '1', numero: '000.000.001', emissao: '12/01/2024 17:23:09',
    chave: '3524 0118 7605 0000 0000 5700 1000 0000 0111 2194 2170', chaveNumerica: CHAVE,
  });
  assert.equal(d.emitente?.nome, 'RAZAO SOCIAL DE TESTE');
  assert.equal(d.emitente?.endereco, 'Logradouro, 1');
  assert.equal(d.emitente?.municipio, 'TATUI - SP');
  // toma4 no 57
  assert.equal(d.tomador?.nome, 'ACOUGUE E SUPERMERCADO SOUZA LTDA');
  assert.equal(d.tomador?.documento, '10.242.141/0001-74');
  // toma3 = 0: o remetente
  const toma3 = REF.replace(/<toma4>.*<\/toma4>/, '<toma3><toma>0</toma></toma3>');
  assert.equal(montarDadosEvento(proc(EVENTOS.cancelamento()), { cte: toma3 }).tomador?.documento, '05.481.336/0001-37');
});

test('PDF de evento: tipos sem leiaute no ACBr e XML sem infEvento são recusados', () => {
  const recusa = (xml: string) => assert.throws(() => montarDadosEvento(xml), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
  recusa(proc(gerarEventoVinculacaoPagamento({
    ...base, nProt: PROT, pgto: { nPag: 1, idTransacao: 'TX1', tpMeioPgto: '01', CNPJReceb: '11222333000181', CNPJBasePSP: '11444777' },
  })));
  recusa(proc(gerarEventoApropriacaoCredito({ ...base, autor: '11222333000181', vBCCredPres: 100, cCredPres: '01' })));
  recusa('<procEventoCTe><eventoCTe/></procEventoCTe>');
  recusa('<CTe/>');
});

test('PDF de evento: aceita o eventoCTe sem retorno', () => {
  const d = montarDadosEvento(EVENTOS.cancelamento());
  assert.equal(d.evento.status, '');
  assert.equal(d.evento.protocolo, '');
});

test('PDF de evento: um PDF por tipo, na worker thread', async () => {
  for (const nome of Object.keys(EVENTOS) as (keyof typeof EVENTOS)[]) {
    const pdf = await desenharPDFEvento(proc(EVENTOS[nome]()), { cte: nome === 'epec' ? REF_EPEC : REF, sistema: 'Sistema de teste' });
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-', nome);
  }
  assert.equal((await gerarPDFEvento(proc(EVENTOS.cce()))).subarray(0, 5).toString(), '%PDF-');
});

test('PDF de evento do CT-e OS sai de acbrjs/cteos, com o tomador do toma', async () => {
  const evento = proc(gerarEventoCancelamento({ chave: CHAVE_OS, tpAmb: '2', nProt: PROT, xJust: 'Cancelamento por erro de digitacao', dhEvento }));
  const d = montarDadosEvento(evento, { cte: REF_OS });
  assert.equal(d.documento?.modelo, '67');
  assert.equal(d.tomador?.nome, 'ACOUGUE E SUPERMERCADO SOUZA LTDA');
  assert.equal(d.tomador?.fone, '5555-7777');
  assert.equal((await cteos.gerarPDFEvento(evento, { cte: REF_OS })).subarray(0, 5).toString(), '%PDF-');
});

test('PDF de evento: CT-e de outra chave é recusado, no 57 e no OS', () => {
  const recusa = (evento: string, cte: string) => assert.throws(() => montarDadosEvento(evento, { cte }),
    (e) => e instanceof ErroDFe && e.tipo === 'validacao' && /chaves diferentes/.test(e.message));
  const cancOS = gerarEventoCancelamento({ chave: CHAVE_OS, tpAmb: '2', nProt: PROT, xJust: 'Cancelamento por erro de digitacao', dhEvento });
  recusa(proc(EVENTOS.cancelamento()), REF.replace(CHAVE, CHAVE.slice(0, 43) + '9'));
  recusa(proc(cancOS), REF_OS.replace(CHAVE_OS, CHAVE_OS.slice(0, 43) + '9'));
  // 57 com o XML do OS e vice-versa.
  recusa(proc(EVENTOS.cancelamento()), REF_OS);
  recusa(proc(cancOS), REF);
});

test('PDF de evento: sem chCTe no evento não há o que comparar', () => {
  const semChave = EVENTOS.cancelamento().replace(`<chCTe>${CHAVE}</chCTe>`, '');
  assert.equal(montarDadosEvento(semChave, { cte: REF_OS }).documento?.modelo, '67');
});
