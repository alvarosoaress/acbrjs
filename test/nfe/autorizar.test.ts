import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { validarXSD } from '../../src/comum/xsd.ts';
import { autorizar, gerarEnviNFe, lerRetorno } from '../../src/nfe/autorizar.ts';
import { verificar } from '../../src/nfe/avisos.ts';
import { chaveDoXML, gerarNFe } from '../../src/nfe/gerar.ts';
import type { NFe } from '../../src/nfe/model.ts';
import { ambiente, pfxDeTeste, titular } from '../apoio.ts';
import { referencia, restaurarSefaz, simularSefaz } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const assinado = () => assinar(gerarNFe(referencia()), 'infNFe', CERT);
const digest = (xml: string) => xml.match(/<DigestValue>([^<]+)</)![1];

const protNFe = (xml: string, cStat: number, xMotivo: string) =>
  `<protNFe versao="4.00"><infProt><tpAmb>2</tpAmb><verAplic>SP_NFE_PL009_V4</verAplic><chNFe>${chaveDoXML(xml)}</chNFe>` +
  `<dhRecbto>2026-11-12T10:00:00-03:00</dhRecbto>${cStat === 100 ? '<nProt>135260000000001</nProt>' : ''}` +
  `<digVal>${digest(xml)}</digVal><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></infProt></protNFe>`;

const retEnviNFe = (lote: string, prot = '') =>
  '<retEnviNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><tpAmb>2</tpAmb><verAplic>SP_NFE_PL009_V4</verAplic>' +
  `${lote}<cUF>35</cUF><dhRecbto>2026-11-12T10:00:00-03:00</dhRecbto>${prot}</retEnviNFe>`;
const LOTE_104 = '<cStat>104</cStat><xMotivo>Lote processado</xMotivo>';

test('retorno autorizado monta o nfeProc, que passa no XSD e mantém o DigestValue', async () => {
  const xml = assinado();
  const r = lerRetorno(retEnviNFe(LOTE_104, protNFe(xml, 100, 'Autorizado o uso da NF-e')), xml);
  assert.deepEqual([r.autorizado, r.cStat, r.nProt, r.chave], [true, 100, '135260000000001', chaveDoXML(xml)]);
  assert.ok(r.xmlProc!.startsWith(`<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">${xml}<protNFe versao="4.00">`));
  assert.equal(digest(r.xmlProc!), digest(xml));
  assert.deepEqual(await validarXSD(r.xmlProc!, 'nfe/procNFe_v4.00.xsd'), []);
});

test('cStat 120 (autorizada com alerta) monta o nfeProc', () => {
  const xml = assinado();
  const r = lerRetorno(retEnviNFe(LOTE_104, protNFe(xml, 120, 'Autorizado o uso da NF-e com alerta')), xml);
  assert.deepEqual([r.autorizado, r.cStat], [true, 120]);
  assert.ok(r.xmlProc);
});

test('rejeição volta como resultado, sem exceção e sem nfeProc', () => {
  const xml = assinado();
  const r = lerRetorno(retEnviNFe(LOTE_104, protNFe(xml, 539, 'Rejeicao: Duplicidade de NF-e')), xml);
  assert.deepEqual([r.autorizado, r.cStat, r.xMotivo, r.nProt, r.xmlProc], [false, 539, 'Rejeicao: Duplicidade de NF-e', undefined, undefined]);
  const semProt = lerRetorno(retEnviNFe('<cStat>225</cStat><xMotivo>Rejeicao: Falha no Schema XML</xMotivo>'), xml);
  assert.deepEqual([semProt.autorizado, semProt.cStat], [false, 225]);
});

test('enviNFe passa no XSD e leva a nota sem reformatar', async () => {
  const xml = assinado();
  const envi = gerarEnviNFe(xml, 1);
  assert.equal(envi, `<enviNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><idLote>1</idLote><indSinc>1</indSinc>${xml}</enviNFe>`);
  assert.deepEqual(await validarXSD(envi, 'nfe/enviNFe_v4.00.xsd'), []);
});

test('103 consulta o recibo enquanto vier 105', async (t) => {
  t.after(restaurarSefaz);
  // cNF, dhEmi e a assinatura RSA são fixos: a nota que autorizar() assina é esta.
  const xml = assinado();
  const recibo = '<nRec>351000000000001</nRec>';
  const retRecibo = (lote: string, prot = '') =>
    '<retConsReciNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><tpAmb>2</tpAmb><verAplic>SP</verAplic>' +
    `${recibo}${lote}<cUF>35</cUF><dhRecbto>2026-11-12T10:00:01-03:00</dhRecbto>${prot}</retConsReciNFe>`;
  const pedidos = simularSefaz(
    retEnviNFe(`<cStat>103</cStat><xMotivo>Lote recebido com sucesso</xMotivo>${recibo}`),
    retRecibo('<cStat>105</cStat><xMotivo>Lote em processamento</xMotivo>'),
    retRecibo(LOTE_104, protNFe(xml, 100, 'Autorizado o uso da NF-e')),
  );
  const r = await autorizar(referencia(), { cert: CERT, tentativas: 3 });
  assert.equal(r.xmlAssinado, xml);
  assert.deepEqual([r.autorizado, r.nProt, r.nRec], [true, '135260000000001', '351000000000001']);
  assert.deepEqual(pedidos.map((p) => p.soapAction.match(/\/(\w+)"$/)![1]), ['nfeAutorizacaoLote', 'nfeRetAutorizacaoLote', 'nfeRetAutorizacaoLote']);
  assert.match(pedidos[0]!.url, /NFeAutorizacao4/i);
  assert.match(pedidos[1]!.corpo, /<consReciNFe xmlns="http:\/\/www\.portalfiscal\.inf\.br\/nfe" versao="4\.00"><tpAmb>2<\/tpAmb><nRec>351000000000001<\/nRec><\/consReciNFe>/);
});

test('verificar aponta CNPJ, CPF, município e chave inválidos', () => {
  assert.deepEqual(verificar(referencia()), []);
  const nfe: NFe = referencia();
  nfe.emit.CNPJCPF = '92390477000148';
  nfe.dest.CNPJCPF = '11144477736';
  nfe.dest.enderDest.cMun = '3554004';
  nfe.ide.NFref = [{ refNFe: '35240892390477000149550010000000011919433381' }];
  nfe.total.ICMSTot.vProd += 0.01;
  assert.deepEqual(verificar(nfe), [
    'dest/enderDest/cMun inválido: 3554004',
    'emit/CNPJCPF inválido: 92390477000148',
    'dest/CNPJCPF inválido: 11144477736',
    'NFref[0]/refNFe inválida: 35240892390477000149550010000000011919433381',
    'total/ICMSTot/vProd 100.01 difere da soma dos itens 100.00',
  ]);
  // Item com indTot 0 fica fora da soma.
  nfe.total.ICMSTot.vProd = 0;
  nfe.det[0]!.prod.indTot = '0';
  assert.equal(verificar(nfe).some((a) => a.startsWith('total/')), false);
  // Destinatário no exterior não é conferido.
  nfe.dest.enderDest.cPais = '1600';
  assert.equal(verificar(nfe).some((a) => a.startsWith('dest/')), false);
});

/**
 * Emissão real em homologação. Só roda com NFE_EMITIR=1, para não emitir a cada `npm test`.
 * Regra do certificado de testes: só homologação e série 888. O emitente é o titular do certificado.
 * Variáveis: CTE_PFX, CTE_PFX_SENHA, NFE_IE, NFE_CMUN, NFE_XMUN, NFE_CEP (cadastro do emitente na SEFAZ-MG).
 */
test('emite NF-e em homologação', { skip: process.env.NFE_EMITIR !== '1' }, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  // Município do cadastro do emitente na SEFAZ-MG (rejeição 480 com outro). O CT-e aceita Belo Horizonte.
  const e = process.env;
  const tpAmb = ambiente('NFE');
  const mun = { cMun: e.NFE_CMUN!, xMun: e.NFE_XMUN!, UF: 'MG', CEP: e.NFE_CEP! };
  const nfe: NFe = {
    ide: {
      cUF: 31, natOp: 'VENDA DE MERCADORIA', serie: 888, nNF: (Math.floor(Date.now() / 1000) % 999_999_999) + 1,
      dhEmi: new Date(), tpNF: '1', idDest: '1', cMunFG: mun.cMun, tpImp: '1', tpEmis: '1', tpAmb,
      finNFe: '1', indFinal: '1', indPres: '1', procEmi: '0', verProc: 'acbrjs 0.1',
    },
    emit: {
      CNPJCPF: titular(cert).cnpj, xNome: tpAmb === '2' ? 'NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL' : titular(cert).razao,
      enderEmit: { xLgr: 'RUA TESTE', nro: '1', xBairro: 'CENTRO', ...mun },
      IE: e.NFE_IE!, CRT: '3',
    },
    // Consumidor final, não contribuinte. CPF de teste válido.
    dest: {
      CNPJCPF: '11144477735', xNome: 'CONSUMIDOR',
      enderDest: { xLgr: 'RUA TESTE', nro: '2', xBairro: 'CENTRO', ...mun, cPais: '1058', xPais: 'BRASIL' },
      indIEDest: '9',
    },
    det: [{
      prod: {
        cProd: '1', xProd: 'PRODUTO DE TESTE', NCM: '61051000', CFOP: '5102', uCom: 'UN', qCom: 1, vUnCom: 100, vProd: 100,
        uTrib: 'UN', qTrib: 1, vUnTrib: 100, indTot: '1',
      },
      imposto: {
        ICMS: { tipo: '00', orig: '0', modBC: '3', vBC: 100, pICMS: 18, vICMS: 18 },
        PIS: { CST: '07' }, COFINS: { CST: '07' },
        // Alíquotas de teste de 2026: CBS 0,9% e IBS UF 0,1%.
        IBSCBS: {
          CST: '000', cClassTrib: '000001',
          gIBSCBS: { vBC: 100, gIBSUF: { pIBSUF: 0.1, vIBSUF: 0.1 }, gIBSMun: { pIBSMun: 0, vIBSMun: 0 }, vIBS: 0.1, gCBS: { pCBS: 0.9, vCBS: 0.9 } },
        },
      },
    }],
    total: {
      ICMSTot: { vBC: 100, vICMS: 18, vProd: 100, vNF: 100 },
      IBSCBSTot: { vBCIBSCBS: 100, gIBS: { gIBSUF: { vIBSUF: 0.1 }, vIBS: 0.1 }, gCBS: { vCBS: 0.9 } },
    },
    transp: { modFrete: '9' },
    pag: { detPag: [{ indPag: '0', tPag: '01', vPag: 100 }] },
  };
  assert.equal(nfe.ide.tpAmb, tpAmb);
  assert.equal(nfe.ide.serie, 888);
  assert.equal(nfe.emit.CNPJCPF, titular(cert).cnpj);
  const r = await autorizar(nfe, { cert, validarXSD: true });
  console.log(`nNF ${nfe.ide.nNF} chave ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (r.avisos.length) console.log(r.avisos);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  assert.deepEqual(await validarXSD(r.xmlProc!, 'nfe/procNFe_v4.00.xsd'), []);
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../../saida/${r.chave}-nfeProc.xml`, import.meta.url), r.xmlProc!);
});
