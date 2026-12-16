import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarNFe } from '../../src/nfe/gerar.ts';
import { modulo11 } from '../../src/comum/util.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import type { ICMS, Imposto } from '../../src/nfe/model.ts';
import { validarXSD } from '../../src/comum/xsd.ts';
import { comAssinatura, GIBSCBS_RT, ref, referencia, referenciaRT, REFERENCIAS } from './apoio.ts';

// De <ide> até antes de <det (ou até o fim de infNFe, enquanto o gerador não tem det).
const cabecalho = (xml: string) => xml.match(/<ide>.*?(?=<det |<\/infNFe>)/)![0];
const id = (xml: string) => xml.match(/<infNFe Id="NFe(\d{44})" versao="4.00">/)![1]!;

test('cabeçalho igual ao do ACBr (NFe-Simples-CST00)', () => {
  const esperado = ref('NFe-Simples-CST00');
  const xml = gerarNFe(referencia());
  assert.equal(cabecalho(xml), cabecalho(esperado));
  assert.equal(id(xml), id(esperado));
  assert.ok(xml.startsWith('<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe Id="NFe'));
});

test('sem cNF, a chave muda a cada chamada e o cDV fecha', () => {
  const nfe = referencia();
  delete nfe.ide.cNF;
  const [a, b] = [gerarNFe(nfe), gerarNFe(nfe)];
  assert.notEqual(id(a), id(b));
  for (const xml of [a, b]) {
    const chave = id(xml);
    assert.equal(String(modulo11(chave.slice(0, 43))), chave[43]);
    assert.match(xml, new RegExp(`<cNF>${chave.slice(35, 43)}</cNF>`));
    assert.match(xml, new RegExp(`<cDV>${chave[43]}</cDV>`));
  }
});

test('nome do destinatário: fixo em homologação, o informado em produção', () => {
  const nfe = referencia();
  assert.match(gerarNFe(nfe), /<dest><CNPJ>05481336000137<\/CNPJ><xNome>NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL</);
  nfe.ide.tpAmb = '1';
  assert.match(gerarNFe(nfe), /<xNome>D\.J\. COM\. E LOCACAO DE SOFTWARES LTDA - ME<\/xNome><enderDest>/);
});

test('obrigatório vazio lança ErroDFe de validação', () => {
  const nfe = referencia();
  nfe.ide.natOp = '';
  assert.throws(() => gerarNFe(nfe), (e) => e instanceof ErroDFe && e.tipo === 'validacao' && /natOp/.test(e.message));
});

// Trechos esperados copiados de NFe-Completa-CST00.XML do ACBr.
test('NFref, retirada, entrega e autXML como no NFe-Completa do ACBr', () => {
  const nfe = referencia();
  nfe.ide.indIntermed = '1';
  nfe.ide.NFref = [
    { refNFe: '35240199999999999999550010000000031234567890' },
    { refNF: { cUF: 35, AAMM: '2401', CNPJ: '99999999999999', mod: '02', serie: 1, nNF: 1234 } },
    { refNFP: { cUF: 35, AAMM: '2401', CNPJCPF: '12345678901', IE: '123456789', mod: '04', serie: 1, nNF: 5678 } },
    { refECF: { mod: '2D', nECF: '1', nCOO: '123456' } },
  ];
  const local = { xLgr: 'Rua da Retirada', nro: '100', xCpl: 'Galpao 2', xBairro: 'Distrito Industrial', cMun: '3550308', xMun: 'Sao Paulo', UF: 'SP', cPais: '1058', xPais: 'BRASIL' };
  nfe.retirada = { CNPJCPF: '11111111000111', ...local };
  nfe.entrega = { CNPJCPF: '22222222000122', ...local, xLgr: ' ' };
  nfe.autXML = [{ CNPJCPF: '33333333000133' }, { CNPJCPF: '123456789' }];
  const xml = gerarNFe(nfe);
  assert.ok(xml.includes(
    '<indIntermed>1</indIntermed><procEmi>0</procEmi><verProc>1.0.0.0</verProc>' +
    '<NFref><refNFe>35240199999999999999550010000000031234567890</refNFe></NFref>' +
    '<NFref><refNF><cUF>35</cUF><AAMM>2401</AAMM><CNPJ>99999999999999</CNPJ><mod>02</mod><serie>1</serie><nNF>1234</nNF></refNF></NFref>' +
    '<NFref><refNFP><cUF>35</cUF><AAMM>2401</AAMM><CPF>12345678901</CPF><IE>123456789</IE><mod>04</mod><serie>1</serie><nNF>5678</nNF></refNFP></NFref>' +
    '<NFref><refECF><mod>2D</mod><nECF>001</nECF><nCOO>123456</nCOO></refECF></NFref></ide>',
  ));
  // entrega sem xLgr não sai; CPF de autXML é completado com zeros.
  assert.ok(xml.includes(
    '</dest><retirada><CNPJ>11111111000111</CNPJ><xLgr>Rua da Retirada</xLgr><nro>100</nro><xCpl>Galpao 2</xCpl>' +
    '<xBairro>Distrito Industrial</xBairro><cMun>3550308</cMun><xMun>Sao Paulo</xMun><UF>SP</UF><cPais>1058</cPais><xPais>BRASIL</xPais></retirada>' +
    '<autXML><CNPJ>33333333000133</CNPJ></autXML><autXML><CPF>00123456789</CPF></autXML><det nItem="1">',
  ));
});

test('destinatário no exterior e emitente sem IM', () => {
  const nfe = referencia();
  delete nfe.emit.IM;
  delete nfe.dest.IE;
  nfe.dest.enderDest = { ...nfe.dest.enderDest, cPais: '0132', xPais: 'ARGENTINA', CEP: undefined };
  const xml = gerarNFe(nfe);
  assert.doesNotMatch(xml, /<CNAE>/);
  assert.match(xml, /<dest><idEstrangeiro><\/idEstrangeiro><xNome>/);
  assert.match(xml, /<cMun>9999999<\/cMun><xMun>EXTERIOR<\/xMun><UF>EX<\/UF><cPais>0132<\/cPais><xPais>ARGENTINA<\/xPais>/);
  assert.match(xml, /<enderEmit>.*<cPais>1058<\/cPais>.*<\/enderEmit>/);
});

// --- Parte 03: item e ICMS do regime normal ---

const trecho = (xml: string, nome: string) => xml.match(new RegExp(`<${nome}>.*?</${nome}>`))![0];

/** O `<ICMS>` gerado para a referência CST00 com o ICMS trocado. */
function icms(i: ICMS, cUF = 35): string {
  const nfe = referencia();
  nfe.ide.cUF = cUF;
  nfe.det[0]!.imposto.ICMS = i;
  return trecho(gerarNFe(nfe), 'ICMS');
}

// O contrato do gerador da NF-e.
for (const nome of REFERENCIAS) {
  test(`gera o mesmo XML do ACBr (${nome})`, () => {
    assert.equal(gerarNFe(referencia(nome)), ref(nome).replace(/<\?xml[^>]*\?>/, '').trim());
  });
}

const xsd = (xml: string) => validarXSD(comAssinatura(xml), 'nfe/nfe_v4.00.xsd');

test('as referências passam no XSD', async () => {
  for (const nome of REFERENCIAS) assert.deepEqual(await xsd(gerarNFe(referencia(nome))), [], nome);
});

test('prod: SEM GTIN, CEST com seus dependentes, nItem em sequência e vTotTrib', () => {
  const nfe = referencia();
  const [a] = nfe.det;
  nfe.det.push(structuredClone(a!));
  Object.assign(a!.prod, { cEAN: ' ', cEANTrib: undefined, indEscala: 'S', CNPJFab: '11111111000111', vDesc: 1.5 });
  Object.assign(nfe.det[1]!.prod, { CEST: '01.001.00', indEscala: 'N', CNPJFab: '11111111000111' });
  nfe.det[1]!.imposto.vTotTrib = 12.34;
  const xml = gerarNFe(nfe);
  assert.match(xml, /<cEAN>SEM GTIN<\/cEAN>.*<cEANTrib>SEM GTIN<\/cEANTrib>.*<vDesc>1\.50<\/vDesc><indTot>1<\/indTot><\/prod>/);
  // Sem CEST, indEscala e CNPJFab não saem.
  assert.match(xml, /<det nItem="1"><prod>.*?<NCM>61051000<\/NCM><CFOP>/);
  assert.match(xml, /<det nItem="2"><prod>.*<NCM>61051000<\/NCM><CEST>0100100<\/CEST><indEscala>N<\/indEscala><CNPJFab>11111111000111<\/CNPJFab><CFOP>/);
  assert.match(xml, /<det nItem="2">.*<imposto><vTotTrib>12\.34<\/vTotTrib><ICMS>/);
});

// Esperados escritos à mão a partir de ACBrNFe.XmlWriter.pas. A validação no XSD fica para a parte 05.
const ST = { modBCST: '4', pMVAST: 40, vBCST: 140, pICMSST: 18, vICMSST: 7.2 } as const;
const ST_XML = '<modBCST>4</modBCST><pMVAST>40.0000</pMVAST><vBCST>140.00</vBCST><pICMSST>18.0000</pICMSST><vICMSST>7.20</vICMSST>';
const PROPRIO = { modBC: '3', vBC: 100, pICMS: 18, vICMS: 18 } as const;

test('ICMS30: ST, FCP ST e desoneração', () => {
  assert.equal(
    icms({ tipo: '30', orig: '0', ...ST, pRedBCST: 10, vFCPST: 2.8, vICMSDeson: 5, motDesICMS: '7' }),
    '<ICMS><ICMS30><orig>0</orig><CST>30</CST><modBCST>4</modBCST><pMVAST>40.0000</pMVAST><pRedBCST>10.0000</pRedBCST>' +
    '<vBCST>140.00</vBCST><pICMSST>18.0000</pICMSST><vICMSST>7.20</vICMSST>' +
    '<vBCFCPST>0.00</vBCFCPST><pFCPST>0.0000</pFCPST><vFCPST>2.80</vFCPST><vICMSDeson>5.00</vICMSDeson><motDesICMS>7</motDesICMS></ICMS30></ICMS>',
  );
});

test('ICMS40 serve os CST 40, 41 e 50', () => {
  assert.equal(icms({ tipo: '40', CST: '41', orig: '0' }), '<ICMS><ICMS40><orig>0</orig><CST>41</CST></ICMS40></ICMS>');
  assert.equal(
    icms({ tipo: '40', CST: '50', orig: '1', vICMSDeson: 3, motDesICMS: '9', indDeduzDeson: '0' }),
    '<ICMS><ICMS40><orig>1</orig><CST>50</CST><vICMSDeson>3.00</vICMSDeson><motDesICMS>9</motDesICMS><indDeduzDeson>0</indDeduzDeson></ICMS40></ICMS>',
  );
});

test('ICMS51: zeros saem em RJ, SP e PR; nas outras UFs, só o informado', () => {
  assert.equal(
    icms({ tipo: '51', orig: '0' }, 35),
    '<ICMS><ICMS51><orig>0</orig><CST>51</CST><pRedBC>0.0000</pRedBC><vBC>0.00</vBC><pICMS>0.0000</pICMS><vICMSOp>0.00</vICMSOp>' +
    '<pDif>0.0000</pDif><vICMSDif>0.00</vICMSDif><vICMS>0.00</vICMS></ICMS51></ICMS>',
  );
  assert.equal(icms({ tipo: '51', orig: '0' }, 31), '<ICMS><ICMS51><orig>0</orig><CST>51</CST></ICMS51></ICMS>');
  assert.equal(
    icms({ tipo: '51', orig: '0', ...PROPRIO, vICMS: 12, cBenefRBC: 'MG123456', vICMSOp: 18, pDif: 33.3333, vICMSDif: 6, pFCPDif: 1, vFCPDif: 0.5 }, 31),
    '<ICMS><ICMS51><orig>0</orig><CST>51</CST><modBC>3</modBC><cBenefRBC>MG123456</cBenefRBC><vBC>100.00</vBC><pICMS>18.0000</pICMS>' +
    '<vICMSOp>18.00</vICMSOp><pDif>33.3333</pDif><vICMSDif>6.00</vICMSDif><vICMS>12.00</vICMS>' +
    '<pFCPDif>1.0000</pFCPDif><vFCPDif>0.50</vFCPDif></ICMS51></ICMS>',
  );
});

test('ICMS60 com retenção, FCP retido e ICMS efetivo', () => {
  assert.equal(
    icms({ tipo: '60', orig: '0', vBCSTRet: 100, pST: 18, vICMSSTRet: 18, vFCPSTRet: 2, vBCEfet: 90, pICMSEfet: 18, vICMSEfet: 16.2 }),
    '<ICMS><ICMS60><orig>0</orig><CST>60</CST><vBCSTRet>100.00</vBCSTRet><pST>18.0000</pST><vICMSSTRet>18.00</vICMSSTRet>' +
    '<vBCFCPSTRet>0.00</vBCFCPSTRet><pFCPSTRet>0.0000</pFCPSTRet><vFCPSTRet>2.00</vFCPSTRet>' +
    '<pRedBCEfet>0.0000</pRedBCEfet><vBCEfet>90.00</vBCEfet><pICMSEfet>18.0000</pICMSEfet><vICMSEfet>16.20</vICMSEfet></ICMS60></ICMS>',
  );
});

test('ICMS70: próprio com redução, FCP, ST e as duas desonerações', () => {
  assert.equal(
    icms({ tipo: '70', orig: '0', ...PROPRIO, pRedBC: 10, vBCFCP: 100, pFCP: 2, vFCP: 2, ...ST, vICMSDeson: 1, motDesICMS: '9', vICMSSTDeson: 2, motDesICMSST: '7' }),
    '<ICMS><ICMS70><orig>0</orig><CST>70</CST><modBC>3</modBC><pRedBC>10.0000</pRedBC><vBC>100.00</vBC><pICMS>18.0000</pICMS><vICMS>18.00</vICMS>' +
    `<vBCFCP>100.00</vBCFCP><pFCP>2.0000</pFCP><vFCP>2.00</vFCP>${ST_XML}` +
    '<vICMSDeson>1.00</vICMSDeson><motDesICMS>9</motDesICMS><vICMSSTDeson>2.00</vICMSSTDeson><motDesICMSST>7</motDesICMSST></ICMS70></ICMS>',
  );
});

test('ICMS90: cada bloco só sai com valor; pMVAST com 2 casas', () => {
  assert.equal(icms({ tipo: '90', orig: '0' }), '<ICMS><ICMS90><orig>0</orig><CST>90</CST></ICMS90></ICMS>');
  assert.equal(
    icms({ tipo: '90', orig: '0', ...PROPRIO, pRedBC: 5, vICMSOp: 18, pDif: 10, vICMSDif: 1.8, pFCP: 2, ...ST, vICMSSTDeson: 1, motDesICMSST: '7' }),
    '<ICMS><ICMS90><orig>0</orig><CST>90</CST><modBC>3</modBC><vBC>100.00</vBC><pRedBC>5.0000</pRedBC><pICMS>18.0000</pICMS>' +
    '<vICMSOp>18.00</vICMSOp><pDif>10.0000</pDif><vICMSDif>1.80</vICMSDif><vICMS>18.00</vICMS><vBCFCP>0.00</vBCFCP><pFCP>2.0000</pFCP><vFCP>0.00</vFCP>' +
    '<modBCST>4</modBCST><pMVAST>40.00</pMVAST><vBCST>140.00</vBCST><pICMSST>18.0000</pICMSST><vICMSST>7.20</vICMSST>' +
    '<vICMSSTDeson>1.00</vICMSSTDeson><motDesICMSST>7</motDesICMSST></ICMS90></ICMS>',
  );
});

test('ICMSPart (CST 10) e ICMSST (repasse)', () => {
  assert.equal(
    icms({ tipo: 'Part', CST: '10', orig: '0', ...PROPRIO, pRedBC: 5, ...ST, pBCOp: 50, UFST: 'RJ' }),
    '<ICMS><ICMSPart><orig>0</orig><CST>10</CST><modBC>3</modBC><vBC>100.00</vBC><pRedBC>5.00</pRedBC><pICMS>18.0000</pICMS><vICMS>18.00</vICMS>' +
    `${ST_XML}<pBCOp>50.0000</pBCOp><UFST>RJ</UFST></ICMSPart></ICMS>`,
  );
  assert.equal(
    icms({ tipo: 'ST', CST: '60', orig: '0', vBCSTRet: 100, pST: 18, vICMSSTRet: 18, vBCSTDest: 0, vICMSSTDest: 0 }),
    '<ICMS><ICMSST><orig>0</orig><CST>60</CST><vBCSTRet>100.00</vBCSTRet><pST>18.0000</pST><vICMSSTRet>18.00</vICMSSTRet>' +
    '<vBCSTDest>0.00</vBCSTDest><vICMSSTDest>0.00</vICMSSTDest></ICMSST></ICMS>',
  );
});

test('ICMS obrigatório vazio lança ErroDFe de validação', () => {
  assert.throws(
    () => icms({ tipo: '90', orig: '0', vBC: 100 }),
    (e) => e instanceof ErroDFe && e.tipo === 'validacao' && /modBC/.test(e.message),
  );
});

// --- Parte 04: demais tributos do item. Esperados escritos à mão a partir do ACBrNFe.XmlWriter.pas. ---

/** O `<imposto>` da referência CST00 com os campos trocados. */
function imposto(troca: Partial<Imposto>): string {
  const nfe = referencia();
  Object.assign(nfe.det[0]!.imposto, troca);
  return trecho(gerarNFe(nfe), 'imposto');
}

test('ICMS monofásico: 02, 53 (pDif 100 com 2 casas) e 61', () => {
  assert.equal(
    icms({ tipo: '02', orig: '0', qBCMono: 100, adRemICMS: 1.5, vICMSMono: 150 }),
    '<ICMS><ICMS02><orig>0</orig><CST>02</CST><qBCMono>100.0000</qBCMono><adRemICMS>1.5000</adRemICMS><vICMSMono>150.00</vICMSMono></ICMS02></ICMS>',
  );
  assert.equal(
    icms({ tipo: '53', orig: '0', qBCMono: 100, adRemICMS: 1.5, vICMSMonoOp: 150, pDif: 100, vICMSMonoDif: 150 }),
    '<ICMS><ICMS53><orig>0</orig><CST>53</CST><qBCMono>100.0000</qBCMono><adRemICMS>1.5000</adRemICMS><vICMSMonoOp>150.00</vICMSMonoOp>' +
    '<pDif>100.00</pDif><vICMSMonoDif>150.00</vICMSMonoDif></ICMS53></ICMS>',
  );
  assert.equal(
    icms({ tipo: '61', orig: '0', qBCMonoRet: 100, adRemICMSRet: 1.5, vICMSMonoRet: 150 }),
    '<ICMS><ICMS61><orig>0</orig><CST>61</CST><qBCMonoRet>100.0000</qBCMonoRet><adRemICMSRet>1.5000</adRemICMSRet><vICMSMonoRet>150.00</vICMSMonoRet></ICMS61></ICMS>',
  );
});

test('Simples Nacional: SN102 leva o CSOSN informado; SN202 só o ST; SN900 vazio', () => {
  assert.equal(icms({ tipo: 'SN102', CSOSN: '400', orig: '0' }), '<ICMS><ICMSSN102><orig>0</orig><CSOSN>400</CSOSN></ICMSSN102></ICMS>');
  assert.equal(icms({ tipo: 'SN202', CSOSN: '203', orig: '0', ...ST }), `<ICMS><ICMSSN202><orig>0</orig><CSOSN>203</CSOSN>${ST_XML}</ICMSSN202></ICMS>`);
  assert.equal(icms({ tipo: 'SN900', orig: '0' }), '<ICMS><ICMSSN900><orig>0</orig><CSOSN>900</CSOSN></ICMSSN900></ICMS>');
});

test('IPI: tributado por alíquota e por unidade, não tributado, cEnq padrão 999', () => {
  assert.match(
    imposto({ IPI: { CST: '50', cEnq: '301', vBC: 100, pIPI: 10, vIPI: 10, CNPJProd: '11111111000111', cSelo: 'AB', qSelo: 3 } }),
    /<\/ICMS><IPI><CNPJProd>11111111000111<\/CNPJProd><cSelo>AB<\/cSelo><qSelo>3<\/qSelo><cEnq>301<\/cEnq><IPITrib><CST>50<\/CST><vBC>100\.00<\/vBC><pIPI>10\.0000<\/pIPI><vIPI>10\.00<\/vIPI><\/IPITrib><\/IPI><PIS>/,
  );
  assert.match(
    imposto({ IPI: { CST: '99', qUnid: 2, vUnid: 1.5, vIPI: 3 } }),
    /<IPI><cEnq>999<\/cEnq><IPITrib><CST>99<\/CST><qUnid>2\.0000<\/qUnid><vUnid>1\.5000<\/vUnid><vIPI>3\.00<\/vIPI><\/IPITrib><\/IPI>/,
  );
  assert.match(imposto({ IPI: { CST: '53', vBC: 100 } }), /<IPI><cEnq>999<\/cEnq><IPINT><CST>53<\/CST><\/IPINT><\/IPI>/);
});

test('PIS e COFINS: Aliq, Qtde, NT e Outr por quantidade; ST e a ordem dentro de imposto', () => {
  assert.equal(
    imposto({
      PIS: { CST: '01', vBC: 100, aliq: 1.65, valor: 1.65 },
      PISST: { vBC: 100, aliq: 1.65, valor: 1.65, indSoma: '1' },
      COFINS: { CST: '03', qBCProd: 2, vAliqProd: 0.5, valor: 1 },
      COFINSST: { qBCProd: 2, vAliqProd: 0.5, valor: 1 },
    }).replace(/<ICMS>.*<\/ICMS>/, ''),
    '<imposto><PIS><PISAliq><CST>01</CST><vBC>100.00</vBC><pPIS>1.6500</pPIS><vPIS>1.65</vPIS></PISAliq></PIS>' +
    '<PISST><vBC>100.00</vBC><pPIS>1.6500</pPIS><vPIS>1.65</vPIS><indSomaPISST>1</indSomaPISST></PISST>' +
    '<COFINS><COFINSQtde><CST>03</CST><qBCProd>2.0000</qBCProd><vAliqProd>0.5000</vAliqProd><vCOFINS>1.00</vCOFINS></COFINSQtde></COFINS>' +
    '<COFINSST><qBCProd>2.0000</qBCProd><vAliqProd>0.5000</vAliqProd><vCOFINS>1.00</vCOFINS></COFINSST></imposto>',
  );
  const xml = imposto({ PIS: { CST: '07' }, COFINS: { CST: '98', qBCProd: 2, vAliqProd: 0.5, valor: 1 }, PISST: { valor: 5 } });
  assert.match(xml, /<PIS><PISNT><CST>07<\/CST><\/PISNT><\/PIS><COFINS><COFINSOutr><CST>98<\/CST><qBCProd>2\.0000<\/qBCProd>/);
  // PISST só com o valor não sai, como no ACBr.
  assert.doesNotMatch(xml, /PISST/);
});

test('ICMSUFDest some com pICMSInterPart zero', () => {
  const uf = { vBCUFDest: 100, pICMSUFDest: 18, pICMSInter: 12, pICMSInterPart: 100, vICMSUFDest: 6, vICMSUFRemet: 0 };
  assert.match(
    imposto({ ICMSUFDest: uf }),
    /<\/COFINS><ICMSUFDest><vBCUFDest>100\.00<\/vBCUFDest><vBCFCPUFDest>0\.00<\/vBCFCPUFDest><pFCPUFDest>0\.0000<\/pFCPUFDest><pICMSUFDest>18\.0000<\/pICMSUFDest><pICMSInter>12\.00<\/pICMSInter><pICMSInterPart>100\.0000<\/pICMSInterPart><vFCPUFDest>0\.00<\/vFCPUFDest><vICMSUFDest>6\.00<\/vICMSUFDest><vICMSUFRemet>0\.00<\/vICMSUFRemet><\/ICMSUFDest><\/imposto>/,
  );
  assert.doesNotMatch(imposto({ ICMSUFDest: { ...uf, pICMSInterPart: 0 } }), /ICMSUFDest/);
});

test('impostoDevol some com pDevol zero; obsItem e gCred (no máximo 4)', () => {
  const nfe = referencia();
  const d = nfe.det[0]!;
  d.impostoDevol = { pDevol: 50, vIPIDevol: 2.5 };
  d.obsItem = { obsCont: { xCampo: 'campo', xTexto: 'texto' }, obsFisco: { xCampo: 'fisco', xTexto: '' } };
  const cred = { cCredPresumido: 'SP000001', pCredPresumido: 3, vCredPresumido: 3 };
  d.prod.gCred = [cred];
  const xml = gerarNFe(nfe);
  assert.match(xml, /<\/imposto><impostoDevol><pDevol>50\.00<\/pDevol><IPI><vIPIDevol>2\.50<\/vIPIDevol><\/IPI><\/impostoDevol><infAdProd>[^<]*<\/infAdProd><obsItem><obsCont xCampo="campo"><xTexto>texto<\/xTexto><\/obsCont><\/obsItem><\/det>/);
  assert.match(xml, /<NCM>61051000<\/NCM><gCred><cCredPresumido>SP000001<\/cCredPresumido><pCredPresumido>3\.0000<\/pCredPresumido><vCredPresumido>3\.00<\/vCredPresumido><\/gCred><CFOP>/);
  d.impostoDevol.pDevol = 0;
  assert.doesNotMatch(gerarNFe(nfe), /impostoDevol/);
  d.prod.gCred = Array(5).fill(cred);
  assert.throws(() => gerarNFe(nfe), (e) => e instanceof ErroDFe && e.tipo === 'validacao' && /gCred/.test(e.message));
});

// --- Parte 05: totais e fechamento ---

test('ICMS sem referência do ACBr passam no XSD', async () => {
  const casos: ICMS[] = [
    { tipo: '30', orig: '0', ...ST, pRedBCST: 10, vFCPST: 2.8, vICMSDeson: 5, motDesICMS: '7' },
    { tipo: '40', CST: '50', orig: '1', vICMSDeson: 3, motDesICMS: '9', indDeduzDeson: '0' },
    { tipo: '51', orig: '0' },
    { tipo: '51', orig: '0', ...PROPRIO, vICMS: 12, cBenefRBC: 'SP123456', vICMSOp: 18, pDif: 33.3333, vICMSDif: 6, pFCPDif: 1, vFCPDif: 0.5 },
    { tipo: '60', orig: '0', vBCSTRet: 100, pST: 18, vICMSSTRet: 18, vFCPSTRet: 2, vBCEfet: 90, pICMSEfet: 18, vICMSEfet: 16.2 },
    { tipo: '70', orig: '0', ...PROPRIO, pRedBC: 10, vBCFCP: 100, pFCP: 2, vFCP: 2, ...ST, vICMSDeson: 1, motDesICMS: '9', vICMSSTDeson: 2, motDesICMSST: '9' },
    { tipo: '90', orig: '0' },
    { tipo: '90', orig: '0', ...PROPRIO, pRedBC: 5, vICMSOp: 18, pDif: 10, vICMSDif: 1.8, pFCP: 2, ...ST, vICMSSTDeson: 1, motDesICMSST: '9' },
    { tipo: 'Part', CST: '10', orig: '0', ...PROPRIO, pRedBC: 5, ...ST, pBCOp: 50, UFST: 'RJ' },
    { tipo: 'ST', CST: '60', orig: '0', vBCSTRet: 100, pST: 18, vICMSSTRet: 18, vBCSTDest: 0, vICMSSTDest: 0 },
    { tipo: '02', orig: '0', qBCMono: 100, adRemICMS: 1.5, vICMSMono: 150 },
    { tipo: '53', orig: '0', qBCMono: 100, adRemICMS: 1.5, vICMSMonoOp: 150, pDif: 100, vICMSMonoDif: 150 },
    { tipo: '61', orig: '0', qBCMonoRet: 100, adRemICMSRet: 1.5, vICMSMonoRet: 150 },
    { tipo: 'SN102', CSOSN: '400', orig: '0' },
    { tipo: 'SN202', CSOSN: '203', orig: '0', ...ST },
    { tipo: 'SN900', orig: '0' },
  ];
  for (const i of casos) {
    const nfe = referencia();
    nfe.det[0]!.imposto.ICMS = i;
    assert.deepEqual(await xsd(gerarNFe(nfe)), [], JSON.stringify(i));
  }
});

test('todos os grupos opcionais: XML esperado e XSD', async () => {
  const nfe = referencia();
  const d = nfe.det[0]!;
  Object.assign(d.prod, { CEST: '0100100', indEscala: 'S', gCred: [{ cCredPresumido: 'SP000001', pCredPresumido: 3, vCredPresumido: 3 }] });
  Object.assign(d.imposto, {
    vTotTrib: 30,
    IPI: { CST: '50', cEnq: '301', vBC: 100, pIPI: 10, vIPI: 10 },
    PIS: { CST: '01', vBC: 100, aliq: 1.65, valor: 1.65 },
    PISST: { vBC: 100, aliq: 1.65, valor: 1.65, indSoma: '1' },
    COFINS: { CST: '03', qBCProd: 2, vAliqProd: 0.5, valor: 1 },
    COFINSST: { qBCProd: 2, vAliqProd: 0.5, valor: 1 },
    ICMSUFDest: { vBCUFDest: 100, pICMSUFDest: 18, pICMSInter: 12, pICMSInterPart: 100, vICMSUFDest: 6, vICMSUFRemet: 0 },
  });
  d.impostoDevol = { pDevol: 50, vIPIDevol: 2.5 };
  d.obsItem = { obsCont: { xCampo: 'campo', xTexto: 'texto' } };
  nfe.ide.indIntermed = '1';
  nfe.autXML = [{ CNPJCPF: '33333333000133' }];
  nfe.total = {
    vProdLiqTot: 100,
    ICMSTot: { vBC: 100, vICMS: 18, vFCPUFDest: 1, vICMSUFDest: 6, vICMSUFRemet: 0, qBCMono: 10, vICMSMono: 15, vProd: 100, vNF: 100, vTotTrib: 30 },
    retTrib: { vRetPIS: 0.65, vBCIRRF: 100, vIRRF: 1.5 },
  };
  nfe.transp = {
    modFrete: '1',
    transporta: { CNPJCPF: '11.111.111/0001-11', xNome: 'Transportadora', IE: 'ISENTO', xEnder: 'Rua A, 1', xMun: 'Sao Paulo', UF: 'SP' },
    retTransp: { vServ: 50, vBCRet: 50, pICMSRet: 12, vICMSRet: 6, CFOP: '5.352', cMunFG: '3550308' },
    veicTransp: { placa: 'ABC1D23', UF: 'SP', RNTC: '12345678' },
    reboque: [{ placa: 'XYZ9876' }],
    vol: [{ qVol: 2, esp: 'CAIXA', pesoL: 1.5, lacres: ['L1', 'L2'] }, {}],
  };
  nfe.cobr = { dup: [{ nDup: '001', dVenc: '2024-08-24', vDup: 100 }] };
  nfe.pag = {
    detPag: [{
      tPag: '99', xPag: 'Outro meio', vPag: 120, dPag: '2024-08-14', CNPJPag: '22222222000122', UFPag: 'SP',
      card: { tpIntegra: '2', CNPJReceb: '33333333000133', idTermPag: 'T1' },
    }],
    vTroco: 20,
  };
  nfe.infIntermed = { CNPJ: '44444444000144', idCadIntTran: 'loja-1' };
  nfe.infAdic = { infAdFisco: 'Fisco', infCpl: 'Complemento', obsCont: [{ xCampo: 'A', xTexto: 'B' }], procRef: [{ nProc: '123', indProc: '0', tpAto: '08' }] };
  nfe.compra = { xPed: 'PED-1' };
  nfe.infRespTec = { CNPJ: '55555555000155', xContato: 'Fulano', email: 'fulano@empresa.com.br', fone: '(11) 9999-0000' };
  const xml = gerarNFe(nfe);
  assert.equal(
    xml.match(/<\/det>(.*)<\/infNFe>/)![1],
    '<total><vProdLiqTot>100.00</vProdLiqTot><ICMSTot><vBC>100.00</vBC><vICMS>18.00</vICMS><vICMSDeson>0.00</vICMSDeson>' +
    '<vFCPUFDest>1.00</vFCPUFDest><vICMSUFDest>6.00</vICMSUFDest><vFCP>0.00</vFCP><vBCST>0.00</vBCST><vST>0.00</vST>' +
    '<vFCPST>0.00</vFCPST><vFCPSTRet>0.00</vFCPSTRet><qBCMono>10.00</qBCMono><vICMSMono>15.00</vICMSMono><vProd>100.00</vProd>' +
    '<vFrete>0.00</vFrete><vSeg>0.00</vSeg><vDesc>0.00</vDesc><vII>0.00</vII><vIPI>0.00</vIPI><vIPIDevol>0.00</vIPIDevol>' +
    '<vPIS>0.00</vPIS><vCOFINS>0.00</vCOFINS><vOutro>0.00</vOutro><vNF>100.00</vNF><vTotTrib>30.00</vTotTrib></ICMSTot>' +
    '<retTrib><vRetPIS>0.65</vRetPIS><vBCIRRF>100.00</vBCIRRF><vIRRF>1.50</vIRRF></retTrib></total>' +
    '<transp><modFrete>1</modFrete><transporta><CNPJ>11111111000111</CNPJ><xNome>Transportadora</xNome><IE>ISENTO</IE>' +
    '<xEnder>Rua A, 1</xEnder><xMun>Sao Paulo</xMun><UF>SP</UF></transporta>' +
    '<retTransp><vServ>50.00</vServ><vBCRet>50.00</vBCRet><pICMSRet>12.00</pICMSRet><vICMSRet>6.00</vICMSRet><CFOP>5352</CFOP><cMunFG>3550308</cMunFG></retTransp>' +
    '<veicTransp><placa>ABC1D23</placa><UF>SP</UF><RNTC>12345678</RNTC></veicTransp><reboque><placa>XYZ9876</placa></reboque>' +
    '<vol><qVol>2</qVol><esp>CAIXA</esp><pesoL>1.500</pesoL><lacres><nLacre>L1</nLacre></lacres><lacres><nLacre>L2</nLacre></lacres></vol>' +
    '<vol><qVol>0</qVol></vol></transp>' +
    '<cobr><dup><nDup>001</nDup><dVenc>2024-08-24</dVenc><vDup>100.00</vDup></dup></cobr>' +
    '<pag><detPag><tPag>99</tPag><xPag>Outro meio</xPag><vPag>120.00</vPag><dPag>2024-08-14</dPag><CNPJPag>22222222000122</CNPJPag><UFPag>SP</UFPag>' +
    '<card><tpIntegra>2</tpIntegra><CNPJReceb>33333333000133</CNPJReceb><idTermPag>T1</idTermPag></card></detPag><vTroco>20.00</vTroco></pag>' +
    '<infIntermed><CNPJ>44444444000144</CNPJ><idCadIntTran>loja-1</idCadIntTran></infIntermed>' +
    '<infAdic><infAdFisco>Fisco</infAdFisco><infCpl>Complemento</infCpl><obsCont xCampo="A"><xTexto>B</xTexto></obsCont>' +
    '<procRef><nProc>123</nProc><indProc>0</indProc><tpAto>08</tpAto></procRef></infAdic>' +
    '<compra><xPed>PED-1</xPed></compra>' +
    '<infRespTec><CNPJ>55555555000155</CNPJ><xContato>Fulano</xContato><email>fulano@empresa.com.br</email><fone>1199990000</fone></infRespTec>',
  );
  assert.deepEqual(await xsd(xml), []);
});

test('cobr some sem fatura e sem duplicata; fatura sai com os quatro campos', () => {
  const nfe = referencia();
  nfe.cobr = { dup: [] };
  assert.doesNotMatch(gerarNFe(nfe), /<cobr>/);
  delete nfe.cobr;
  assert.match(gerarNFe(nfe), /<\/transp><pag>/);
  nfe.cobr = { fat: { nFat: '1', vOrig: 10, vLiq: 10 } };
  assert.match(gerarNFe(nfe), /<cobr><fat><nFat>1<\/nFat><vOrig>10\.00<\/vOrig><vDesc>0\.00<\/vDesc><vLiq>10\.00<\/vLiq><\/fat><\/cobr>/);
  nfe.cobr.fat!.nFat = '';
  assert.throws(() => gerarNFe(nfe), (e) => e instanceof ErroDFe && e.tipo === 'validacao' && /nFat/.test(e.message));
});

// --- Parte 06: reforma tributária ---

/**
 * Os NFe-Simples-RT-* do ACBr seguem um layout anterior ao do writer e do XSD. Vale o writer:
 * - `pISEspec` não existe mais (o writer gera `adRemIS`);
 * - `vIBS` entre `gIBSMun` e `gCBS` falta no XML (o modelo usa 200.00);
 * - `gIBSCredPres`/`gCBSCredPres` dentro de `gIBSCBS` viraram `gCredPresOper`, fora dele;
 * - `ide/gPagAntecipado` não sai mais (regra BC01-10, r49825);
 * - `competApur` entrou em `gTransfCred` e `pIS` passou a 4 casas (r49825);
 * - monofásico (CST 620) e `gCredPresIBSZFM` (CST 810) estão fora do escopo: sem IBSCBS, sem IBSCBSTot.
 */
function comoNoWriter(xml: string): string {
  let r = xml.replace(/<\?xml[^>]*\?>/, '').trim()
    .replace(/<pISEspec>[^<]*<\/pISEspec>/, '')
    .replace('</gIBSMun><gCBS><pCBS>', '</gIBSMun><vIBS>200.00</vIBS><gCBS><pCBS>')
    .replace(/<gIBSCredPres>.*?<\/gCBSCredPres>/, '')
    .replace(/<gPagAntecipado>.*?<\/gPagAntecipado>/, '')
    .replace('<gTransfCred>', '<gTransfCred><competApur>2026-01</competApur>')
    .replace(/<pIS>(\d+\.\d\d)<\/pIS>/, '<pIS>$100</pIS>');
  if (/<CST>(620|810)<\/CST>/.test(r)) r = r.replace(/<IBSCBS>.*?<\/IBSCBS>/, '').replace(/<IBSCBSTot>.*?<\/IBSCBSTot>/, '');
  return r;
}

for (const nome of REFERENCIAS) {
  const rt = nome.replace('Simples-', 'Simples-RT-');
  test(`gera o mesmo XML do ACBr (${rt}, ajustado ao writer)`, () => {
    assert.equal(gerarNFe(referenciaRT(nome)), comoNoWriter(ref(rt)));
  });
}

test('as referências RT passam no XSD', async () => {
  for (const nome of REFERENCIAS) assert.deepEqual(await xsd(gerarNFe(referenciaRT(nome))), [], nome);
});

test('IBSCBSTot some quando nenhum item tem IBSCBS; ISTot some sem vIS', () => {
  const nfe = referenciaRT('NFe-Simples-CST00');
  delete nfe.det[0]!.imposto.IBSCBS;
  nfe.total.ISTot = { vIS: 0 };
  const xml = gerarNFe(nfe);
  assert.doesNotMatch(xml, /IBSCBSTot|ISTot/);
  assert.match(xml, /<\/ICMSTot><vNFTot>100\.00<\/vNFTot><\/total>/);
  // Item com IBSCBS e sem totais informados: só vBCIBSCBS zerado, como no ACBr.
  nfe.det[0]!.imposto.IBSCBS = { CST: '410', cClassTrib: '410001' };
  delete nfe.total.IBSCBSTot;
  assert.match(gerarNFe(nfe), /<IBSCBSTot><vBCIBSCBS>0\.00<\/vBCIBSCBS><\/IBSCBSTot>/);
});

test('IS só com vBCIS; gCompraGov só com pRedutor, e sem ele gRed e gTribCompraGov não são forçados', () => {
  const nfe = referenciaRT('NFe-Simples-CST00');
  nfe.det[0]!.imposto.IS!.vBCIS = 0;
  nfe.ide.gCompraGov!.pRedutor = 0;
  const g = nfe.det[0]!.imposto.IBSCBS!.gIBSCBS!;
  delete g.gIBSUF.gRed;
  const xml = gerarNFe(nfe);
  assert.doesNotMatch(xml, /<IS>|gCompraGov|gTribCompraGov/);
  assert.match(xml, /<gIBSUF><pIBSUF>5\.0000<\/pIBSUF><gDif>.*?<\/gDevTrib><vIBSUF>/);
  // Com compra governamental, gRed e gTribCompraGov são obrigatórios.
  nfe.ide.gCompraGov!.pRedutor = 5;
  const erro = (campo: string) => (e: unknown) => e instanceof ErroDFe && e.tipo === 'validacao' && e.message.includes(campo);
  assert.throws(() => gerarNFe(nfe), erro('pRedAliq'));
  g.gIBSUF.gRed = { pRedAliq: 5, pAliqEfet: 5 };
  delete g.gTribCompraGov;
  assert.throws(() => gerarNFe(nfe), erro('pAliqIBSUF'));
});

test('nota de crédito e de débito: só IBS/CBS, salvo as exceções', () => {
  const nfe = referenciaRT('NFe-Simples-CST00');
  const imp = nfe.det[0]!.imposto;
  imp.IPI = { CST: '53' };
  nfe.ide.finNFe = '5';
  nfe.ide.tpNFCredito = '01';
  nfe.ide.tpNFDebito = '01'; // não sai: finNFe é crédito
  let xml = gerarNFe(nfe);
  assert.match(xml, /<finNFe>5<\/finNFe><tpNFCredito>01<\/tpNFCredito><indFinal>/);
  assert.match(xml, /<imposto><IS>/);
  // Redução de valores (04) mantém os tributos antigos.
  nfe.ide.tpNFCredito = '04';
  assert.match(gerarNFe(nfe), /<imposto><ICMS>.*<IPI>.*<PIS>.*<COFINS>.*<IS>/);
  // Débito de pagamento antecipado (NT 2026.008): ICMS previsto e IPI também saem.
  Object.assign(nfe.ide, { finNFe: '6', tpNFDebito: '06' });
  imp.ICMS = { tipo: 'PrevistoPagtoAntecip', vICMSPrevisto: 18 };
  xml = gerarNFe(nfe);
  assert.match(xml, /<finNFe>6<\/finNFe><tpNFDebito>06<\/tpNFDebito><indFinal>/);
  assert.match(xml, /<imposto><ICMS><ICMSPrevistoPagtoAntecip><vICMSPrevisto>18\.00<\/vICMSPrevisto><\/ICMSPrevistoPagtoAntecip><\/ICMS><IPI>.*<PIS>/);
  // Recebimento de compra governamental se comporta como crédito.
  Object.assign(nfe.ide, { finNFe: '1', tpNFDebito: undefined, tpNFCredito: undefined });
  nfe.ide.gCompraGov!.tpOperGov = '2';
  assert.match(gerarNFe(nfe), /<imposto><IS>/);
});

test('NT 2026/005 e 2026.008: tpRegimeIBSCBS, cAtivSN, gTribSN, ICMS previsto e emitente sem IE passam no XSD', async () => {
  const nfe = referenciaRT('NFe-Simples-CST00');
  delete nfe.ide.gCompraGov;
  Object.assign(nfe.ide, { finNFe: '6', tpNFDebito: '06' });
  nfe.emit.tpRegimeIBSCBS = '2';
  nfe.emit.regrasNT2026005 = true;
  const [d] = nfe.det;
  d!.prod.cAtivSN = '01';
  d!.imposto.ICMS = { tipo: 'PrevistoPagtoAntecip', vICMSPrevisto: 18 };
  const ibscbs = d!.imposto.IBSCBS!;
  delete ibscbs.gIBSCBS!.gTribCompraGov;
  ibscbs.gTribSN = { gIBSSN: { pIBSSN: 2, vIBSSN: 2 }, gCBSSN: { pCBSSN: 0, vCBSSN: 0 } };
  ibscbs.gEstornoCred = { vIBSEstCred: 1, vCBSEstCred: 1 };
  nfe.total.IBSCBSTot!.gEstornoCred = { vIBSEstCred: 1, vCBSEstCred: 1 };
  nfe.total.IBSCBSTot!.gTribSN = { vIBSSN: 2 };
  let xml = gerarNFe(nfe);
  assert.match(xml, /<CRT>\d<\/CRT><tpRegimeIBSCBS>2<\/tpRegimeIBSCBS><\/emit>/);
  assert.match(xml, /<indTot>1<\/indTot><cAtivSN>01<\/cAtivSN>/);
  // CRT 3 com regime 2: gIBSSN e gCBSSN saem, o zerado também (NT 2026/005, r49538).
  assert.match(xml, /<\/gIBSCBS><gTribSN><gIBSSN><pIBSSN>2\.0000<\/pIBSSN><vIBSSN>2\.00<\/vIBSSN><\/gIBSSN><gCBSSN><pCBSSN>0\.0000<\/pCBSSN><vCBSSN>0\.00<\/vCBSSN><\/gCBSSN><\/gTribSN><gEstornoCred>/);
  // Na NF-e, o gTribSN do total vem depois de gEstornoCred.
  assert.match(xml, /<\/gEstornoCred><gTribSN><vIBSSN>2\.00<\/vIBSSN><vCBSSN>0\.00<\/vCBSSN><\/gTribSN><\/IBSCBSTot>/);
  assert.deepEqual(await xsd(xml), []);
  // Emitente sem IE: nem a IE nem o grupo ICMS saem.
  nfe.emit.IE = '';
  xml = gerarNFe(nfe);
  assert.match(xml, /<\/enderEmit><IM>/);
  assert.doesNotMatch(xml, /<ICMS>/);
  assert.deepEqual(await xsd(xml), []);
});

test('demais grupos da reforma: XML esperado e XSD', async () => {
  const nfe = referenciaRT('NFe-Simples-CST00');
  // Perda em estoque: nota de débito que mantém o ICMS e gera gEstornoCred mesmo sem valor.
  Object.assign(nfe.ide, { finNFe: '6', tpNFDebito: '07' });
  delete nfe.ide.gCompraGov;
  const [a] = nfe.det;
  Object.assign(a!.prod, { vUnComLiq: 95.5, vProdLiq: 95.5, indBemMovelUsado: '1' });
  a!.imposto.IS!.adRemIS = 1.5;
  const g = structuredClone(GIBSCBS_RT);
  delete g.gTribCompraGov;
  g.gCBS.gDevTrib = { pDevTrib: 10, vDevTrib: 5 };
  a!.imposto.IBSCBS = {
    CST: '000', cClassTrib: '000001', indDoacao: true, gIBSCBS: g,
    gCredPresOper: { vBCCredPres: 100, cCredPres: '01', gIBSCredPres: { pCredPres: 5, vCredPres: 5 }, gCBSCredPres: { pCredPres: 5, vCredPres: 5, vCredPresCondSus: 5 } },
  };
  const b = structuredClone(a!);
  b.imposto.IBSCBS = { CST: '811', cClassTrib: '811001', gAjusteCompet: { competApur: '2026-10', vIBS: 10, vCBS: 20 }, gIBSCBS: g };
  nfe.det.push(b);
  nfe.total.IBSCBSTot!.gEstornoCred = { vIBSEstCred: 1 };
  nfe.gPgto = [{ nPag: 1, idTransacao: 'TX01', tpMeioPgto: '17', CNPJReceb: '11111111000111', CNPJBasePSP: '22222222' }];
  const xml = gerarNFe(nfe);
  assert.match(xml, /<vProd>100\.00<\/vProd><vUnComLiq>95\.5000000000<\/vUnComLiq><vProdLiq>95\.50<\/vProdLiq><cEANTrib>/);
  assert.match(xml, /<indTot>1<\/indTot><indBemMovelUsado>1<\/indBemMovelUsado><\/prod>/);
  assert.match(xml, /<imposto><ICMS>/);
  assert.match(xml, /<pIS>5\.0000<\/pIS><adRemIS>1\.5000<\/adRemIS><uTrib>/);
  assert.match(xml, /<gCBS><pCBS>5\.0000<\/pCBS><gDif>.*?<\/gDif><gDevTrib><pDevTrib>10\.0000<\/pDevTrib><vDevTrib>5\.00<\/vDevTrib><\/gDevTrib>/);
  assert.match(xml, /<cClassTrib>000001<\/cClassTrib><indDoacao>1<\/indDoacao><gIBSCBS>/);
  assert.match(xml,
    /<\/gIBSCBS><gEstornoCred><vIBSEstCred>0\.00<\/vIBSEstCred><vCBSEstCred>0\.00<\/vCBSEstCred><\/gEstornoCred>/);
  assert.match(xml,
    /<gCredPresOper><vBCCredPres>100\.00<\/vBCCredPres><cCredPres>01<\/cCredPres><xDecPag>Declaro, para fins .{450,} legais\.<\/xDecPag><gIBSCredPres><pCredPres>5\.0000<\/pCredPres><vCredPres>5\.00<\/vCredPres><\/gIBSCredPres>/);
  assert.match(xml, /<gCBSCredPres><pCredPres>5\.0000<\/pCredPres><vCredPresCondSus>5\.00<\/vCredPresCondSus><\/gCBSCredPres><\/gCredPresOper><\/IBSCBS>/);
  // CST 811: gIBSCBS informado é descartado.
  assert.match(xml, /<CST>811<\/CST><cClassTrib>811001<\/cClassTrib><gAjusteCompet><competApur>2026-10<\/competApur><vIBS>10\.00<\/vIBS><vCBS>20\.00<\/vCBS><\/gAjusteCompet><gEstornoCred>/);
  assert.match(xml, /<\/gMono><gEstornoCred><vIBSEstCred>1\.00<\/vIBSEstCred><vCBSEstCred>0\.00<\/vCBSEstCred><\/gEstornoCred><\/IBSCBSTot>/);
  assert.match(xml, /<\/pag><gPgtoVinc><gPgto nPag="1" idTransacao="TX01"><tpMeioPgto>17<\/tpMeioPgto><CNPJReceb>11111111000111<\/CNPJReceb><CNPJBasePSP>22222222<\/CNPJBasePSP><\/gPgto><\/gPgtoVinc><infAdic>/);
  assert.deepEqual(await xsd(xml), []);
});

test('r49825: grupos novos do emitente, do destinatário, do item e do IBS/CBS, na ordem do XSD', async () => {
  const nfe = referenciaRT('NFe-Simples-CST00');
  delete nfe.ide.gCompraGov;
  Object.assign(nfe.emit, { gIdentificacaoAdicional: '11222333000181', cIndOpCN: '2' });
  Object.assign(nfe.dest, { cCIBObra: 'ABC123456789', gIdentificacaoAdicional: '52998224725' });
  const [d] = nfe.det;
  Object.assign(d!.prod, { EXTIPI: '01', nDPI: '202600000000011', identProd: { tpIdentProd: '04', cIdentProd: '356938035643809', indAutomotor: '0' } });
  d!.DFeReferenciado = [
    { chaveAcesso: '35240199999999999999550010000000031234567890', nItem: 1, indRefPerda: '3' },
    { chaveAcesso: '35240199999999999999550010000000041234567890' },
  ];
  d!.gPagAntecipado = ['35240199999999999999550010000000051234567890'];
  const g = structuredClone(GIBSCBS_RT);
  delete g.gTribCompraGov;
  g.gRedBC = { vRedBCIBS: 10 };
  g.gCBS.indTransicao408 = true;
  d!.imposto.IBSCBS = { CST: '000', cClassTrib: '000001', gIBSCBS: g, gEstornoCred: { vIBSEstCred: 1, dPerda: '2026-11-30' } };
  const b = structuredClone(d!);
  b.imposto.IBSCBS = { CST: '800', cClassTrib: '800001', gTransfCred: { competApur: '2026-11', vIBS: 1, vCBS: 2 } };
  nfe.det.push(b);
  nfe.total.IBSCBSTot!.gEstornoCred = { vIBSEstCred: 1 };
  const xml = gerarNFe(nfe);
  assert.match(xml, /<\/CRT><gIdentificacaoAdicional><CNPJAdicional>11222333000181<\/CNPJAdicional><\/gIdentificacaoAdicional><gContranotaPR><cIndOpCN>2<\/cIndOpCN><\/gContranotaPR><\/emit>/);
  assert.match(xml, /<cCIBObra>ABC123456789<\/cCIBObra><gIdentificacaoAdicional><CPFAdicional>52998224725<\/CPFAdicional><\/gIdentificacaoAdicional><\/dest>/);
  assert.match(xml, /<EXTIPI>01<\/EXTIPI><nDPI>202600000000011<\/nDPI><CFOP>/);
  assert.match(xml, /<identProd><tpIdentProd>04<\/tpIdentProd><cIdentProd>356938035643809<\/cIdentProd><indAutomotor>0<\/indAutomotor><\/identProd><\/prod>/);
  assert.match(xml, /<\/vItem><DFeReferenciado><chaveAcesso>35240199999999999999550010000000031234567890<\/chaveAcesso><nItem>1<\/nItem><indRefPerda>3<\/indRefPerda><\/DFeReferenciado><DFeReferenciado><chaveAcesso>35240199999999999999550010000000041234567890<\/chaveAcesso><\/DFeReferenciado><gPagAntecipado><gRefNFe><refNFe>35240199999999999999550010000000051234567890<\/refNFe><\/gRefNFe><\/gPagAntecipado><\/det>/);
  assert.match(xml, /<gIBSCBS><vBC>\d+\.\d\d<\/vBC><gRedBC><vRedBCIBS>10\.00<\/vRedBCIBS><\/gRedBC><gIBSUF>/);
  assert.match(xml, /<gCBS><pCBS>5\.0000<\/pCBS><indTransicao408>1<\/indTransicao408><gDif>/);
  assert.match(xml, /<vCBSEstCred>0\.00<\/vCBSEstCred><dPerda>2026-11-30<\/dPerda><\/gEstornoCred>/);
  assert.match(xml, /<gTransfCred><competApur>2026-11<\/competApur><vIBS>1\.00<\/vIBS><vCBS>2\.00<\/vCBS><\/gTransfCred>/);
  assert.doesNotMatch(cabecalho(xml), /gPagAntecipado/);
  assert.deepEqual(await xsd(xml), []);
});

test('r49825: emitente sem IE perde ICMS e ICMSUFDest, salvo ISENTO, devolução e crédito 03', () => {
  const nfe = referencia();
  nfe.det[0]!.imposto.ICMSUFDest = {
    vBCUFDest: 100, pICMSUFDest: 18, pICMSInter: 12, pICMSInterPart: 100, vICMSUFDest: 6, vICMSUFRemet: 0,
  };
  nfe.emit.IE = '';
  assert.doesNotMatch(gerarNFe(nfe), /<ICMS>|<ICMSUFDest>/);
  for (const [IE, finNFe] of [['ISENTO', '1'], ['', '4']] as const) {
    Object.assign(nfe.emit, { IE });
    Object.assign(nfe.ide, { finNFe });
    assert.match(gerarNFe(nfe), /<ICMS>.*<ICMSUFDest>/, `${IE || 'sem IE'} ${finNFe}`);
  }
});

test('r49825: débito 06 só leva o ICMS previsto; débito 09 mantém os grupos antigos', () => {
  const nfe = referencia();
  delete nfe.ide.gCompraGov;
  Object.assign(nfe.ide, { finNFe: '6', tpNFDebito: '06' });
  let xml = gerarNFe(nfe);
  assert.doesNotMatch(xml, /<ICMS>/);
  assert.match(xml, /<PIS>/);
  nfe.det[0]!.imposto.ICMS = { tipo: 'PrevistoPagtoAntecip', vICMSPrevisto: 18 };
  assert.match(gerarNFe(nfe), /<ICMSPrevistoPagtoAntecip>/);
  Object.assign(nfe.ide, { tpNFDebito: '09' });
  nfe.det[0]!.imposto.ICMS = referencia().det[0]!.imposto.ICMS;
  xml = gerarNFe(nfe);
  assert.match(xml, /<tpNFDebito>09<\/tpNFDebito>/);
  assert.match(xml, /<imposto><ICMS>.*<PIS>/);
});
