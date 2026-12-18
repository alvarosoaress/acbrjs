// Dados do MDF-e compartilhados pelos testes de test/mdfe/.
import { readFileSync } from 'node:fs';
export { validar } from '../apoio.ts';
import type { MDFe } from '../../src/mdfe/model.ts';

const dir = new URL('./', import.meta.url);

/** XML de referência de test/mdfe/<nome>.xml. */
export const ref = (nome: string): string => readFileSync(new URL(`${nome}.xml`, dir), 'utf8');

/**
 * Referência rodoviária escrita à mão (o ACBr não tem XML de referência do MDF-e), na ordem do writer:
 * compactada, sem declaração, `infMDFeSupl` nem `Signature`.
 */
export const REF = ref('MDFe-referencia').replace(/>\s+</g, '><').trim();

/** Cola uma `Signature` vazia antes de `</MDFe>`: o XSD a exige. */
export const comAssinatura = (xml: string) => xml.replace(/<\/MDFe>$/, (fim) =>
  '<Signature xmlns="http://www.w3.org/2000/09/xmldsig#"><SignedInfo>' +
  '<CanonicalizationMethod Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/>' +
  '<SignatureMethod Algorithm="http://www.w3.org/2000/09/xmldsig#rsa-sha1"/>' +
  `<Reference URI="#${xml.match(/Id="(MDFe\d{44})"/)![1]}"><Transforms>` +
  '<Transform Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature"/>' +
  '<Transform Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/></Transforms>' +
  '<DigestMethod Algorithm="http://www.w3.org/2000/09/xmldsig#sha1"/><DigestValue/></Reference></SignedInfo>' +
  '<SignatureValue/><KeyInfo><X509Data><X509Certificate/></X509Data></KeyInfo></Signature>' + fim);

/** O trecho `<infModal …>…</infModal>` do XML. */
export const infModalDe = (xml: string): string => xml.match(/<infModal[^>]*>[\s\S]*<\/infModal>/)![0];

/** Objeto que gera `REF`: a cada chamada, um novo. */
export const referencia = (): MDFe => ({
  ide: {
    cUF: 35, tpAmb: '2', tpEmit: '1', tpTransp: '1', serie: 1, nMDF: 1, cMDF: 12345678, modal: '1',
    dhEmi: new Date('2026-12-10T10:00:00-03:00'), tpEmis: '1', procEmi: '0', verProc: '1.0', UFIni: 'SP', UFFim: 'BA',
    infMunCarrega: [{ cMunCarrega: '3503208', xMunCarrega: 'ARARAQUARA' }, { cMunCarrega: '3550308', xMunCarrega: 'SAO PAULO' }],
    infPercurso: ['MG'], dhIniViagem: new Date('2026-12-10T12:00:00-03:00'), indCanalVerde: '1',
  },
  emit: {
    CNPJ: '11222333000181', IE: '111111111111', xNome: 'EMPRESA DE TESTE LTDA', xFant: 'EMPRESA TESTE',
    enderEmit: {
      xLgr: 'RUA DE TESTE', nro: '100', xCpl: 'SALA 1', xBairro: 'CENTRO', cMun: '3550308', xMun: 'SAO PAULO',
      CEP: '01001000', UF: 'SP', fone: '1133334444', email: 'endereco@provedor.com.br',
    },
  },
  infModal: {
    rodo: {
      infANTT: {
        RNTRC: '12345678',
        infCIOT: [{ CIOT: '123456789012', CNPJ: '11222333000181' }],
        valePed: { disp: [{ CNPJForn: '11222333000181', CNPJPg: '11222333000181', nCompra: '789', vValePed: 100 }] },
        infContratante: [{ xNome: 'Nome do Contratante', CNPJ: '11222333000181', infContrato: { NroContrato: '1234', vContratoGlobal: 5000 } }],
        infPag: [{
          xNome: 'Nome do Responsavel pelo Pagamento', CNPJ: '11222333000181',
          Comp: [
            { tpComp: '01', vComp: 250 }, { tpComp: '02', vComp: 250 }, { tpComp: '03', vComp: 250 },
            { tpComp: '99', vComp: 250, xComp: 'Outros custos do Frete' },
          ],
          vContrato: 1000, indPag: '1',
          infPrazo: [{ nParcela: 1, dVenc: '2027-01-10', vParcela: 500 }, { nParcela: 2, dVenc: '2027-02-10', vParcela: 500 }],
          infBanc: { CNPJIPEF: '11444777000161' },
        }],
      },
      veicTracao: {
        cInt: '001', placa: 'ABC1234', RENAVAM: '123456789', tara: 5000, capKG: 4500, capM3: 400,
        condutor: [{ xNome: 'JOAO', CPF: '11144477735' }], tpRod: '01', tpCar: '02', UF: 'SP',
      },
      veicReboque: [{ cInt: '002', placa: 'XYZ4567', RENAVAM: '123456789', tara: 4000, capKG: 3000, capM3: 300, tpCar: '02', UF: 'SP' }],
    },
  },
  infDoc: {
    infMunDescarga: [
      {
        cMunDescarga: '2927408', xMunDescarga: 'SALVADOR',
        infCTe: [
          {
            chCTe: '35261211222333000181570010000001011000001017',
            infUnidTransp: [
              {
                tpUnidTransp: '1', idUnidTransp: 'ABC1234', lacUnidTransp: ['123'], qtdRat: 1,
                infUnidCarga: [{ tpUnidCarga: '4', idUnidCarga: 'AB45', lacUnidCarga: ['123'], qtdRat: 1 }],
              },
              {
                tpUnidTransp: '2', idUnidTransp: 'XYZ4567', lacUnidTransp: ['321'], qtdRat: 1,
                infUnidCarga: [{ tpUnidCarga: '4', idUnidCarga: 'DD98', lacUnidCarga: ['321'], qtdRat: 1 }],
              },
            ],
          },
          { chCTe: '35261211222333000181570010000001021000001022' },
        ],
      },
      {
        cMunDescarga: '2910800', xMunDescarga: 'FEIRA DE SANTANA',
        infCTe: [{
          chCTe: '35261211222333000181570010000001031000001038', SegCodBarra: '123456789012345678901234567890123456', indReentrega: '1',
          peri: [{ nONU: '1203', xNomeAE: 'GASOLINA', xClaRisco: '3', grEmb: 'II', qTotProd: '100 L', qVolTipo: '1 TANQUE' }],
          indPrestacaoParcial: '1', infNFePrestParcial: ['35261211444777000161550010000000011876543211'],
        }],
      },
    ],
  },
  seg: [
    { infResp: { respSeg: '1' }, infSeg: { xSeg: 'Nome da Seguradora', CNPJ: '11444777000161' }, nApol: '1234', nAver: ['67890'] },
    { infResp: { respSeg: '2', CNPJ: '11444777000161' }, infSeg: { xSeg: 'Nome da Seguradora', CNPJ: '11444777000161' }, nApol: '5678', nAver: ['67891', '67892'] },
  ],
  prodPred: {
    tpCarga: '01', xProd: 'Descricao do Produto', cEAN: '78967142344650', NCM: '01012100',
    infLotacao: { infLocalCarrega: { CEP: '14800000' }, infLocalDescarrega: { latitude: -12.9716, longitude: -38.5013 } },
  },
  tot: { qCTe: 3, vCarga: 3500, cUnid: '02', qCarga: 2.8 },
  lacres: ['123', '456'],
  autXML: [{ CNPJ: '11444777000161' }, { CPF: '11144477735' }],
  infAdic: { infAdFisco: 'Informacao de interesse do fisco.', infCpl: 'Empresa optante pelo Simples Nacional.; Caminhao VW.' },
  infRespTec: { CNPJ: '11222333000181', xContato: 'Responsavel Tecnico', email: 'resp@exemplo.com', fone: '1133334444' },
});
