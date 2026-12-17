// Dados do CT-e modelo 57 compartilhados pelos testes de test/cte/.
import { readFileSync } from 'node:fs';
import { codigoDaUF, type UF } from '../../src/comum/util.ts';
import type { CTe, EnderecoPais } from '../../src/cte/model.ts';
import type { CTeSimp } from '../../src/cte/simp/model.ts';
import { titular } from '../apoio.ts';
export { validar } from '../apoio.ts';

const dir = new URL('./', import.meta.url);

/** XML de referência do ACBr em test/cte/<nome>.xml, como veio. */
export const ref = (nome: string): string => readFileSync(new URL(`${nome}.xml`, dir), 'utf8');

/**
 * O XML completo do ACBr sem a declaração, sem `infCTeSupl` e sem `Signature` (o `DigestValue` dela não é base64).
 * O arquivo em si não é editado: ele é a saída do ACBr.
 */
export const REF = ref('XMLCompleto_CTe_400')
  .replace(/<\?xml[^>]*\?>/, '')
  .replace(/<infCTeSupl>.*<\/infCTeSupl>/, '')
  .replace(/<Signature.*<\/Signature>/, '');

/** Cola uma `Signature` vazia antes de `</CTe>` ou `</CTeSimp>`: o XSD a exige. */
export const comAssinatura = (xml: string) => xml.replace(/<\/(CTe|CTeSimp)>$/, (fim) =>
  '<Signature xmlns="http://www.w3.org/2000/09/xmldsig#"><SignedInfo>' +
  '<CanonicalizationMethod Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/>' +
  '<SignatureMethod Algorithm="http://www.w3.org/2000/09/xmldsig#rsa-sha1"/>' +
  `<Reference URI="#${xml.match(/Id="(CTe\d{44})"/)![1]}"><Transforms>` +
  '<Transform Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature"/>' +
  '<Transform Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/></Transforms>' +
  '<DigestMethod Algorithm="http://www.w3.org/2000/09/xmldsig#sha1"/><DigestValue/></Reference></SignedInfo>' +
  '<SignatureValue/><KeyInfo><X509Data><X509Certificate/></X509Data></KeyInfo></Signature>' + fim);

const ender = (xCpl: string, cMun = '3554003'): EnderecoPais => ({
  xLgr: 'Rua 1', nro: '200', xCpl, xBairro: 'Centro', cMun, xMun: 'Nome do Municipio', CEP: '14123456', UF: 'SP',
  cPais: '1058', xPais: 'BRASIL',
});

/** Objeto `CTe` equivalente ao XML de referência. Cada chamada devolve um objeto novo. */
export const referencia = (): CTe => ({
  ide: {
    cUF: 35, cCT: 12194217, CFOP: '6932', natOp: 'PRESTACAO SERVICO', serie: 1, nCT: 1,
    dhEmi: new Date('2024-01-12T17:23:09-03:00'), tpImp: '1', tpEmis: '1', tpAmb: '2', tpCTe: '0', procEmi: '0',
    verProc: '3.0', cMunEnv: '3554003', xMunEnv: 'TATUI', UFEnv: 'SP', modal: '01', tpServ: '0',
    cMunIni: '3119401', xMunIni: 'CORONEL FABRICIANO', UFIni: 'MG', cMunFim: '2900207', xMunFim: 'ABARE', UFFim: 'BA',
    retira: '0', indIEToma: '1',
    toma: {
      toma: '4', CNPJ: '10242141000174', IE: '0010834420031', xNome: 'ACOUGUE E SUPERMERCADO SOUZA LTDA',
      xFant: 'ACOUGUE E SUPERMERCADO SOUZA', fone: '11111111',
      enderToma: {
        xLgr: 'RUA BELO HORIZONTE', nro: '614', xCpl: 'N D', xBairro: 'CALADINA', cMun: '3119401',
        xMun: 'CORONEL FABRICIANO', CEP: '35171167', UF: 'MG', cPais: '1058', xPais: 'BRASIL',
      },
      email: 'toma4@mail.com',
    },
  },
  compl: {
    xCaracAd: 'Carac Adic', xCaracSer: 'Carac Adicionais do Servico', xEmi: 'Nome do Emitente',
    Entrega: { data: { tpPer: '0' }, hora: { tpHor: '0' } },
    origCalc: 'Sao Paulo', destCalc: 'Campinas', xObs: 'Observacao livre',
    ObsCont: [{ xCampo: 'ObsCont01', xTexto: 'Valor de ObsCont01' }, { xCampo: 'ObsCont02', xTexto: 'Valor de ObsCont02' }],
    ObsFisco: [{ xCampo: 'ObsFisco01', xTexto: 'Valor de ObsFisco01' }, { xCampo: 'ObsFisco02', xTexto: 'Valor de ObsFisco02' }],
  },
  emit: {
    CNPJ: '18760500000000', IE: '687090000000', xNome: 'RAZAO SOCIAL DE TESTE', xFant: 'FANTASIA DE TESTE',
    enderEmit: {
      xLgr: 'Logradouro', nro: '1', xCpl: 'Complemento', xBairro: 'Bairro', cMun: '3554003', xMun: 'TATUI',
      CEP: '17250000', UF: 'SP', fone: '22223333',
    },
    CRT: '3',
  },
  // O XML traz o texto de homologação que o gerador põe no lugar do xNome; aqui, um nome qualquer.
  rem: {
    CNPJ: '05481336000137', IE: '687138770110', xNome: 'Remetente', xFant: 'Nome Fantasia', fone: '33445566',
    ender: ender('xCPL REM'), email: 'rem@mail.com',
  },
  exped: {
    CNPJ: '12345678000123', IE: '12345678', xNome: 'Expedidor', fone: '33445566',
    ender: ender('xCpl Exped', '3512345'), email: 'exped@mail.com',
  },
  receb: {
    CNPJ: '12345678000123', IE: '12345678', xNome: 'Recebedor', fone: '33445566',
    ender: ender('xCPL Receb', '3512345'), email: 'receb@mail.com',
  },
  dest: {
    CNPJ: '05481336000137', IE: '687138770110', xNome: 'Destinatario', fone: '33445566',
    ender: ender('xCPL Dest'), email: 'dest@mail.com',
  },
  vPrest: { vTPrest: 100, vRec: 100, Comp: [{ xNome: 'DFRNER KRTJ', vComp: 100 }, { xNome: 'DFRNER TJKR', vComp: 11.11 }] },
  imp: {
    ICMS: { tipo: 'ICMS90', CST: '90', pRedBC: 10, vBC: 100, pICMS: 7, vICMS: 7 },
    vTotTrib: 17,
    infAdFisco: 'Lei da Transparencia: O valor aproximado de tributos incidentes sobre o preco deste servico e de R$ 17,00 (17,00%) Fonte: IBPT',
    ICMSUFFim: { vBCUFFim: 100, pFCPUFFim: 7, pICMSUFFim: 7, pICMSInter: 3, vFCPUFFim: 4, vICMSUFFim: 7, vICMSUFIni: 4 },
  },
  infCTeNorm: {
    infCarga: {
      vCarga: 5000, proPred: 'Produto Predominante', xOutCat: 'Pacotes',
      infQ: [
        { cUnid: '01', tpMed: 'Kg', qCarga: 10 }, { cUnid: '03', tpMed: 'Caixa', qCarga: 5 },
        { cUnid: '00', tpMed: 'Volume', qCarga: 10 }, { cUnid: '02', tpMed: 'Toneladas', qCarga: 1 },
        { cUnid: '04', tpMed: 'Litros', qCarga: 10 }, { cUnid: '04', tpMed: 'Litros2', qCarga: 10 },
        { cUnid: '04', tpMed: 'Litros3', qCarga: 10 }, { cUnid: '04', tpMed: 'Litros4', qCarga: 10 },
        { cUnid: '04', tpMed: 'Litros5', qCarga: 10 },
      ],
      vCargaAverb: 5000,
    },
    infDoc: {
      infNFe: [
        { chave: '42210117089484000190550110000091001371413248', PIN: '98764321', dPrev: '2024-02-12' },
        {
          chave: '42210117089484000190550110000091001371413248', PIN: '98754321', dPrev: '2024-02-12',
          infUnidTransp: [{
            tpUnidTransp: '7', idUnidTransp: 'TP1', lacUnidTransp: ['1'],
            infUnidCarga: [{ tpUnidCarga: '4', idUnidCarga: 'T1', lacUnidCarga: ['1'], qtdRat: 10 }],
          }],
        },
      ],
    },
    docAnt: [{
      CNPJ: '12345678910001', IE: '12345678901234', UF: 'SP', xNome: 'Nome do Expedidor',
      idDocAnt: [{ idDocAntEle: ['35240118760500000000570010000000011016595821', '33240118760500000000570000000005051984519606'] }],
    }],
    infModal: {
      rodo: {
        RNTRC: '12345678',
        occ: [{ serie: '001', nOcc: '1', dEmi: '2024-01-12', emiOcc: { CNPJ: '12345678000123', cInt: '501', IE: '1234567', UF: 'SP', fone: '22334455' } }],
      },
    },
    veicNovos: [
      { chassi: '12345678901234567', cCor: '123', xCor: 'Cor1', cMod: '456', vUnit: 250000, vFrete: 5000 },
      { chassi: '98765432107654321', cCor: '321', xCor: 'Cor2', cMod: '654', vUnit: 260000, vFrete: 6000 },
    ],
    cobr: {
      fat: { nFat: '123', vOrig: 100, vLiq: 100 },
      dup: [{ nDup: '123', dVenc: '2024-02-11', vDup: 100 }, { nDup: '456', dVenc: '2024-03-12', vDup: 100 }],
    },
  },
  autXML: [{ CNPJ: '99999999999999' }, { CNPJ: '88888888888888' }],
  infRespTec: { CNPJ: '12345678900001', xContato: 'xContatoRespTec', email: 'emailRespTec@mail.com', fone: '45455454' },
});

/**
 * CT-e modelo 57 real de homologação, série 888, `nCT` do relógio (+ `deslocamento`). Emitente: o titular do certificado.
 * Cadastro: CTE_UF (padrão MG), CTE_IE, CTE_CMUN, CTE_XMUN, sem recuo para as variáveis de outro documento.
 */
export function cteReal(cert: { certPEM: string }, deslocamento = 0): CTe {
  const e = process.env;
  const uf = (e.CTE_UF ?? 'MG') as UF;
  const mun = { cMun: e.CTE_CMUN!, xMun: e.CTE_XMUN!, UF: uf };
  const nome = 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';
  const parte = { CPF: '11144477735', xNome: nome, ender: { xLgr: 'RUA TESTE', nro: '2', xBairro: 'CENTRO', ...mun } };
  return {
    ide: {
      cUF: codigoDaUF(uf), CFOP: '5353', natOp: 'PRESTACAO DE SERVICO DE TRANSPORTE',
      serie: 888, nCT: ((Math.floor(Date.now() / 1000) + deslocamento) % 999_999_999) + 1, dhEmi: new Date(),
      tpImp: '1', tpEmis: '1', tpAmb: '2', tpCTe: '0', procEmi: '0', verProc: 'acbrjs 0.1',
      cMunEnv: mun.cMun, xMunEnv: mun.xMun, UFEnv: uf, modal: '01', tpServ: '0',
      cMunIni: mun.cMun, xMunIni: mun.xMun, UFIni: uf, cMunFim: mun.cMun, xMunFim: mun.xMun, UFFim: uf,
      retira: '1', indIEToma: '9', toma: { toma: '0' },
    },
    emit: {
      CNPJ: titular(cert).cnpj, IE: e.CTE_IE!, xNome: nome,
      enderEmit: { xLgr: 'RUA TESTE', nro: '1', xBairro: 'CENTRO', ...mun },
      CRT: '3',
    },
    rem: parte,
    dest: { ...parte, ender: { ...parte.ender, nro: '3' } },
    vPrest: { vTPrest: 100, vRec: 100, Comp: [{ xNome: 'FRETE', vComp: 100 }] },
    imp: {
      ICMS: { tipo: 'ICMS45', CST: '40' },
      // MG exige IBS/CBS em homologação (rejeição 310). Alíquotas de teste de 2026: CBS 0,9% e IBS UF 0,1%.
      IBSCBS: {
        CST: '000', cClassTrib: '000001',
        gIBSCBS: {
          vBC: 100, gIBSUF: { pIBSUF: 0.1, vIBSUF: 0.1 }, gIBSMun: { pIBSMun: 0, vIBSMun: 0 }, vIBS: 0.1,
          gCBS: { pCBS: 0.9, vCBS: 0.9 },
        },
      },
      vTotDFe: 100,
    },
    infCTeNorm: {
      infCarga: { vCarga: 100, proPred: 'CARGA DE TESTE', infQ: [{ cUnid: '01', tpMed: 'PESO BRUTO', qCarga: 10 }] },
      // Documento "outros", para a SEFAZ não procurar a NF-e.
      infDoc: { infOutros: [{ tpDoc: '99', descOutros: 'DOCUMENTO DE TESTE' }] },
      infModal: { rodo: { RNTRC: 'ISENTO' } },
    },
  };
}

/**
 * `cteReal` em que o titular do certificado também é o tomador (remetente, `toma: '0'`): ele emite o CT-e e os eventos do tomador.
 * IE `CTE_IE`, endereço igual ao do emitente.
 */
export function cteRealTomador(cert: { certPEM: string }, deslocamento = 0): CTe {
  const cte = cteReal(cert, deslocamento);
  const { cnpj } = titular(cert);
  cte.rem = {
    CNPJ: cnpj, IE: process.env.CTE_IE!, xNome: 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL',
    ender: { ...cte.emit.enderEmit },
  };
  cte.ide.toma = { toma: '0' };
  cte.ide.indIEToma = '1';
  return cte;
}

/** O trecho `<infModal …>…</infModal>` do XML. */
export const infModalDe = (xml: string): string => xml.match(/<infModal[^>]*>.*<\/infModal>/)![0];

/** Chave de NF-e fictícia com DV válido (CNPJ 11444777000161, modelo 55). */
export const CHAVE_NFE_FICTICIA = '35261211444777000161550010000000011876543211';

/**
 * Objeto do `CTeSimp-referencia.xml`, escrito à mão a partir do demo do ACBr (`AlimentarCTeSimp`), com dados fictícios.
 * Cada chamada devolve um objeto novo.
 */
export const referenciaSimp = (): CTeSimp => ({
  ide: {
    cUF: 35, cCT: 12345678, CFOP: '5353', natOp: 'PRESTACAO SERVICO', serie: 1, nCT: 1,
    dhEmi: new Date('2026-12-10T10:00:00-03:00'), tpImp: '1', tpEmis: '1', tpAmb: '2', tpCTe: '5', procEmi: '0',
    verProc: '4.0', cMunEnv: '3550308', xMunEnv: 'SAO PAULO', UFEnv: 'SP', modal: '01', tpServ: '0',
    UFIni: 'MG', UFFim: 'BA', retira: '0',
  },
  compl: {
    xCaracAd: 'Carac Adic', xCaracSer: 'Carac Adicionais do Servico', xObs: 'Observacao livre',
    ObsCont: [{ xCampo: 'Nome do Campo', xTexto: 'Valor do Campo' }],
    ObsFisco: [{ xCampo: 'Nome do Campo', xTexto: 'Valor do Campo' }],
  },
  emit: {
    CNPJ: '11222333000181', IE: '111111111111', xNome: 'EMITENTE FICTICIO LTDA', xFant: 'EMITENTE FICTICIO',
    enderEmit: {
      xLgr: 'RUA TESTE', nro: '100', xBairro: 'CENTRO', cMun: '3550308', xMun: 'SAO PAULO', CEP: '01001000', UF: 'SP', fone: '1133334444',
    },
    CRT: '3',
  },
  // Em homologação o gerador troca o xNome pelo texto de homologação.
  toma: {
    toma: '0', indIEToma: '1', CNPJ: '11444777000161', IE: '0012345670001', xNome: 'TOMADOR FICTICIO LTDA',
    enderToma: {
      xLgr: 'RUA TESTE', nro: '614', xCpl: 'N D', xBairro: 'CENTRO', cMun: '3119401', xMun: 'CORONEL FABRICIANO',
      CEP: '35170000', UF: 'MG', cPais: '1058', xPais: 'BRASIL',
    },
    email: 'toma@exemplo.com',
  },
  infCarga: {
    vCarga: 5000, proPred: 'Produto Predominante', xOutCat: 'Pacotes',
    infQ: [{ cUnid: '01', tpMed: '02', qCarga: 10 }, { cUnid: '03', tpMed: '07', qCarga: 5 }],
    vCargaAverb: 5000,
  },
  det: [
    {
      cMunIni: '3119401', xMunIni: 'CORONEL FABRICIANO', cMunFim: '2900207', xMunFim: 'ABARE',
      vPrest: 100, vPrestLiq: 100, vRec: 0, Comp: [{ xNome: 'DFRNER KRTJ', vComp: 100 }],
      IBSCBS: {
        CST: '000', cClassTrib: '000001',
        gIBSCBS: {
          vBC: 100, gIBSUF: { pIBSUF: 0.1, vIBSUF: 0.1 }, gIBSMun: { pIBSMun: 0, vIBSMun: 0 }, vIBS: 0.1,
          gCBS: { pCBS: 0.9, vCBS: 0.9 },
        },
      },
      docs: { infNFe: [{ chNFe: CHAVE_NFE_FICTICIA, dPrev: '2026-12-15' }] },
    },
    {
      cMunIni: '3119401', xMunIni: 'CORONEL FABRICIANO', cMunFim: '3106200', xMunFim: 'BELO HORIZONTE',
      vPrest: 50, vRec: 50,
      docs: {
        infDocAnt: [{
          chCTe: '35261211222333000181570010000000021111111114', tpPrest: '2', infNFeTranspParcial: [CHAVE_NFE_FICTICIA],
        }],
      },
    },
  ],
  infModal: { rodo: { RNTRC: '12345678' } },
  cobr: {
    fat: { nFat: '123', vOrig: 100, vDesc: 0, vLiq: 100 },
    dup: [{ nDup: '123', dVenc: '2027-01-09', vDup: 100 }],
  },
  imp: {
    ICMS: { tipo: 'ICMS00', CST: '00', vBC: 100, pICMS: 7, vICMS: 7 },
    vTotTrib: 17,
    infAdFisco: 'Lei da Transparencia: O valor aproximado de tributos incidentes sobre o preco deste servico e de R$ 17,00 (17,00%) Fonte: IBPT',
  },
  pgtoVinc: [{ nPag: 1, idTransacao: '1234', tpMeioPgto: '10', CNPJReceb: '11222333000181', CNPJBasePSP: '11222333' }],
  total: {
    vTPrest: 150, vTPrestLiq: 150, vTRec: 50,
    IBSCBSTot: {
      vBCIBSCBS: 100,
      gIBS: { gIBSUF: { vDif: 0, vDevTrib: 0, vIBSUF: 0.1 }, gIBSMun: { vDif: 0, vDevTrib: 0, vIBSMun: 0 }, vIBS: 0.1 },
      gCBS: { vDif: 0, vDevTrib: 0, vCBS: 0.9 },
    },
    vTotDFe: 151,
  },
  autXML: [{ CPF: '11144477735' }],
  infRespTec: { CNPJ: '11222333000181', xContato: 'Responsavel Tecnico', email: 'resp@exemplo.com', fone: '1133334444' },
});

/**
 * CT-e Simplificado real de homologação, série 888, `tpCTe` 5, modal 01 (`RNTRC` ISENTO), `ICMS45` CST 40 e IBS/CBS no `det`.
 * Emitente: o titular do certificado. Tomador: o remetente, com o CPF de teste. A NF-e do `det` vem de CTE_SIMP_NFE,
 * senão é uma chave fictícia com DV válido. Cadastro: CTE_UF (padrão MG), CTE_IE, CTE_CMUN, CTE_XMUN.
 */
export function cteSimpReal(cert: { certPEM: string }, deslocamento = 0): CTeSimp {
  const e = process.env;
  const uf = (e.CTE_UF ?? 'MG') as UF;
  const mun = { cMun: e.CTE_CMUN!, xMun: e.CTE_XMUN!, UF: uf };
  const nome = 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';
  return {
    ide: {
      cUF: codigoDaUF(uf), CFOP: '5353', natOp: 'PRESTACAO DE SERVICO DE TRANSPORTE',
      serie: 888, nCT: ((Math.floor(Date.now() / 1000) + deslocamento) % 999_999_999) + 1, dhEmi: new Date(),
      tpImp: '1', tpEmis: '1', tpAmb: '2', tpCTe: '5', procEmi: '0', verProc: 'acbrjs 0.1',
      cMunEnv: mun.cMun, xMunEnv: mun.xMun, UFEnv: uf, modal: '01', tpServ: '0', UFIni: uf, UFFim: uf, retira: '1',
    },
    emit: {
      CNPJ: titular(cert).cnpj, IE: e.CTE_IE!, xNome: nome,
      enderEmit: { xLgr: 'RUA TESTE', nro: '1', xBairro: 'CENTRO', ...mun },
      CRT: '3',
    },
    toma: {
      toma: '0', indIEToma: '9', CPF: '11144477735', xNome: nome,
      enderToma: { xLgr: 'RUA TESTE', nro: '2', xBairro: 'CENTRO', ...mun },
    },
    infCarga: { vCarga: 100, proPred: 'CARGA DE TESTE', infQ: [{ cUnid: '01', tpMed: '02', qCarga: 10 }] },
    det: [{
      cMunIni: mun.cMun, xMunIni: mun.xMun, cMunFim: mun.cMun, xMunFim: mun.xMun, vPrest: 100, vRec: 100,
      Comp: [{ xNome: 'FRETE', vComp: 100 }],
      // MG exige IBS/CBS em homologação (rejeição 310). Alíquotas de teste de 2026: CBS 0,9% e IBS UF 0,1%.
      IBSCBS: {
        CST: '000', cClassTrib: '000001',
        gIBSCBS: {
          vBC: 100, gIBSUF: { pIBSUF: 0.1, vIBSUF: 0.1 }, gIBSMun: { pIBSMun: 0, vIBSMun: 0 }, vIBS: 0.1,
          gCBS: { pCBS: 0.9, vCBS: 0.9 },
        },
      },
      docs: { infNFe: [{ chNFe: e.CTE_SIMP_NFE || CHAVE_NFE_FICTICIA }] },
    }],
    infModal: { rodo: { RNTRC: 'ISENTO' } },
    imp: { ICMS: { tipo: 'ICMS45', CST: '40' } },
    total: {
      vTPrest: 100, vTRec: 100,
      IBSCBSTot: {
        vBCIBSCBS: 100,
        gIBS: { gIBSUF: { vDif: 0, vDevTrib: 0, vIBSUF: 0.1 }, gIBSMun: { vDif: 0, vDevTrib: 0, vIBSMun: 0 }, vIBS: 0.1 },
        gCBS: { vDif: 0, vDevTrib: 0, vCBS: 0.9 },
      },
      vTotDFe: 100,
    },
    infRespTec: { CNPJ: '11222333000181', xContato: 'Responsavel Tecnico', email: 'resp@exemplo.com', fone: '1133334444' },
  };
}
