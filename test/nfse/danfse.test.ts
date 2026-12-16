import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ErroDFe } from '../../src/comum/erros.ts';
import { desenharDANFSe, gerarDANFSe, montarDados } from '../../src/nfse/danfse.ts';
import { gerarDPS } from '../../src/nfse/gerar.ts';
import { referencia } from './apoio.ts';

const paginas = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
const saida = (nome: string, pdf: Buffer) => {
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../../saida/${nome}`, import.meta.url), pdf);
};
const exemplo100 = readFileSync(new URL('./NFSe-exemplo.xml', import.meta.url), 'utf8');

/** NFS-e 1.01 com a DPS de referência dentro e o grupo IBSCBS que a Sefin acrescenta. */
const nfse101 = () =>
  '<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infNFSe Id="NFS14001592299999999999999000000000002522097579757684">' +
  '<xLocEmi>Bonfim</xLocEmi><xLocPrestacao>Bonfim</xLocPrestacao><nNFSe>25</nNFSe><cLocIncid>1400159</cLocIncid><xLocIncid>Bonfim</xLocIncid>' +
  '<xTribNac>Processamento de dados, textos, imagens, vídeos, páginas eletrônicas, aplicativos e sistemas de informação, entre outros formatos, e congêneres.</xTribNac>' +
  '<verAplic>SefinNacional_1.6.0</verAplic><ambGer>2</ambGer><tpEmis>1</tpEmis><procEmi>1</procEmi><cStat>101</cStat><dhProc>2022-09-23T10:20:19-04:00</dhProc><nDFSe>345</nDFSe>' +
  '<emit><CNPJ>99999999999999</CNPJ><IM>99999999999999</IM><xNome>PRESTADOR DE TESTE LTDA</xNome><enderNac><xLgr>RUA A</xLgr><nro>10</nro><xBairro>CENTRO</xBairro><cMun>1400159</cMun><UF>RR</UF><CEP>69380000</CEP></enderNac><fone>9533334444</fone><email>PRESTADOR@TESTE.COM.BR</email></emit>' +
  '<valores><vBC>12.00</vBC><pAliqAplic>2.00</pAliqAplic><vISSQN>0.24</vISSQN><vTotalRet>0.18</vTotalRet><vLiq>11.82</vLiq></valores>' +
  '<IBSCBS><cLocalidadeIncid>1400159</cLocalidadeIncid><xLocalidadeIncid>Bonfim</xLocalidadeIncid><valores><vBC>12.00</vBC>' +
  '<uf><pIBSUF>0.10</pIBSUF><pAliqEfetUF>0.09</pAliqEfetUF></uf><mun><pIBSMun>0.00</pIBSMun><pAliqEfetMun>0.00</pAliqEfetMun></mun><fed><pCBS>0.90</pCBS><pAliqEfetCBS>0.81</pAliqEfetCBS></fed></valores>' +
  '<totCIBS><vTotNF>11.93</vTotNF><gIBS><vIBSTot>0.01</vIBSTot><gIBSUFTot><vDifUF>0.00</vDifUF><vIBSUF>0.01</vIBSUF></gIBSUFTot><gIBSMunTot><vIBSMun>0.00</vIBSMun></gIBSMunTot></gIBS><gCBS><vDifCBS>0.01</vDifCBS><vCBS>0.10</vCBS></gCBS></totCIBS></IBSCBS>' +
  `${gerarDPS(referencia())}</infNFSe></NFSe>`;

test('DANFSe: modelo formatado da NFS-e 1.01', () => {
  const d = montarDados(nfse101(), { municipios: { '3503208': 'Araçatuba' } });
  assert.equal(d.chave, '14001592299999999999999000000000002522097579757684');
  assert.equal(d.qrCode, 'https://www.producaorestrita.nfse.gov.br/ConsultaPublica/?tpc=1&chave=14001592299999999999999000000000002522097579757684');
  assert.equal(d.homologacao, true);
  assert.deepEqual(d.cabecalho, { municipio: 'Bonfim / RR', ambienteGerador: 'Sefin Nacional NFS-e' });
  assert.deepEqual(d.nfse, {
    numero: '25', competencia: '09/2022', emissao: '23/09/2022 10:20:19', numeroDPS: '1559999999', serieDPS: '900',
    emissaoDPS: '23/09/2022 10:20:17', emitente: 'Prestador', situacao: 'NFS-e de Substituição Gerada', finalidade: 'Regular',
  });
  assert.equal(d.prestador.documento, '99.999.999/9999-99');
  assert.equal(d.prestador.municipio, 'BONFIM / RR');
  assert.equal(d.prestador.ibgeCep, '1400159 / 69.380-000');
  assert.equal(d.prestador.email, 'prestador@teste.com.br');
  assert.equal(d.prestador.simples, 'Não Optante');
  assert.equal(d.tomador?.municipio, 'ARAÇATUBA / SP');
  assert.equal(d.tomador?.endereco, 'Rua, 2176, COMPLEMENTO, Centro');
  assert.deepEqual([d.destinatario?.documento, d.destinatario?.municipio, d.destinatario?.ibgeCep], ['NIF: 123456789', 'New York / NY', '10001']);
  assert.equal(d.intermediario, null);
  assert.equal(d.servico.codigo, '010301 / 001');
  assert.equal(d.servico.local, 'BONFIM / RR / BR');
  assert.equal(d.servico.descricao, 'Descricao do Servico\nSegunda linha');
  assert.equal(d.municipal?.descontoIncond, '0,45');
  assert.equal(d.municipal?.aliquota, '2,00%');
  assert.equal(d.federal.irrf, '0,18');
  assert.equal(d.ibscbs.cst, '200 / 200001');
  assert.equal(d.ibscbs.incidencia, '100301 / 1400159 / Bonfim / RR');
  assert.equal(d.total.ibscbs, '0,11');
  assert.equal(d.total.liquidoIbscbs, '11,93');
  assert.equal(d.informacoes,
    'Inf. Cont.: Informacoes complementares | NFS-e Subst.: 14001529999999999999990000000000000000000000000017 | Doc. Ref.: PEDIDO 123 | ' +
    'Totais Aproximados dos Tributos cfe. Lei no. 12.741/2012: Federais: 1,00%; Estaduais: 1,00%; Municipais: 1,00%');
});

test('DANFSe: NFS-e 1.00 do ACBr, sem IBSCBS nem destinatário', () => {
  const d = montarDados(exemplo100);
  assert.equal(d.destinatario, null);
  assert.equal(d.destinatarioEhTomador, true);
  assert.equal(d.tomador?.municipio, '3503208 / SP');
  assert.equal(d.ibscbs.cst, '- / -');
  assert.equal(d.total.liquidoIbscbs, '12,45');
  assert.equal(d.nfse.situacao, 'NFS-e Gerada');
});

test('DANFSe: PDF de 1 página e recusa XML que não é NFS-e', async () => {
  for (const [nome, xml, opcoes] of [
    ['DANFSe-101.pdf', nfse101(), { municipios: { '3503208': 'Araçatuba' } }],
    ['DANFSe-100.pdf', exemplo100, {}],
    ['DANFSe-cancelada.pdf', exemplo100, { cancelada: true }],
  ] as const) {
    const pdf = await gerarDANFSe(xml, opcoes);
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    assert.equal(paginas(pdf), 1, nome);
    saida(nome, pdf);
  }
  assert.throws(() => montarDados('<NFSe'), ErroDFe);
  await assert.rejects(gerarDANFSe('<DPS/>'), ErroDFe);
});

test('DANFSe: campos ausentes e textos longos não quebram a página', async () => {
  const minimo = '<NFSe><infNFSe Id="NFS1"><DPS><infDPS><tpAmb>1</tpAmb></infDPS></DPS></infNFSe></NFSe>';
  const d = montarDados(minimo);
  assert.equal(d.nfse.numero, '-');
  assert.equal(d.tomador, null);
  assert.equal(paginas(await desenharDANFSe(minimo)), 1);

  const longo = nfse101()
    .replace('Descricao do Servico\\nSegunda linha', Array.from({ length: 40 }, (_, i) => `Linha ${i} da descricao`).join('\\n'))
    .replace('Informacoes complementares', 'Texto longo '.repeat(400).trim());
  const pdf = await desenharDANFSe(longo);
  assert.equal(paginas(pdf), 1);
  saida('DANFSe-longo.pdf', pdf);
});

test('DANFSe 1.02: chave alfanumérica sem o prefixo NFS; linhas em branco da descrição colapsam', () => {
  const chave = '14001592299999999999999000000000002522' + '09AB7' + '3'.repeat(7);
  const xml = nfse101().replace(/Id="NFS\d+"/, `Id="NFS${chave}"`).replace(/<xDescServ>[^]*?<\/xDescServ>/, '<xDescServ>A\n\n\nB</xDescServ>');
  const d = montarDados(xml, {});
  assert.equal(d.chave, chave);
  assert.match(d.servico.descricao, /^A\nB$/);
});
