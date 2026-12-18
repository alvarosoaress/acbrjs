import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desenharDACTE, gerarDACTE, montarDados } from '../../src/cte/dacte.ts';
import { documentoDACTE } from '../../src/cte/dacteLayout.ts';
import { chaveContingenciaCTe } from '../../src/cte/contingencia.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { gerarPdf } from '../../src/comum/pdf.ts';
import { REF, ref } from './apoio.ts';
import { CHAVE_SUBSTITUIDA, comFluxo, comModal, comTipo } from './dacteApoio.ts';

// Chave fictícia do XML do ACBr; o DACTE só a formata.
const CHAVE_NFE = '42210117089484000190550110000091001371413248';

/** `cteProc` com o protocolo da SEFAZ (dados fictícios). */
const proc = (xml: string, cStat = 100, nProt = '135240000000001') =>
  `<cteProc versao="4.00">${xml}<protCTe versao="4.00"><infProt><tpAmb>2</tpAmb><chCTe>35240118760500000000570010000000011121942170</chCTe>` +
  `<dhRecbto>2024-01-12T17:30:00-03:00</dhRecbto><nProt>${nProt}</nProt><cStat>${cStat}</cStat></infProt></protCTe></cteProc>`;

/**
 * REF com `n` NF-e em `infDoc`, sem `docAnt` e sem `veicNovos`: dois documentos por registro. Com a banda dos
 * veículos novos (parte 14), os 10 registros não cabem na 1ª página e ela transborda, como no ACBr.
 */
const comNFe = (n: number) => REF
  .replace(/<infDoc>.*<\/infDoc>/, `<infDoc>${`<infNFe><chave>${CHAVE_NFE}</chave></infNFe>`.repeat(n)}</infDoc>`)
  .replace(/<docAnt>.*<\/docAnt>/, '')
  .replace(/<veicNovos>.*<\/veicNovos>/, '');

const paginasDoPdf = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length;

test('DACTE 57: modelo formatado a partir do XML do ACBr', () => {
  const d = montarDados(REF);
  assert.equal(d.ide.chave, '3524 0118 7605 0000 0000 5700 1000 0000 0111 2194 2170');
  assert.equal(d.ide.numero, '000.000.001');
  assert.equal(d.ide.emissao, '12/01/2024 17:23:09');
  assert.equal(d.ide.modal, 'RODOVIÁRIO');
  assert.equal(d.ide.tipoCte, 'NORMAL');
  assert.equal(d.ide.tipoServico, 'NORMAL');
  assert.equal(d.globalizado.indicador, 'NÃO');
  assert.equal(d.recibo?.modelo, 'CT-E');
  // toma4
  assert.equal(d.tomador.nome, 'ACOUGUE E SUPERMERCADO SOUZA LTDA');
  assert.equal(d.tomador.documento, '10.242.141/0001-74');
  assert.equal(d.tomador.endereco, 'RUA BELO HORIZONTE, 614 - N D - CALADINA');
  assert.equal(d.natureza, '6932 - PRESTACAO SERVICO');
  assert.equal(d.remetente.endereco1, 'Rua 1, 200');
  assert.equal(d.remetente.endereco2, 'xCPL REM - Centro');
  assert.deepEqual(d.valores.componentes, [{ nome: 'DFRNER KRTJ', valor: '100,00' }, { nome: 'DFRNER TJKR', valor: '11,11' }]);
  assert.equal(d.valores.situacaoTributaria, '90 - ICMS OUTROS');
  assert.equal(d.valores.baseCalculo, '100,00');
  assert.equal(d.valores.reducaoBase, '10,00');
  assert.ok(!('pis' in d.valores)); // sem tributos federais no 57
  assert.equal(d.carga?.produto, 'Produto Predominante');
  assert.equal(d.carga?.valor, '5.000,00');
  // cUnid 01 e 02 sem "PESO BRUTO": peso aferido (a tonelada vira kg); 00 é cubagem; 03 e 04 vão para volumes.
  assert.deepEqual(d.carga?.quantidades.pesoAferido, ['10,0000', '1.000,0000']);
  assert.deepEqual(d.carga?.quantidades.cubagem, ['10,0000']);
  assert.equal(d.carga?.quantidades.volumes[0], 'Caixa: 5,0000 UND');
  assert.equal(d.modal?.rntrc, '12345678');
  // 2 NF-e + 2 CT-e anteriores = 2 registros
  assert.equal(d.documentos?.titulos.cnpj, 'CHAVE DO DF-e');
  assert.equal(d.documentos?.paginas.length, 1);
  assert.equal(d.documentos?.paginas[0]!.coluna1[0], 'NF-E 000009100'.padEnd(33) + '4221 0117 0894 8400 0190 5501 1000 0091 0013 7141 3248'.padEnd(54));
  assert.equal(d.documentos?.paginas[0]!.coluna2[1]!.slice(0, 4), 'CT-E');
  assert.equal(d.observacao.mensagem, 'CT-e NÃO ENVIADO, SEM VALOR FISCAL - HOMOLOGAÇÃO');
  assert.equal(d.usoExclusivo.emissor[0], 'ObsCont01: Valor de ObsCont01');
});

test('DACTE 57: modal rodoviário 4.00 só tem RNTRC e previsão (sem lotação)', () => {
  const d = montarDados(REF.replace('<semData><tpPer>0</tpPer></semData>', '<comData><tpPer>1</tpPer><dProg>2024-01-20</dProg></comData>'));
  assert.deepEqual(d.modal, { rntrc: '12345678', previsaoEntrega: '20/01/2024' });
  // Ferroviário: só o título do modal no cabeçalho, sem banda.
  const ferro = montarDados(REF.replace('<modal>01</modal>', '<modal>04</modal>'));
  assert.equal(ferro.ide.modal, 'FERROVIÁRIO');
  assert.equal(ferro.modal, null);
});

test('DACTE 57: recusa o que não é CT-e normal, complementar ou substituto do modelo 57', async () => {
  const recusa = (xml: string, opcoes = {}) => assert.throws(() => montarDados(xml, opcoes), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
  recusa(REF.replace('<mod>57</mod>', '<mod>67</mod>'));
  recusa(REF.replace('<tpCTe>0</tpCTe>', '<tpCTe>2</tpCTe>'));
  recusa('<CTe');
  recusa(REF, { leiaute: 'paisagem' });
  await assert.rejects(() => desenharDACTE(REF.replace('<mod>57</mod>', '<mod>67</mod>'), { leiaute: 'a5' }), ErroDFe);
});

test('DACTE 57: complementar tem recibo e cabeçalho, sem carga, documentos nem modal', () => {
  const comp = ref('XMLCompleto_CTe_Comp_400').match(/(<infCteComp>.*<\/infCteComp>)/)![1]!;
  const xml = REF.replace('<tpCTe>0</tpCTe>', '<tpCTe>1</tpCTe>').replace(/<infCTeNorm>.*<\/infCTeNorm>/, comp);
  const d = montarDados(xml);
  assert.equal(d.ide.tipoCte, 'COMPLEMENTO');
  assert.ok(d.recibo);
  assert.equal(d.carga, null);
  assert.equal(d.documentos, null);
  assert.equal(d.modal, null);
});

test('DACTE 57: substituto sem recibo', () => {
  const d = montarDados(REF.replace('<tpCTe>0</tpCTe>', '<tpCTe>3</tpCTe>'));
  assert.equal(d.recibo, null);
  assert.ok(d.carga);
  assert.equal(d.modal, null);
});

test('DACTE 57: documentos em várias páginas (10 registros na 1ª, 58 nas seguintes)', async () => {
  const trinta = montarDados(comNFe(60));
  assert.deepEqual(trinta.documentos?.paginas.map((p) => p.coluna1.length), [10, 20]);
  assert.deepEqual(trinta.documentos?.paginas.map((p) => p.coluna2.length), [10, 20]);
  const duzentos = montarDados(comNFe(400));
  assert.deepEqual(duzentos.documentos?.paginas.map((p) => p.coluna1.length), [10, 58, 58, 58, 16]);
  // Ímpar: o último registro só tem a coluna 1.
  assert.deepEqual(montarDados(comNFe(21)).documentos?.paginas.map((p) => [p.coluna1.length, p.coluna2.length]), [[10, 10], [1, 0]]);

  assert.equal(paginasDoPdf(await desenharDACTE(comNFe(60))), 2);
  assert.equal(paginasDoPdf(await desenharDACTE(comNFe(400))), 5);
  assert.equal(paginasDoPdf(await desenharDACTE(REF)), 1);
});

test('DACTE 57: contingência offline sem protocolo traz a chave de contingência', () => {
  const offline = REF.replace('<tpEmis>1</tpEmis>', '<tpEmis>2</tpEmis>');
  const d = montarDados(offline);
  const chave = chaveContingenciaCTe(offline);
  assert.equal(chave.length, 36);
  assert.equal(d.protocolo.descricao, 'DADOS DO CT-E');
  assert.equal(d.protocolo.barrasContingencia, chave);
  assert.equal(d.protocolo.texto, chave.replace(/(\d{4})(?=\d)/g, '$1 '));
  assert.ok(d.observacao.linhas.includes('DACTE em Contingência - Impresso em decorrência de problemas técnicos.'));

  const autorizado = montarDados(proc(offline));
  assert.equal(autorizado.protocolo.descricao, 'PROTOCOLO DE AUTORIZAÇÃO DE USO');
  assert.equal(autorizado.protocolo.barrasContingencia, null);
  assert.ok(!autorizado.observacao.linhas.some((l) => l.startsWith('DACTE em Contingência')));
});

test('DACTE 57: EPEC traz a chave de contingência e, com epecEnviado, a frase da EPEC', () => {
  const epec = REF.replace('<tpEmis>1</tpEmis>', '<tpEmis>4</tpEmis>');
  const d = montarDados(epec, { epecEnviado: true });
  assert.equal(d.protocolo.descricao, 'DADOS DO CT-E');
  assert.equal(d.protocolo.barrasContingencia, chaveContingenciaCTe(epec));
  assert.ok(d.observacao.linhas.includes('DACTE em Contingência - Impresso em decorrência de problemas técnicos.'));
  assert.ok(d.observacao.linhas.includes('EPEC regularmente recebida pela Receita Federal do Brasil'));
  assert.ok(!montarDados(epec).observacao.linhas.includes('EPEC regularmente recebida pela Receita Federal do Brasil'));
  assert.equal(montarDados(proc(epec)).protocolo.descricao, 'PROTOCOLO DE AUTORIZAÇÃO DE USO');
});

test('DACTE 57: tarjas de homologação, cancelado, denegado e não enviado', () => {
  const producao = REF.replace('<tpAmb>2</tpAmb>', '<tpAmb>1</tpAmb>');
  assert.equal(montarDados(proc(REF)).observacao.mensagem, 'CT-e SEM VALOR FISCAL - AMBIENTE DE HOMOLOGAÇÃO');
  assert.equal(montarDados(proc(producao, 101)).observacao.mensagem, 'CT-e CANCELADO');
  assert.equal(montarDados(proc(producao), { cancelado: true }).observacao.mensagem, 'CT-e CANCELADO');
  assert.equal(montarDados(proc(producao, 110)).observacao.mensagem, 'CT-e DENEGADO');
  assert.equal(montarDados(producao).observacao.mensagem, 'CT-e NÃO ENVIADO, SEM VALOR FISCAL');
  assert.equal(montarDados(proc(producao)).observacao.mensagem, null);
  const p = montarDados(proc(producao, 101));
  assert.equal(p.protocolo.descricao, 'PROTOCOLO DE HOMOLOGAÇÃO DE CANCELAMENTO');
  assert.equal(p.protocolo.texto, '135240000000001   12/01/2024 17:30:00');
});

test('DACTE 57: gera PDF na worker thread', async () => {
  const pdf = await gerarDACTE(proc(REF), { sistema: 'Sistema de teste' });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});

/* ------------------------- parte 14: modais e tipos ------------------------- */

/** O desenho tem a banda com esse título? */
const temBanda = (xml: string, titulo: string) => JSON.stringify(documentoDACTE(montarDados(xml))).includes(titulo);

test('DACTE 57: aéreo com recibo próprio, banda do modal, fluxo e perigosos', async () => {
  const xml = comFluxo(comModal('Aereo'));
  const d = montarDados(xml);
  assert.equal(d.ide.modal, 'AÉREO');
  assert.equal(d.recibo, null);
  assert.equal(d.reciboAereo, true);
  assert.equal(d.modal, null);
  assert.deepEqual(d.modalAereo, {
    awb: '01', minuta: '0000000001', classe: 'G', codigo: '123', valorTarifa: '10,00', contaCorrente: '', lojaAgente: '',
    retira: 'SIM', dadosRetira: '', caracServico: 'Carac Adicionais do Servico', caracTransporte: 'Carac Adic',
  });
  assert.deepEqual(d.fluxo, { origem: 'GRU', passagens: ['BSB', 'CNF'], destino: 'SSA' });
  assert.deepEqual(d.perigosos.map((p) => [p.onu, p.nome, p.classe, p.grupo, p.quantidade]), [
    ['1234', '', '', '', '1 KG'], ['5678', '', '', '', '2 KG'],
  ]);
  assert.ok(temBanda(xml, 'INFORMAÇÕES ESPECÍFICAS DO MODAL AÉREO'));
  assert.ok(temBanda(xml, 'PREVISÃO DO FLUXO DA CARGA'));
  assert.ok(temBanda(xml, 'INFORMAÇÕES SOBRE OS PRODUTOS PERIGOSOS'));
  assert.ok(temBanda(xml, 'transporte Aéreo.'));
  // retira 1 = NÃO; complemento sem recibo aéreo nem banda do modal, mas com o fluxo.
  assert.equal(montarDados(xml.replace('<retira>0</retira>', '<retira>1</retira>')).modalAereo?.retira, 'NÃO');
  const comp = montarDados(comTipo(xml, '1'));
  assert.equal(comp.reciboAereo, true);
  assert.equal(comp.modalAereo, null);
  assert.ok(comp.fluxo);
  // Sem fluxo no XML a banda sai vazia, como o ACBr.
  assert.deepEqual(montarDados(comModal('Aereo')).fluxo, { origem: '', passagens: [], destino: '' });
  assert.equal((await desenharDACTE(xml)).subarray(0, 5).toString(), '%PDF-');
});

test('DACTE 57: aquaviário', async () => {
  const xml = comModal('Aquaviario');
  const d = montarDados(xml);
  assert.deepEqual(d.modalAquaviario, {
    baseAfrmm: '10,00', valorAfrmm: '11,00', portoEmbarque: '', portoDestino: '', navio: 'Titanic',
    tipoNavegacao: 'INTERIOR', direcao: 'SUL', balsas: 'ABC/DEF',
  });
  assert.equal(montarDados(xml.replace('<tpNav>0</tpNav>', '<tpNav>1</tpNav>')).modalAquaviario?.tipoNavegacao, 'CABOTAGEM');
  assert.equal(d.modalAereo, null);
  assert.equal(d.fluxo, null);
  assert.equal(d.reciboAereo, false);
  assert.ok(d.recibo);
  assert.ok(temBanda(xml, 'DADOS ESPECÍFICOS DO MODAL AQUAVIÁRIO'));
  assert.equal((await desenharDACTE(xml)).subarray(0, 5).toString(), '%PDF-');
});

test('DACTE 57: ferroviário, dutoviário e multimodal sem banda de modal', async () => {
  for (const [nome, titulo] of [['Ferroviario', 'FERROVIÁRIO'], ['Dutoviario', 'DUTOVIÁRIO'], ['Multimodal', 'MULTIMODAL']] as const) {
    const xml = comModal(nome);
    const d = montarDados(xml);
    assert.equal(d.ide.modal, titulo);
    assert.equal(d.modal, null);
    assert.equal(d.modalAereo, null);
    assert.equal(d.modalAquaviario, null);
    assert.equal(d.fluxo, null);
    assert.ok(!temBanda(xml, 'MODAL'.concat(' ', titulo)));
    assert.equal((await desenharDACTE(xml)).subarray(0, 5).toString(), '%PDF-');
  }
});

test('DACTE 57: sem peri, sem banda de perigosos', () => {
  assert.deepEqual(montarDados(REF).perigosos, []);
  assert.ok(!temBanda(REF, 'PRODUTOS PERIGOSOS'));
});

test('DACTE 57: veículos novos, uma linha por veículo', () => {
  const d = montarDados(REF);
  assert.deepEqual(d.veiculosNovos, [
    { chassi: '12345678901234567', cor: '123 - Cor1', modelo: '456', valorUnitario: '250000', frete: '5000' },
    { chassi: '98765432107654321', cor: '321 - Cor2', modelo: '654', valorUnitario: '260000', frete: '6000' },
  ]);
  assert.ok(temBanda(REF, 'INFORMAÇÕES SOBRE OS VEÍCULOS NOVOS TRANSPORTADOS'));
  const sem = REF.replace(/<veicNovos>.*<\/veicNovos>/, '');
  assert.deepEqual(montarDados(sem).veiculosNovos, []);
  assert.ok(!temBanda(sem, 'VEÍCULOS NOVOS'));
});

test('DACTE 57: complementar com os CT-e complementados em duas colunas', () => {
  const xml = comTipo(REF, '1');
  const d = montarDados(xml);
  assert.deepEqual(d.complementados, {
    coluna1: ['35231118760500000000570010000000011946904021', '35231118760500000000570010000000011390053898'],
    coluna2: ['35231118760500000000570010000000011333049526'],
  });
  assert.deepEqual(d.veiculosNovos, []);
  assert.equal(d.substituido, null);
  assert.ok(temBanda(xml, 'CT-e COMPLEMENTADO'));
  assert.equal(montarDados(REF).complementados, null);
});

test('DACTE 57: substituto com número e chave do CT-e substituído', () => {
  const xml = comTipo(REF, '3');
  const d = montarDados(xml);
  assert.deepEqual(d.substituido, {
    titulo: 'NÚMERO                  CHAVE  CT-E  SUBSTITUÍDO',
    linha: '000000002        3524 0111 2223 3300 0181 5700 1000 0000 0210 0000 0020',
  });
  assert.equal(CHAVE_SUBSTITUIDA.slice(25, 34), '000000002');
  assert.ok(temBanda(xml, 'CT-e  ANULADO / SUBSTITUÍDO'));
  assert.ok(!temBanda(xml, 'DE ANULAÇÃO'));
  assert.equal(montarDados(REF).substituido, null);
  assert.ok(!temBanda(REF, 'ANULADO / SUBSTITUÍDO'));
});

/* ------------------------------ Simplificado ------------------------------ */

const SIMP = ref('CTeSimp-referencia');
const CHAVE_NFE_SIMP = '35261211444777000161550010000000011876543211';
/** Simplificado com `n` NF-e no 1º `det` (e o 2º `det` sem documento). */
const simpComNFe = (n: number) => SIMP.replace(/<infNFe>[\s\S]*?<\/infNFe>/,
  `<infNFe><chNFe>${CHAVE_NFE_SIMP}</chNFe></infNFe>`.repeat(n));
const simpProc = (xml: string) => `<cteSimpProc versao="4.00">${xml.replace(/^<\?xml[^>]*\?>/, '')}<protCTe versao="4.00"><infProt>` +
  '<tpAmb>2</tpAmb><dhRecbto>2026-12-10T10:01:00-03:00</dhRecbto><nProt>135260000000001</nProt><cStat>100</cStat></infProt></protCTe></cteSimpProc>';

test('DACTE 57: Simplificado (tpCTe 5) com UF, percurso, tomador, det e RNTRC', async () => {
  const xml = SIMP.replace('<UFFim>BA</UFFim>', '<UFFim>BA</UFFim><infPercurso><UFPer>ES</UFPer></infPercurso><infPercurso><UFPer>RJ</UFPer></infPercurso>');
  const d = montarDados(xml);
  assert.equal(d.ide.tipoCte, 'CTe Simplificado');
  assert.ok(d.recibo);
  assert.deepEqual(d.simplificado, { origem: 'MG', destino: 'BA', percurso: 'ES - RJ' });
  assert.equal(d.tomador.nome, 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL');
  assert.equal(d.tomador.documento, '11.444.777/0001-61');
  assert.equal(d.tomador.endereco, 'RUA TESTE, 614 - N D - CENTRO');
  assert.equal(d.tomador.municipio, 'CORONEL FABRICIANO - MG');
  assert.equal(d.carga?.produto, 'Produto Predominante');
  assert.deepEqual(d.valores.componentes, [{ nome: 'DFRNER KRTJ', valor: '100,00' }]);
  assert.equal(d.valores.totalServico, '150,00');
  assert.equal(d.valores.totalReceber, '50,00');
  assert.equal(d.valores.situacaoTributaria, '00 - TRIBUTAÇÃO NORMAL DO ICMS');
  assert.equal(d.documentos?.titulos.cnpj, 'CHAVE DA NF-e');
  assert.equal(d.documentos?.paginas[0]!.coluna1[0], 'NF-E 000000001'.padEnd(33) + '3526 1211 4447 7700 0161 5500 1000 0000 0118 7654 3211'.padEnd(54));
  assert.equal(d.modal?.rntrc, '12345678');
  assert.equal(d.modalAereo, null);
  assert.deepEqual(d.veiculosNovos, []);
  assert.ok(temBanda(xml, 'PERCURSO DO VEÍCULO'));
  assert.ok(!temBanda(xml, 'CFOP - NATUREZA DA OPERAÇÃO'));
  assert.equal((await desenharDACTE(simpProc(xml))).subarray(0, 5).toString(), '%PDF-');
  assert.equal(montarDados(simpProc(xml)).protocolo.descricao, 'PROTOCOLO DE AUTORIZAÇÃO DE USO');
});

test('DACTE 57: Simplificado com 13 componentes imprime 12', () => {
  const comp = (i: number) => `<Comp><xNome>COMP ${i}</xNome><vComp>1.00</vComp></Comp>`;
  const xml = SIMP.replace(/<Comp>[\s\S]*?<\/Comp>/, Array.from({ length: 13 }, (_, i) => comp(i + 1)).join(''));
  const d = montarDados(xml);
  assert.equal(d.valores.componentes.length, 12);
  assert.equal(d.valores.componentes[11]!.nome, 'COMP 12');
});

test('DACTE 57: Simplificado substituto (tpCTe 6) sem recibo', () => {
  const xml = SIMP.replace('<tpCTe>5</tpCTe>', '<tpCTe>6</tpCTe>')
    .replace('<infModal', `<infCteSub><chCte>${CHAVE_SUBSTITUIDA}</chCte></infCteSub><infModal`);
  const d = montarDados(xml);
  assert.equal(d.ide.tipoCte, 'CTe Simplificado Substituto');
  assert.equal(d.recibo, null);
  assert.ok(d.carga);
  assert.ok(d.simplificado);
  // O rlb_10 do ACBr é só do normal e do Simplificado (tpCTe 0 e 5).
  assert.equal(d.modal, null);
});

test('DACTE 57: Simplificado com documentos paginados', async () => {
  assert.deepEqual(montarDados(simpComNFe(20)).documentos?.paginas.map((p) => p.coluna1.length), [10]);
  assert.deepEqual(montarDados(simpComNFe(30)).documentos?.paginas.map((p) => p.coluna1.length), [10, 5]);
  assert.deepEqual(montarDados(simpComNFe(130)).documentos?.paginas.map((p) => p.coluna1.length), [10, 55]);
  assert.equal(paginasDoPdf(await desenharDACTE(simpComNFe(20))), 1);
  assert.equal(paginasDoPdf(await desenharDACTE(simpComNFe(130))), 2);
});

test('DACTE 57: Simplificado offline sem protocolo traz a chave de contingência', () => {
  const offline = SIMP.replace('<tpEmis>1</tpEmis>', '<tpEmis>2</tpEmis>');
  const d = montarDados(offline);
  assert.equal(d.protocolo.descricao, 'DADOS DO CT-E');
  assert.equal(d.protocolo.barrasContingencia, chaveContingenciaCTe(offline));
  // UF do tomador (31), CNPJ dele e o vTPrest do total (150,00).
  assert.equal(d.protocolo.barrasContingencia!.slice(0, 2), '31');
  assert.equal(d.protocolo.barrasContingencia!.slice(3, 17), '11444777000161');
  assert.equal(d.protocolo.barrasContingencia!.slice(17, 31), '00000000015000');
});

/** Para cada página, se o rodapé desenhou a FOLHA, gravado durante o layout do pdfmake. */
async function folhasDesenhadas(xml: string) {
  const def = documentoDACTE(montarDados(xml));
  const footer = def.footer;
  const folhas: boolean[] = [];
  def.footer = (pagina: number, total: number, tamanho: { height: number }) => {
    const r = footer(pagina, total, tamanho);
    folhas[pagina - 1] = r !== null;
    return r;
  };
  const total = paginasDoPdf(await gerarPdf(def));
  assert.equal(folhas.length, total);
  return folhas;
}

test('DACTE 57: FOLHA só nas páginas com cabeçalho, mesmo com a 1ª página transbordando', async () => {
  // Aéreo com fluxo, perigosos, veículos e 60 NF-e: a 1ª página não cabe e há uma continuação.
  const aereo = comFluxo(comModal('Aereo'))
    .replace(/<infDoc>.*<\/infDoc>/, `<infDoc>${`<infNFe><chave>${CHAVE_NFE}</chave></infNFe>`.repeat(60)}</infDoc>`);
  // 1ª página, o transbordo (sem cabeçalho) e a continuação dos documentos.
  assert.deepEqual(await folhasDesenhadas(aereo), [true, false, true]);
  // O REF como veio (com veículos novos) e 400 NF-e: 1ª, transbordo e 4 continuações.
  const ref400 = REF
    .replace(/<infDoc>.*<\/infDoc>/, `<infDoc>${`<infNFe><chave>${CHAVE_NFE}</chave></infNFe>`.repeat(400)}</infDoc>`)
    .replace(/<docAnt>.*<\/docAnt>/, '');
  assert.deepEqual(await folhasDesenhadas(ref400), [true, false, true, true, true, true]);
  // Sem transbordo: FOLHA em todas.
  assert.deepEqual(await folhasDesenhadas(comNFe(400)), [true, true, true, true, true]);
});
