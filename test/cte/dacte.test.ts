import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desenharDACTE, gerarDACTE, montarDados } from '../../src/cte/dacte.ts';
import { chaveContingenciaCTe } from '../../src/cte/contingencia.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { REF, ref } from './apoio.ts';

// Chave fictícia do XML do ACBr; o DACTE só a formata.
const CHAVE_NFE = '42210117089484000190550110000091001371413248';

/** `cteProc` com o protocolo da SEFAZ (dados fictícios). */
const proc = (xml: string, cStat = 100, nProt = '135240000000001') =>
  `<cteProc versao="4.00">${xml}<protCTe versao="4.00"><infProt><tpAmb>2</tpAmb><chCTe>35240118760500000000570010000000011121942170</chCTe>` +
  `<dhRecbto>2024-01-12T17:30:00-03:00</dhRecbto><nProt>${nProt}</nProt><cStat>${cStat}</cStat></infProt></protCTe></cteProc>`;

/** REF com `n` NF-e em `infDoc` e sem `docAnt`: dois documentos por registro. */
const comNFe = (n: number) => REF
  .replace(/<infDoc>.*<\/infDoc>/, `<infDoc>${`<infNFe><chave>${CHAVE_NFE}</chave></infNFe>`.repeat(n)}</infDoc>`)
  .replace(/<docAnt>.*<\/docAnt>/, '');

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
  recusa(ref('CTeSimp-referencia'));
  recusa(REF.replace('<tpCTe>0</tpCTe>', '<tpCTe>2</tpCTe>'));
  recusa('<CTe');
  recusa(REF, { leiaute: 'a5' });
  await assert.rejects(() => desenharDACTE(REF, { leiaute: 'a5' }), ErroDFe);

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
