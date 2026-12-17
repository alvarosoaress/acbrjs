// Dados do CT-e OS compartilhados pelos testes de test/cteos/.
import { readFileSync } from 'node:fs';
import { codigoDaUF, type UF } from '../../src/comum/util.ts';
import type { CTeOS } from '../../src/cte/os/model.ts';
import { titular } from '../apoio.ts';

const dir = new URL('./', import.meta.url);

// Mesmos dados de test/cteos/XMLCompleto_CTeOS_400.xml, gerado pelo ACBr.
export const referencia = (): CTeOS => ({
  ide: {
    cUF: 35, cCT: 43477869, CFOP: '6932', natOp: 'PRESTACAO SERVICO TRANSPORTE INICIO OUTRA UF FORA DO ESTADO',
    serie: 1, nCT: 1, dhEmi: new Date('2024-01-26T10:12:11-03:00'), tpImp: '1', tpEmis: '1', tpAmb: '2',
    tpCTe: '0', procEmi: '0', verProc: '3.0', cMunEnv: '3554003', xMunEnv: 'TATUI', UFEnv: 'SP',
    modal: '01', tpServ: '6', indIEToma: '1',
    cMunIni: '3119401', xMunIni: 'CORONEL FABRICIANO', UFIni: 'MG', cMunFim: '2900207', xMunFim: 'ABARE', UFFim: 'BA',
  },
  compl: {
    xCaracAd: 'xCaracAd', xCaracSer: 'xCaracSer', xEmi: 'xEmi', xObs: 'xObs',
    ObsCont: [{ xCampo: 'xCampo1', xTexto: 'xTexto1' }], ObsFisco: [{ xCampo: 'xCampo1', xTexto: 'xTexto1' }],
  },
  emit: {
    CNPJ: '18760500000000', IE: '687090000000', xNome: 'RAZAO SOCIAL DE TESTE', xFant: 'FANTASIA DE TESTE',
    enderEmit: {
      xLgr: 'Logradouro', nro: '1', xCpl: 'Complemento', xBairro: 'Bairro', cMun: '3554003', xMun: 'TATUI',
      CEP: '17250000', UF: 'SP', fone: '22223333',
    },
    CRT: '3',
  },
  toma: {
    CNPJ: '10242141000174', IE: '0010834420031', xNome: 'ACOUGUE E SUPERMERCADO SOUZA LTDA',
    xFant: 'ACOUGUE E SUPERMERCADO SOUZA', fone: '55557777',
    enderToma: {
      xLgr: 'RUA BELO HORIZONTE', nro: '614', xCpl: 'N D', xBairro: 'CALADINA', cMun: '3119401',
      xMun: 'CORONEL FABRICIANO', CEP: '35171167', UF: 'MG', cPais: '1058', xPais: 'BRASIL',
    },
    email: 'toma@mail.com',
  },
  vPrest: { vTPrest: 100, vRec: 100, Comp: [{ xNome: 'Componente 1', vComp: 30 }, { xNome: 'Componente 2', vComp: 70 }] },
  imp: {
    ICMS: { tipo: 'ICMSOutraUF', CST: '90', vBCOutraUF: 100, pICMSOutraUF: 7, vICMSOutraUF: 7 },
    vTotTrib: 17,
    infAdFisco: 'Lei da Transparencia: O valor aproximado de tributos incidentes sobre o preco deste servico e de R$ 17,00 (17,00%) Fonte: IBPT',
    ICMSUFFim: { vBCUFFim: 100, pFCPUFFim: 10, pICMSUFFim: 10, pICMSInter: 5, vFCPUFFim: 10, vICMSUFFim: 10, vICMSUFIni: 8 },
    infTribFed: { vPIS: 1, vCOFINS: 2, vIR: 3, vINSS: 4, vCSLL: 5 },
  },
  infCTeNorm: {
    infServico: { xDescServ: 'TEJEJRBEFR ERFERF TESTET JFREJ', qCarga: 5000 },
    infDocRef: [
      { nDoc: '123', serie: '1', subserie: 'A', dEmi: '2024-01-26', vDoc: 100 },
      { chBPe: '35240118760500000000630010000000011606194254' },
    ],
    seg: [{ respSeg: '5', xSeg: 'TESTE', nApol: '3743784738473847' }],
    rodoOS: {
      TAF: '454545445454',
      veic: {
        placa: 'MBC2448', RENAVAM: '00709229895', UF: 'SC',
        prop: { CPF: '44444444444', TAF: '454545445454', xNome: 'Proprietario', IE: '123456789012345', UF: 'SP', tpProp: '0' },
      },
    },
    cobr: { fat: { nFat: '1', vOrig: 10, vDesc: 2, vLiq: 8 }, dup: [{ nDup: '1', dVenc: '2024-01-26', vDup: 8 }] },
    infGTVe: [{ chCTe: '35240118760500000000640010000000011773821899', Comp: [{ tpComp: '1', vComp: 8, xComp: 'FRETE' }] }],
  },
  autXML: [{ CNPJ: '11111112222222' }],
  infRespTec: { CNPJ: '11111111111111', xContato: 'XContato', email: 'email@mail', fone: '11111111' },
});

// A Signature é obrigatória no XSD; esta é a vazia do XML de referência.
// A referência reprova no XSD em dois campos, que os testes de XSD trocam:
// o e-mail do responsável técnico (email@mail) e a IE do proprietário, com 15 dígitos.
export const REF = readFileSync(new URL('XMLCompleto_CTeOS_400.xml', dir), 'utf8');
export const comAssinatura = (xml: string) => xml.replace('</CTeOS>', REF.match(/<Signature.*<\/Signature>/)![0] + '</CTeOS>');

/**
 * CT-e OS real de homologação, série 888, `nCT` do relógio (+ `deslocamento`). Emitente: o titular do certificado.
 * Cadastro: CTEOS_UF (padrão MG), CTEOS_IE, CTEOS_CMUN, CTEOS_XMUN, sem recuo para as variáveis de outro documento.
 */
export function cteReal(cert: { certPEM: string }, deslocamento = 0): CTeOS {
  const e = process.env;
  const uf = (e.CTEOS_UF ?? 'MG') as UF;
  const mun = { cMun: e.CTEOS_CMUN!, xMun: e.CTEOS_XMUN!, UF: uf };
  return {
    ide: {
      cUF: codigoDaUF(uf), CFOP: '5357', natOp: 'PRESTACAO DE SERVICO DE TRANSPORTE',
      serie: 888, nCT: ((Math.floor(Date.now() / 1000) + deslocamento) % 999_999_999) + 1, dhEmi: new Date(),
      tpImp: '1', tpEmis: '1', tpAmb: '2', tpCTe: '0', procEmi: '0', verProc: 'acbrjs 0.1',
      cMunEnv: mun.cMun, xMunEnv: mun.xMun, UFEnv: uf, modal: '01', tpServ: '6', indIEToma: '9',
      cMunIni: mun.cMun, xMunIni: mun.xMun, UFIni: uf, cMunFim: mun.cMun, xMunFim: mun.xMun, UFFim: uf,
    },
    emit: {
      CNPJ: titular(cert).cnpj, IE: e.CTEOS_IE!, xNome: 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL',
      enderEmit: { xLgr: 'RUA TESTE', nro: '1', xBairro: 'CENTRO', ...mun },
      CRT: '3',
    },
    // Tomador obrigatório em transporte de pessoas (rejeição 757). CPF de teste válido, não contribuinte.
    toma: {
      CPF: '11144477735', xNome: 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL',
      enderToma: { xLgr: 'RUA TESTE', nro: '2', xBairro: 'CENTRO', ...mun },
    },
    vPrest: { vTPrest: 100, vRec: 100 },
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
      infServico: { xDescServ: 'FRETAMENTO EVENTUAL' },
      // Operação interna exige o registro estadual (rejeição 839); TAF é para interestadual.
      rodoOS: { NroRegEstadual: '1'.padStart(25, '0'), infFretamento: { tpFretamento: '1', dhViagem: new Date(Date.now() + 86_400_000) } },
    },
  };
}
