// Dados compartilhados pelos testes da NF-e.
import { EventEmitter } from 'node:events';
import { readdirSync, readFileSync } from 'node:fs';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';
import { Readable } from 'node:stream';
import { mock } from 'node:test';
import { validateXML } from 'xmllint-wasm';
import type { GIBSCBS, IBSCBS, ICMS, NFe } from '../../src/nfe/model.ts';
import { titular } from '../apoio.ts';

// leiauteConfRecebto_v1.00.xsd, leiauteCCe_v1.00.xsd e leiauteEPEC_v1.00.xsd redefinem TCOrgaoIBGE, que tiposBasico_v1.03.xsd (incluído por eles)
// já tem, e não compilam. O XSD é read-only: a cópia local sai só em memória. A de tiposBasico aceita também o 92.
const PASTA = new URL('../../schemas/nfe/', import.meta.url);
const COM_DEFEITO = ['leiauteConfRecebto_v1.00.xsd', 'leiauteCCe_v1.00.xsd', 'leiauteEPEC_v1.00.xsd'];
const XSD_EVENTO = readdirSync(PASTA).map((f) => {
  const contents = readFileSync(new URL(f, PASTA), 'utf8');
  return { fileName: f, contents: COM_DEFEITO.includes(f) ? contents.replace(/<xs:simpleType name="TCOrgaoIBGE">[\s\S]*?<\/xs:simpleType>/, '') : contents };
});

/** `validarXSD` para os XSD da manifestação, da carta de correção e do EPEC (`envConfRecebto`, `envCCe`, `envEPEC`, `proc*`). */
export async function validarEvento(xml: string, arquivo: string): Promise<string[]> {
  const schema = XSD_EVENTO.find((s) => s.fileName === arquivo)!;
  const r = await validateXML({ xml: { fileName: 'doc.xml', contents: xml }, schema, preload: XSD_EVENTO });
  return r.errors.map((e) => e.rawMessage);
}

/**
 * Troca `https.request` por uma SEFAZ falsa. O pedido N recebe `resultados[N]` (o último se repete)
 * dentro de `<acaoResult>`, com a ação tirada do `SOAPAction`.
 * Devolve os pedidos feitos. Desfaça com `restaurarSefaz()`.
 */
export function simularSefaz(...resultados: string[]) {
  const pedidos: { url: string; soapAction: string; corpo: string }[] = [];
  mock.method(https, 'request', (url: string, opts: { headers: Record<string, string> }, cb: (res: Readable) => void) => {
    const req = Object.assign(new EventEmitter(), {
      end(corpo: Buffer) {
        const soapAction = opts.headers.SOAPAction!;
        const acao = soapAction.match(/\/(\w+)"$/)![1];
        const resultado = resultados[Math.min(pedidos.length, resultados.length - 1)];
        pedidos.push({ url, soapAction, corpo: corpo.toString('utf8') });
        const resposta = `<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope"><soap:Body><${acao}Result>${resultado}</${acao}Result></soap:Body></soap:Envelope>`;
        cb(Object.assign(Readable.from([Buffer.from(resposta)]), { statusCode: 200 }));
      },
    });
    return req;
  });
  // O soap.ts importa `request` por nome; isto atualiza a ligação.
  syncBuiltinESMExports();
  return pedidos;
}

export function restaurarSefaz() {
  mock.restoreAll();
  syncBuiltinESMExports();
}

export const REFERENCIAS = [
  'NFe-Simples-CST00', 'NFe-Simples-CST15', 'NFe-Simples-CST20', 'NFe-Simples-CST40', 'NFe-Simples-CST60',
  'NFe-Simples-CSOSN101', 'NFe-Simples-CSOSN201', 'NFe-Simples-CSOSN500', 'NFe-Simples-CSOSN900',
] as const;
export type Referencia = typeof REFERENCIAS[number];

// O ICMS de cada referência. O arquivo "CST40" do ACBr traz, na verdade, um ICMS10.
const ICMS_REF: Record<Referencia, ICMS> = {
  'NFe-Simples-CST00': { tipo: '00', orig: '0', modBC: '2', vBC: 100, pICMS: 18, vICMS: 18 },
  'NFe-Simples-CST20': {
    tipo: '20', orig: '0', modBC: '0', pRedBC: 0, vBC: 100, pICMS: 18, vICMS: 18,
    vICMSDeson: 8, motDesICMS: '9', indDeduzDeson: '1',
  },
  'NFe-Simples-CST40': {
    tipo: '10', orig: '0', modBC: '0', vBC: 100, pICMS: 5, vICMS: 10, vBCFCP: 100, pFCP: 5, vFCP: 10,
    modBCST: '0', pMVAST: 5, pRedBCST: 5, vBCST: 100, pICMSST: 5, vICMSST: 10, vBCFCPST: 100, pFCPST: 2, vFCPST: 2,
  },
  'NFe-Simples-CST60': { tipo: '60', orig: '0' },
  'NFe-Simples-CST15': {
    tipo: '15', orig: '0', qBCMono: 100, adRemICMS: 10, vICMSMono: 10,
    qBCMonoReten: 100, adRemICMSReten: 10, vICMSMonoReten: 10, pRedAdRem: 10, motRedAdRem: '1',
  },
  'NFe-Simples-CSOSN101': { tipo: 'SN101', orig: '0', pCredSN: 5, vCredICMSSN: 5 },
  'NFe-Simples-CSOSN201': {
    tipo: 'SN201', orig: '0', modBCST: '6', pMVAST: 100, pRedBCST: 5, vBCST: 10, pICMSST: 5, vICMSST: 10,
    vBCFCPST: 100, pFCPST: 2, vFCPST: 2, pCredSN: 5, vCredICMSSN: 10,
  },
  'NFe-Simples-CSOSN500': { tipo: 'SN500', orig: '0' },
  'NFe-Simples-CSOSN900': {
    tipo: 'SN900', orig: '0', modBC: '3', vBC: 100, pRedBC: 5, pICMS: 5, vICMS: 10,
    modBCST: '6', pMVAST: 5, pRedBCST: 5, vBCST: 100, pICMSST: 5, vICMSST: 10,
    vBCFCPST: 100, pFCPST: 2, vFCPST: 2, pCredSN: 5, vCredICMSSN: 10,
  },
};

/** O XML de referência do ACBr, como texto. */
export const ref = (nome: string) => readFileSync(new URL(`${nome}.XML`, import.meta.url), 'utf8');

/** Chave de `NFe-Simples-CST00.XML` (SP). */
export const CHAVE = ref('NFe-Simples-CST00').match(/Id="NFe(\d{44})"/)![1]!;

/** `retEnvEvento` de exemplo: lote 128 e um `retEvento` da ciência com o cStat dado. */
export const retEnvEvento = (cStat: number, xMotivo: string) =>
  '<retEnvEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00"><idLote>1</idLote><tpAmb>2</tpAmb><verAplic>AN_1.0</verAplic>' +
  '<cOrgao>91</cOrgao><cStat>128</cStat><xMotivo>Lote de Evento Processado</xMotivo>' +
  '<retEvento versao="1.00"><infEvento><tpAmb>2</tpAmb><verAplic>AN_1.0</verAplic><cOrgao>91</cOrgao>' +
  `<cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo><chNFe>${CHAVE}</chNFe><tpEvento>210210</tpEvento>` +
  '<xEvento>Ciencia da Operacao</xEvento><nSeqEvento>1</nSeqEvento><CNPJDest>11222333000181</CNPJDest>' +
  '<dhRegEvento>2026-11-12T10:00:01-03:00</dhRegEvento><nProt>891260000000001</nProt></infEvento></retEvento></retEnvEvento>';

// Cabeçalho comum aos NFe-Simples-*.XML, gerados pelo ACBr. Os do Simples Nacional têm CRT 1.
const simples = (icms: ICMS): NFe => ({
  det: [{
    prod: {
      cProd: '123456', cEAN: '7896523206646', cBarra: 'ABC123456', xProd: 'Camisa Polo ACBr', NCM: '61051000',
      CFOP: '5101', uCom: 'UN', qCom: 1, vUnCom: 100, vProd: 100, cEANTrib: '7896523206646', cBarraTrib: 'ABC123456',
      uTrib: 'UN', qTrib: 1, vUnTrib: 100, indTot: '1',
    },
    imposto: { ICMS: icms, PIS: { CST: '99' }, COFINS: { CST: '99' } },
    infAdProd: 'Informacao Adicional do Produto',
  }],
  ide: {
    cUF: 35, cNF: 91943338, natOp: 'VENDA PRODUCAO DO ESTAB.', serie: 1, nNF: 1,
    dhEmi: new Date('2024-08-14T16:54:00-03:00'), dhSaiEnt: new Date('2024-08-14T16:56:00-03:00'),
    tpNF: '1', idDest: '1', cMunFG: '3505203', tpImp: '1', tpEmis: '1', tpAmb: '2',
    finNFe: '1', indFinal: '0', indPres: '0', procEmi: '0', verProc: '1.0.0.0',
  },
  emit: {
    CNPJCPF: '92390477000149', xNome: 'RAZAO SOCIAL', xFant: 'FANTASIA',
    enderEmit: {
      xLgr: 'LOGRADOURO', nro: '001', xCpl: 'COMPLEMENTO', xBairro: 'BAIRRO', cMun: '3505203', xMun: 'BARIRI',
      UF: 'SP', CEP: '12345678', xPais: 'BRASIL', fone: '11111111',
    },
    IE: '449301071500', IM: '2648800', CNAE: '6201500', CRT: icms.tipo.startsWith('SN') ? '1' : '3',
  },
  dest: {
    CNPJCPF: '05481336000137', xNome: 'D.J. COM. E LOCACAO DE SOFTWARES LTDA - ME',
    enderDest: {
      xLgr: 'Rua Coronel Aureliano de Camargo', nro: '973', xBairro: 'Centro', cMun: '3554003', xMun: 'Tatui',
      UF: 'SP', CEP: '18270170', cPais: '1058', xPais: 'BRASIL', fone: '1532599600',
    },
    indIEDest: '1', IE: '687138770110',
  },
  // Nos do Simples Nacional, vBC e vICMS ficam zerados.
  total: { ICMSTot: icms.tipo.startsWith('SN') ? { vProd: 100, vNF: 100 } : { vBC: 100, vICMS: 18, vProd: 100, vNF: 100 } },
  transp: { modFrete: '0', vol: [{ qVol: 1, esp: 'Especie', marca: 'Marca', nVol: 'Numero', pesoL: 100, pesoB: 110 }] },
  cobr: {
    fat: { nFat: '1001', vOrig: 100, vLiq: 100 },
    dup: [{ nDup: '001', dVenc: '2024-08-24', vDup: 50 }, { nDup: '002', dVenc: '2024-09-03', vDup: 50 }],
  },
  pag: {
    detPag: [
      { indPag: '0', tPag: '01', vPag: 100 },
      { indPag: '0', tPag: '03', vPag: 75, card: { tpIntegra: '1', CNPJ: '05481336000137', tBand: '01', cAut: '1234567890123456' } },
    ],
  },
  infAdic: { obsCont: [{ xCampo: 'ObsCont', xTexto: 'Texto' }], obsFisco: [{ xCampo: 'ObsFisco', xTexto: 'Texto' }] },
});

/** Cola uma `Signature` vazia antes de `</NFe>`: o XSD a exige. */
export const comAssinatura = (xml: string) => xml.replace('</NFe>',
  '<Signature xmlns="http://www.w3.org/2000/09/xmldsig#"><SignedInfo>' +
  '<CanonicalizationMethod Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/>' +
  '<SignatureMethod Algorithm="http://www.w3.org/2000/09/xmldsig#rsa-sha1"/>' +
  `<Reference URI="#${xml.match(/Id="(NFe\d{44})"/)![1]}"><Transforms>` +
  '<Transform Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature"/>' +
  '<Transform Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/></Transforms>' +
  '<DigestMethod Algorithm="http://www.w3.org/2000/09/xmldsig#sha1"/><DigestValue/></Reference></SignedInfo>' +
  '<SignatureValue/><KeyInfo><X509Data><X509Certificate/></X509Data></KeyInfo></Signature></NFe>');

/** Objeto `NFe` equivalente ao XML de referência. Cada chamada devolve um objeto novo. */
export const referencia = (nome: Referencia = 'NFe-Simples-CST00'): NFe => simples({ ...ICMS_REF[nome] });

// --- Reforma tributária: os NFe-Simples-RT-* são os mesmos NFe-Simples-* com os grupos do IBS/CBS/IS. ---

const AJUSTES = { gDif: { pDif: 5, vDif: 100 }, gDevTrib: { vDevTrib: 100 }, gRed: { pRedAliq: 5, pAliqEfet: 5 } };

/** O `gIBSCBS` dos RT. `vIBS` não existe no XML de referência (layout antigo); ver `comoNoWriter` no teste. */
export const GIBSCBS_RT: GIBSCBS = {
  vBC: 100,
  gIBSUF: { pIBSUF: 5, ...AJUSTES, vIBSUF: 100 },
  gIBSMun: { pIBSMun: 5, ...AJUSTES, vIBSMun: 100 },
  vIBS: 200,
  gCBS: { pCBS: 5, ...AJUSTES, vCBS: 100 },
  gTribRegular: {
    CSTReg: '000', cClassTribReg: '000001', pAliqEfetRegIBSUF: 5, vTribRegIBSUF: 50,
    pAliqEfetRegIBSMun: 5, vTribRegIBSMun: 50, pAliqEfetRegCBS: 5, vTribRegCBS: 50,
  },
  gTribCompraGov: { pAliqIBSUF: 5, vTribIBSUF: 50, pAliqIBSMun: 5, vTribIBSMun: 50, pAliqCBS: 5, vTribCBS: 50 },
};

// CST15 (monofásico) e CSOSN101 (gCredPresIBSZFM) trazem grupos fora do escopo: ficam sem IBSCBS.
const IBSCBS_RT: Partial<Record<Referencia, IBSCBS>> = {
  'NFe-Simples-CSOSN201': { CST: '800', cClassTrib: '800001', gTransfCred: { competApur: '2026-01', vIBS: 100, vCBS: 100 } },
};

const T = { vDif: 100, vDevTrib: 100 };

/** Objeto `NFe` equivalente ao `NFe-Simples-RT-*` do mesmo nome. */
export function referenciaRT(nome: Referencia): NFe {
  const nfe = referencia(nome);
  // O RT-CST15 do ACBr usa outro emitente.
  if (nome === 'NFe-Simples-CST15') Object.assign(nfe.emit, { CNPJCPF: '18760540000139', IE: '687097034118' });
  Object.assign(nfe.ide, {
    cMunFGIBS: '3505203',
    gCompraGov: { tpEnteGov: '2', pRedutor: 5, tpOperGov: '1' },
  });
  const d = nfe.det[0]!;
  d.vItem = 100;
  d.DFeReferenciado = [{ chaveAcesso: '35240199999999999999550010000000031234567890', nItem: 1 }];
  d.imposto.IS = { CSTIS: '000', cClassTribIS: '000001', vBCIS: 100, pIS: 5, uTrib: 'UNIDAD', qTrib: 10, vIS: 100 };
  if (nome !== 'NFe-Simples-CST15' && nome !== 'NFe-Simples-CSOSN101') {
    d.imposto.IBSCBS = IBSCBS_RT[nome] ?? { CST: '000', cClassTrib: '000001', gIBSCBS: structuredClone(GIBSCBS_RT) };
  }
  Object.assign(nfe.total, {
    ISTot: { vIS: 100 },
    IBSCBSTot: {
      vBCIBSCBS: 100,
      gIBS: { gIBSUF: { ...T, vIBSUF: 100 }, gIBSMun: { ...T, vIBSMun: 100 }, vIBS: 100, vCredPres: 100, vCredPresCondSus: 100 },
      gCBS: { ...T, vCBS: 100, vCredPres: 100, vCredPresCondSus: 100 },
      gMono: { vIBSMono: 100, vCBSMono: 100, vIBSMonoReten: 100, vCBSMonoReten: 100, vIBSMonoRet: 100, vCBSMonoRet: 100 },
    },
    vNFTot: 100,
  });
  return nfe;
}

/**
 * NF-e real de homologação, série 888, `nNF` do relógio (+ `deslocamento`). Emitente: o titular do certificado.
 * Cadastro na SEFAZ-MG do `.env`: NFE_IE, NFE_CMUN, NFE_XMUN, NFE_CEP.
 */
export function notaReal(cert: { certPEM: string }, deslocamento = 0): NFe {
  // Município do cadastro do emitente na SEFAZ-MG (rejeição 480 com outro). O CT-e aceita Belo Horizonte.
  const e = process.env;
  const mun = { cMun: e.NFE_CMUN!, xMun: e.NFE_XMUN!, UF: 'MG', CEP: e.NFE_CEP! };
  return {
    ide: {
      cUF: 31, natOp: 'VENDA DE MERCADORIA', serie: 888, nNF: ((Math.floor(Date.now() / 1000) + deslocamento) % 999_999_999) + 1,
      dhEmi: new Date(), tpNF: '1', idDest: '1', cMunFG: mun.cMun, tpImp: '1', tpEmis: '1', tpAmb: '2',
      finNFe: '1', indFinal: '1', indPres: '1', procEmi: '0', verProc: 'acbrjs 0.1',
    },
    emit: {
      CNPJCPF: titular(cert).cnpj, xNome: 'NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL',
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
}
