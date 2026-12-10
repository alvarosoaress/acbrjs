import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarDANFE, montarDados } from '../../src/nfe/danfe.ts';
import { documentoDANFE } from '../../src/nfe/danfeLayout.ts';
import { documentoDANFEReforma } from '../../src/nfe/danfeReforma.ts';
import { quebrarTexto } from '../../src/comum/pdf.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { CHAVE, ref } from './apoio.ts';

const REF = ref('NFe-Simples-CST00');
const DET = REF.match(/<det nItem="1">[\s\S]*?<\/det>/)![0];
const comItens = (n: number) => REF.replace(DET, Array.from({ length: n }, (_, i) => DET.replace('nItem="1"', `nItem="${i + 1}"`)).join(''));
const autorizada = (cStat = 100) =>
  `<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe">${REF.replace(/<\?xml.*?\?>/, '')}<protNFe versao="4.00"><infProt>` +
  `<tpAmb>2</tpAmb><chNFe>${CHAVE}</chNFe><dhRecbto>2024-08-14T16:55:10-03:00</dhRecbto><nProt>135240000000001</nProt>` +
  `<cStat>${cStat}</cStat><xMotivo>Autorizado o uso da NF-e</xMotivo></infProt></protNFe></nfeProc>`;
// Os objetos do PDF não são compactados; só os fluxos.
const paginas = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;

test('DANFE: modelo formatado a partir do XML do ACBr', () => {
  const d = montarDados(REF);
  assert.equal(d.ide.chave, '3524 0892 3904 7700 0149 5500 1000 0000 0119 1943 3380');
  assert.equal(d.numero, 'Nº 000.000.001');
  assert.equal(d.serie, 'SÉRIE 001');
  assert.equal(d.emitente.nome, 'RAZAO SOCIAL');
  assert.equal(d.emitente.documento, '92.390.477/0001-49');
  assert.deepEqual(d.emitente.linhas, ['LOGRADOURO, 001 COMPLEMENTO - BAIRRO - CEP:12345-678 - BARIRI - SP', 'TEL: 1111-1111']);
  assert.equal(d.destinatario.documento, '05.481.336/0001-37');
  assert.equal(d.destinatario.endereco, 'Rua Coronel Aureliano de Camargo, 973');
  assert.equal(d.ide.horaSaida, '16:56:00');
  assert.deepEqual(d.itens, [{
    codigo: '123456', descricao: 'Camisa Polo ACBr\nInformacao Adicional do Produto', ncm: '61051000', cst: '000', cfop: '5101',
    unidade: 'UN', quantidade: '1,00', valorUnitario: '100,00', total: '100,00', desconto: '0,00', baseIcms: '100,00',
    valorIcms: '18,00', valorIpi: '0,00', aliqIcms: '18,00', aliqIpi: '0,00',
  }]);
  assert.deepEqual(d.duplicatas[1], { numero: '002', vencimento: '03/09/2024', valor: '50,00' });
  assert.deepEqual(d.pagamentos, [{ descricao: 'Dinheiro', valor: '100,00' }, { descricao: 'Cartão de Crédito', valor: '75,00' }]);
  assert.equal(d.transporte.volumes[0]?.pesoBruto, '110,000');
  assert.equal(d.dadosAdicionais, 'ObsFisco: Texto\nObsCont: Texto');
  assert.equal(d.csosn, false);
  assert.equal(d.sistema, '');
  assert.equal(montarDados(REF, { sistema: 'Meu sistema' }).sistema, 'Meu sistema');
  assert.equal(montarDados(ref('NFe-Simples-CSOSN101')).itens[0]?.cst, '0101');
});

test('DANFE: protocolo, nota não enviada e cancelada', () => {
  const sem = montarDados(REF).protocolo;
  assert.equal(sem.texto, '');
  assert.equal(sem.aviso, 'NF-E NÃO ENVIADA PARA SEFAZ');
  assert.equal(sem.homologacao, 'NF-e NÃO PROTOCOLADA NA SEFAZ - SEM VALOR FISCAL');

  const com = montarDados(autorizada()).protocolo;
  assert.equal(com.texto, '135240000000001 14/08/2024 16:55:10');
  assert.equal(com.descricao, 'PROTOCOLO DE AUTORIZAÇÃO DE USO');
  assert.equal(com.aviso, null);
  assert.equal(com.homologacao, 'AMBIENTE DE HOMOLOGAÇÃO - NF-E SEM VALOR FISCAL');

  assert.equal(montarDados(autorizada(), { cancelada: true }).protocolo.faixa, 'NF-e CANCELADA');
  assert.equal(montarDados(autorizada(101)).protocolo.faixa, 'NF-e CANCELADA');
  assert.equal(montarDados(autorizada(110)).protocolo.faixa, 'NF-e DENEGADA');
});

test('DANFE: gera PDF de uma página e recusa XML que não é NF-e', async () => {
  const pdf = await gerarDANFE(autorizada());
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.equal(paginas(pdf), 1);
  assert.equal(paginas(await gerarDANFE(REF)), 1);
  // Faixa de cancelada, local de entrega, dois volumes e valor dos tributos: os quadros opcionais.
  const entrega = '<entrega><CNPJ>05481336000137</CNPJ><xNome>DEPOSITO</xNome><xLgr>Rua A</xLgr><nro>1</nro><xBairro>Centro</xBairro>' +
    '<cMun>3554003</cMun><xMun>Tatui</xMun><UF>SP</UF></entrega>';
  const completa = autorizada().replace('</dest>', `</dest>${entrega}`).replace('</vol>', '</vol><vol><qVol>2</qVol></vol>')
    .replace('<vNF>', '<vTotTrib>12.34</vTotTrib><vNF>');
  const d = montarDados(completa);
  assert.equal(d.entrega?.endereco, 'Rua A, 1');
  assert.equal(d.imposto.tributos, '12,34');
  assert.equal(d.transporte.volumes.length, 2);
  assert.equal(paginas(await gerarDANFE(completa, { cancelada: true, sistema: 'teste' })), 1);
  assert.throws(() => montarDados(REF.replace('<mod>55</mod>', '<mod>65</mod>')), ErroDFe);
  assert.throws(() => montarDados('<NFe'), ErroDFe);
});

test('DANFE: 60 itens ocupam mais de uma página, com a folha no cabeçalho', async () => {
  assert.ok(paginas(await gerarDANFE(comItens(60))) > 1);
  const doc = documentoDANFE(montarDados(comItens(60)));
  assert.match(JSON.stringify(doc.header(2, 3)), /FOLHA 2\/3/);
  // Página 2 em diante: só emitente e cabeçalho dos itens.
  const fundo = JSON.stringify(doc.background(2, { height: 841.89 }));
  assert.match(fundo, /CONTINUAÇÃO DOS DADOS DO PRODUTO/);
  assert.doesNotMatch(fundo, /RECEBEMOS DE|DADOS ADICIONAIS/);
});

test('DANFE: dados adicionais longos continuam depois dos itens', async () => {
  const longo = REF.replace('<infAdic>', `<infAdic><infCpl>${'Informacao complementar de teste. '.repeat(150)}</infCpl>`);
  assert.ok(montarDados(longo).dadosAdicionais.length > 5000);
  const doc = documentoDANFE(montarDados(longo));
  assert.match(JSON.stringify(doc.content), /CONTINUAÇÃO DAS INFORMAÇÕES COMPLEMENTARES/);
  assert.doesNotMatch(JSON.stringify(documentoDANFE(montarDados(REF)).content), /CONTINUAÇÃO DAS INFORMAÇÕES/);
  assert.ok(paginas(await gerarDANFE(longo)) >= 1);
});

const RT = ref('NFe-Simples-RT-CST00');

test('DANFE da reforma: modelo formatado como o ACBrNFeDANFeRTC', () => {
  const r = montarDados(RT.replace('<CRT>3</CRT>', '<CRT>3</CRT><tpRegimeIBSCBS>2</tpRegimeIBSCBS>')).reforma;
  assert.equal(r.recebemos, 'RECEBEMOS DE RAZAO SOCIAL OS PRODUTOS/SERVIÇOS CONSTANTES DA NOTA FISCAL ELETRÔNICA INDICADA AO LADO');
  assert.deepEqual(r.endereco, ['LOGRADOURO, 001 COMPLEMENTO - BAIRRO', 'BARIRI/SP - CEP 12345-678', 'FONE: 1111-1111']);
  assert.equal(r.crt, '3 - REGIME NORMAL');
  assert.equal(r.regime, '2 - REGIME NORMAL COM OPÇÃO PENDENTE PELO SIMPLES NACIONAL');
  assert.deepEqual(r.totalIBSCBSIS, ['100,00', '100,00', '100,00', '100,00']);
  assert.ok(r.ibscbsMonofasico);
  assert.equal(r.fcpDifal, null);
  assert.equal(r.exibeTransporte, true);
  const [i] = r.itens;
  assert.equal(i?.descricao, '123456 - Camisa Polo ACBr');
  assert.equal(i?.infAd, 'Informacao Adicional do Produto');
  assert.equal(i?.classificacao, '[NCM 61051000] [cClassTrib 000001]');
  assert.deepEqual([i?.cst, i?.cfop, i?.quantidade], ['CST.....000', 'CFOP..5101', ['1,00', '[UN]']]);
  assert.deepEqual(i?.bases, [['ICMS', '100,00'], ['IBS / CBS', '100,00'], ['IS', '100,00'], ['IPI', '0,00']]);
  // Com gRed, a alíquota impressa é a efetiva (NT 2026.010).
  assert.deepEqual(i?.aliquotas[0], [['ICMS', '18,00%'], ['CBS', '5,00%']]);
  assert.deepEqual(i?.valores[1], [['IBS UF', '100,00'], ['IPI', '0,00']]);
  // A 1ª ocorrência de pAliqEfet é a do IBS UF.
  assert.equal(montarDados(RT.replace('<pAliqEfet>5.0000</pAliqEfet>', '<pAliqEfet>4.5000</pAliqEfet>')).reforma.itens[0]?.aliquotas[1]?.[0][1], '4,50%');
});

test('DANFE da reforma: é o padrão, quebra páginas e leva a continuação para depois dos itens', async () => {
  const pdf = await gerarDANFE(autorizada());
  assert.equal(paginas(pdf), 1);
  assert.equal(paginas(await gerarDANFE(autorizada(), { leiaute: 'padrao' })), 1);

  const longo = comItens(25).replace('<infAdic>', `<infAdic><infCpl>${'Informacao complementar de teste. '.repeat(150)}</infCpl>`);
  assert.ok(paginas(await gerarDANFE(longo)) > 1);
  const doc = documentoDANFEReforma(montarDados(longo));
  const conteudo = JSON.stringify(doc.content);
  assert.match(conteudo, /TOTAL DO IBS \/ CBS \/ IS/);
  assert.match(conteudo, /"id":"continuacao"/);
  assert.match(JSON.stringify(doc.header(2, 3)), /FOLHA 2.*\/3/);
  const fundo = JSON.stringify(doc.background(2, { height: 841.89 }));
  assert.match(fundo, /CONTINUAÇÃO DOS DADOS DOS PRODUTOS/);
  assert.doesNotMatch(fundo, /RECEBEMOS DE|DADOS ADICIONAIS/);
  // O QR Code do infNFeSupl ganha quadro nos dados adicionais.
  const comQR = REF.replace('</infNFe>', '</infNFe><infNFeSupl><qrCode>https://exemplo/qr?p=1</qrCode></infNFeSupl>');
  assert.match(JSON.stringify(documentoDANFEReforma(montarDados(comQR)).background(1, { height: 841.89 })), /QR CODE/);
  assert.doesNotMatch(JSON.stringify(documentoDANFEReforma(montarDados(REF)).background(1, { height: 841.89 })), /QR CODE/);
});

test('quebrarTexto: corta na última palavra que cabe e parte palavra maior que a linha', () => {
  assert.deepEqual(quebrarTexto('a\n\nb', 100, 9), ['a', '', 'b']);
  const linhas = quebrarTexto('palavra '.repeat(40).trim(), 100, 9);
  assert.ok(linhas.length > 1);
  assert.ok(linhas.every((l) => /^(palavra ?)+$/.test(l) && !l.endsWith(' ')));
  assert.equal(quebrarTexto('x'.repeat(200), 100, 9).join(''), 'x'.repeat(200));
});

test('DANFE da reforma: a fatura sai mesmo sem duplicatas (r49538)', () => {
  const fatura = (xml: string) => JSON.stringify(documentoDANFEReforma(montarDados(xml)));
  const semDup = REF.replace(/<dup>.*?<\/dup>/g, '');
  assert.match(fatura(semDup), /DADOS DA FATURA - NÚMERO/);
  assert.doesNotMatch(fatura(semDup), /FATURA\/DUPLICATA/);
  assert.match(fatura(REF), /DADOS DA FATURA - NÚMERO[\s\S]*FATURA\/DUPLICATA/);
  assert.doesNotMatch(fatura(semDup.replace(/<fat>.*?<\/fat>/, '')), /FATURA \/ DUPLICATAS/);
});
