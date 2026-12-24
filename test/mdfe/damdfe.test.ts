import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ErroDFe } from '../../src/comum/erros.ts';
import { gerarPdf } from '../../src/comum/pdf.ts';
import { formatarChave } from '../../src/comum/pdfDados.ts';
import {
  ALTURA_UTIL, LINHA, LIVRE_DEMAIS, LIVRE_PRIMEIRA, desenharDAMDFE, gerarDAMDFE, montarDados, paginarDocumentos,
} from '../../src/mdfe/damdfe.ts';
import { documentoDAMDFE } from '../../src/mdfe/damdfeLayout.ts';
import { chaveDoXML } from '../../src/mdfe/qrcode.ts';
import { REF } from './apoio.ts';

/** `mdfeProc` com um `protMDFe` fictício; sem `cStat`, o MDF-e puro. */
const proc = (xml: string, cStat = 100, nProt = '135260000000001', xMotivo = 'Autorizado o uso do MDF-e') =>
  `<mdfeProc versao="3.00" xmlns="http://www.portalfiscal.inf.br/mdfe">${xml}<protMDFe versao="3.00"><infProt><tpAmb>2</tpAmb>` +
  `<chMDFe>${chaveDoXML(xml)}</chMDFe><dhRecbto>2026-12-10T10:05:00-03:00</dhRecbto><nProt>${nProt}</nProt>` +
  `<cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></infProt></protMDFe></mdfeProc>`;

const CHAVE_CTE = '35261211222333000181570010000001011000001017';

/** REF com `n` CT-e em um município só. */
const comDocumentos = (n: number) => REF.replace(/<infDoc>.*<\/infDoc>/,
  '<infDoc><infMunDescarga><cMunDescarga>2927408</cMunDescarga><xMunDescarga>SALVADOR</xMunDescarga>' +
  `${`<infCTe><chCTe>${CHAVE_CTE}</chCTe></infCTe>`.repeat(n)}</infMunDescarga></infDoc>`);

const paginasDoPdf = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length;
const lido = (xml: string, tag: string) => xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))![1]!;
const doc = (n: number, municipio = 0) => Array.from({ length: n }, (_, i) => `CT-e          ${i}` + ` m${municipio}`);
const tamanhos = (paginas: { texto: string }[][]) => paginas.map((p) => p.length);

test('DAMDFE: modelo formatado a partir do REF', () => {
  const d = montarDados(proc(REF));
  const chave = chaveDoXML(REF);
  assert.equal(d.ide.chave, formatarChave(chave));
  assert.equal(d.ide.chaveNumerica, chave);
  assert.equal(d.ide.modelo, '58');
  assert.equal(d.ide.serie, '00' + lido(REF, 'serie'));
  assert.equal(d.ide.numero, '000.000.00' + lido(REF, 'nMDF'));
  assert.equal(d.ide.emissao, '10/12/2026 10:00:00');
  assert.equal(d.ide.ufCarrega, lido(REF, 'UFIni'));
  assert.equal(d.ide.ufDescarrega, lido(REF, 'UFFim'));
  assert.equal(d.ide.modal, 'MODAL RODOVIÁRIO DE CARGA');
  assert.equal(d.totais.qCTe, lido(REF, 'qCTe'));
  assert.equal(d.totais.rotuloNFe, 'QTDE NF-e');
  assert.equal(d.totais.qNFe, '0');
  assert.equal(d.totais.rotuloPeso, 'PESO TOTAL (Ton)');
  assert.equal(d.totais.peso, lido(REF, 'qCarga').replace('.', ','));
  assert.deepEqual(d.rodo.placas, ['ABC-1234 - SP', 'XYZ-4567 - SP']);
  assert.deepEqual(d.rodo.rntrc, [lido(REF, 'RNTRC'), lido(REF, 'RNTRC')]);
  assert.deepEqual(d.rodo.condutores, ['JOAO']);
  assert.deepEqual(d.rodo.cpf, ['111.444.777-35']);
  assert.deepEqual(d.rodo.vale, [{ responsavel: '11.222.333/0001-81', fornecedor: '11.222.333/0001-81', comprovante: '789' }]);
  assert.equal(d.rodo.respSeguro, 'EMITENTE');
  assert.deepEqual(d.rodo.seguradoras, ['Nome da Seguradora', 'Nome da Seguradora']);
  assert.deepEqual(d.rodo.apolices, ['1234', '5678']);
  assert.equal(d.emitente.nome, 'EMPRESA DE TESTE LTDA');
  assert.deepEqual(d.emitente.linhas, [
    'RUA DE TESTE, CENTRO, 100', 'SALA 1', 'SAO PAULO - SP   CEP: 01001-000',
    'CNPJ: 11.222.333/0001-81   IE: 111111111111', 'TEL.: (11)3333-4444',
  ]);
  assert.deepEqual(d.observacao, ['Empresa optante pelo Simples Nacional.; Caminhao VW.']);
  // Municípios: 2 CT-e em SALVADOR e 1 em FEIRA DE SANTANA, na ordem do XML, "CT-e" + chave formatada.
  assert.equal(d.documentos.length, 1);
  assert.deepEqual(d.documentos[0]!.map((x) => [x.municipio, x.texto]), [
    [0, `CT-e          ${formatarChave('35261211222333000181570010000001011000001017')}`],
    [0, `CT-e          ${formatarChave('35261211222333000181570010000001021000001022')}`],
    [1, `CT-e          ${formatarChave('35261211222333000181570010000001031000001038')}`],
  ]);
});

test('DAMDFE: NF-e, MDF-e e quantidades', () => {
  const xml = REF.replace(/<infDoc>.*<\/infDoc>/, '<infDoc><infMunDescarga><cMunDescarga>2927408</cMunDescarga><xMunDescarga>SALVADOR</xMunDescarga>' +
    `<infCTe><chCTe>${CHAVE_CTE}</chCTe></infCTe><infNFe><chNFe>${'1'.repeat(44)}</chNFe></infNFe>` +
    `<infMDFeTransp><chMDFe>${'2'.repeat(44)}</chMDFe></infMDFeTransp></infMunDescarga></infDoc>`)
    .replace('<qCTe>3</qCTe>', '<qCTe>1</qCTe><qNFe>4</qNFe><qMDFe>5</qMDFe>').replace('<cUnid>02</cUnid>', '<cUnid>01</cUnid>');
  const d = montarDados(proc(xml));
  assert.deepEqual(d.documentos[0]!.map((x) => x.texto.slice(0, 14)), ['CT-e          ', 'NF-e          ', 'MDF-e         ']);
  // qMDFe > 0 troca NF-e por MDF-e.
  assert.equal(d.totais.rotuloNFe, 'QTDE MDF-e');
  assert.equal(d.totais.qNFe, '5');
  assert.equal(d.totais.rotuloPeso, 'PESO TOTAL (Kg)');
});

test('DAMDFE: recusa o que não é MDF-e modelo 58 rodoviário', () => {
  const cteProc = '<cteProc xmlns="http://www.portalfiscal.inf.br/cte"><CTe><infCte Id="CTe1"><ide><mod>57</mod></ide></infCte></CTe></cteProc>';
  const os = cteProc.replace('57', '67');
  for (const xml of [cteProc, os, '<mdfeProc><MDFe', REF.replace('<mod>58</mod>', '<mod>57</mod>')]) {
    assert.throws(() => montarDados(xml), (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao');
  }
  assert.throws(() => montarDados(REF.replace('<modal>1</modal>', '<modal>2</modal>')),
    (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao' && /modal/.test(e.message));
});

test('DAMDFE: paginarDocumentos corta por linha e cobra 27 px por município', () => {
  assert.equal(LINHA, 13);
  assert.equal(ALTURA_UTIL - (187 + 128 + 208 + 46 + 152), LIVRE_PRIMEIRA);
  assert.equal(ALTURA_UTIL - (187 + 46), LIVRE_DEMAIS);
  const paginas = (...municipios: number[]) => tamanhos(paginarDocumentos(municipios.map((n, i) => doc(n, i)), LIVRE_PRIMEIRA, LIVRE_DEMAIS));
  assert.deepEqual(paginas(48), [48]);
  assert.deepEqual(paginas(49), [48, 1]);
  const demais = Math.floor((LIVRE_DEMAIS - 27) / LINHA) * 2;
  assert.equal(demais, 122); // 61 linhas de 13 px em 829 px livres
  assert.deepEqual(paginas(48 + demais), [48, demais]);
  assert.deepEqual(paginas(48 + demais + 1), [48, demais, 1]);
  // Dois municípios de 20 (157 px cada) cabem na 1ª; o 3º começa na 2ª.
  assert.deepEqual(paginas(20, 20), [40]);
  const tres = paginarDocumentos([doc(20, 0), doc(20, 1), doc(20, 2)], LIVRE_PRIMEIRA, LIVRE_DEMAIS);
  assert.deepEqual(tamanhos(tres), [40, 20]);
  assert.deepEqual(tres[1]!.map((x) => x.municipio), Array(20).fill(2));
  assert.deepEqual(paginarDocumentos([], LIVRE_PRIMEIRA, LIVRE_DEMAIS), [[]]);
});

test('DAMDFE: o PDF tem o número de páginas da paginação e a FOLHA com o total real', async () => {
  const demais = Math.floor((LIVRE_DEMAIS - 27) / LINHA) * 2;
  for (const [n, paginas] of [[48, 1], [49, 2], [48 + demais, 2], [48 + demais + 1, 3]] as const) {
    const dados = montarDados(proc(comDocumentos(n)));
    assert.equal(dados.documentos.length, paginas, `${n} documentos`);
    const def = documentoDAMDFE(dados);
    const footer = def.footer;
    const folhas: string[] = [];
    def.footer = (pagina: number, total: number, tamanho: { height: number }) => {
      const r = footer(pagina, total, tamanho);
      folhas[pagina - 1] = JSON.stringify(r);
      return r;
    };
    assert.equal(paginasDoPdf(await gerarPdf(def)), paginas, `${n} documentos`);
    folhas.forEach((f, i) => assert.match(f, new RegExp(`"text":"0${i + 1}/0${paginas}"`)));
    assert.equal(folhas.length, paginas);
  }
});

test('DAMDFE: tarjas', () => {
  const msg = (xml: string, o = {}) => { const d = montarDados(xml, o); return [d.mensagens.msg1, d.mensagens.msg2]; };
  assert.deepEqual(msg(REF), ['MDF-E NÃO ENVIADO PARA SEFAZ', null]);
  assert.deepEqual(msg(proc(REF)), ['AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL', null]);
  const producao = (xml: string) => xml.replace(/<tpAmb>2<\/tpAmb>/, '<tpAmb>1</tpAmb>');
  assert.deepEqual(msg(proc(producao(REF))), [null, null]);
  assert.deepEqual(msg(proc(producao(REF)), { encerrado: true }), [null, 'MDF-e ENCERRADO']);
  assert.deepEqual(msg(proc(producao(REF), 101)), [null, 'MDF-e CANCELADO']);
  assert.deepEqual(msg(proc(producao(REF)), { cancelado: true }), [null, 'MDF-e CANCELADO']);
  assert.deepEqual(msg(proc(producao(REF), 110)), [null, 'MDF-e DENEGADO']);
  assert.deepEqual(msg(proc(producao(REF), 539, '1', 'Rejeicao: duplicidade')), [null, 'Rejeicao: duplicidade']);
  // Cancelado sem protocolo não ganha tarja além da de "não enviado".
  assert.deepEqual(msg(REF, { cancelado: true }), ['MDF-E NÃO ENVIADO PARA SEFAZ', null]);
  assert.deepEqual(msg(proc(REF), { cancelado: true }), ['AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL', 'MDF-e CANCELADO']);
});

test('DAMDFE: protocolo e contingência', () => {
  assert.equal(montarDados(proc(REF)).protocolo.texto, '135260000000001   10/12/2026 10:05:00');
  assert.equal(montarDados(proc(REF)).protocolo.contingencia, false);
  const offline = REF.replace('<tpEmis>1</tpEmis>', '<tpEmis>2</tpEmis>');
  const sem = montarDados(offline).protocolo;
  assert.equal(sem.contingencia, true);
  assert.equal(sem.texto, 'EMISSÃO EM CONTINGÊNCIA. Obrigatória a autorização em 168 horas após esta Emissão (10/12/2026 10:00)');
  const com = montarDados(proc(offline)).protocolo;
  assert.equal(com.contingencia, false);
  assert.equal(com.texto, '135260000000001   10/12/2026 10:05:00');
});

test('DAMDFE: QR Code só com infMDFeSupl', () => {
  assert.equal(montarDados(REF).qrCode, null);
  const url = 'https://dfe-portal.svrs.rs.gov.br/mdfe/qrCode?chMDFe=1&tpAmb=2';
  const com = REF.replace('</MDFe>', `<infMDFeSupl><qrCodMDFe><![CDATA[${url}]]></qrCodMDFe></infMDFeSupl></MDFe>`);
  assert.equal(montarDados(com).qrCode, url);
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('DAMDFE: gerarDAMDFE (thread) e desenharDAMDFE; logo válido entra, inválido é ignorado', async () => {
  const xml = proc(REF);
  const thread = await gerarDAMDFE(xml, { sistema: 'Sistema de teste' });
  const atual = await desenharDAMDFE(xml, { sistema: 'Sistema de teste' });
  assert.equal(thread.subarray(0, 5).toString(), '%PDF-');
  assert.equal(atual.subarray(0, 5).toString(), '%PDF-');
  assert.ok(Math.abs(thread.length - atual.length) < 200);
  const comLogo = await desenharDAMDFE(xml, { logo: PNG });
  assert.ok(comLogo.length > atual.length);
  const invalido = await desenharDAMDFE(xml, { logo: Buffer.from('não é imagem') });
  assert.equal(invalido.subarray(0, 5).toString(), '%PDF-');
  assert.ok(Math.abs(invalido.length - atual.length) < 200);
  assert.equal(montarDados(xml, { logo: PNG }).emitente.logo?.largura, 1);
  assert.equal(montarDados(xml, { logo: Buffer.from('x') }).emitente.logo, null);
});

test('DAMDFE: xMotivo longo fica inteiro na tarja, centralizado', () => {
  const xMotivo = 'Rejeicao: ' + 'Duplicidade de MDF-e, com diferenca na Chave de Acesso. '.repeat(4).trim();
  assert.ok(xMotivo.length > 200 && xMotivo.length <= 255);
  const def = documentoDAMDFE(montarDados(proc(REF.replace('<tpAmb>2</tpAmb>', '<tpAmb>1</tpAmb>'), 539, '1', xMotivo)));
  const rodape = JSON.stringify(def.footer(1, 1, { height: 841.89 }));
  const linhas = JSON.parse(rodape).stack[1].stack.map((n: any) => n.columns?.[0]).filter((c: any) => c?.bold && c.fontSize < 27 * 0.75 && c.color === '#808080');
  assert.ok(linhas.length > 1, 'a letra diminui e o texto quebra');
  assert.ok(linhas.every((c: any) => c.alignment === 'center'));
  assert.equal(linhas.map((c: any) => c.text).join(' '), xMotivo, 'xMotivo inteiro no documento');
});

test('DAMDFE: placa como FormatarPlaca e modal ausente', () => {
  const placas = (p: string) => montarDados(proc(REF.replaceAll('ABC1234', p))).rodo.placas[0];
  assert.equal(placas('ABC1234'), 'ABC-1234 - SP');
  assert.equal(placas('abc123'), 'ABC-123 - SP');
  assert.throws(() => montarDados(REF.replace('<modal>1</modal>', '')), (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao' && /Modal não informado/.test(e.message));
});
