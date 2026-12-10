// Dados compartilhados pelos testes do BP-e TM.
import assert from 'node:assert/strict';
import forge from 'node-forge';
import type { BPeTM } from '../../src/bpe/model.ts';

/**
 * Objeto equivalente a `BPeTM-referencia.xml`. Vem de `AlimentarBPeTM` do demo do ACBr
 * (`Frm_ACBrBPe.pas:785-1023`), com emitente, série e municípios de teste e duas trocas:
 * CST 200 no IBS/CBS (com 000 o ACBr descarta o `gIBSCBS`) e sem `gTribCompraGov` (fora do escopo).
 * Cada chamada devolve um objeto novo.
 */
export const referencia = (): BPeTM => ({
  ide: {
    cUF: 31, tpAmb: '2', serie: 888, nBP: 1, cBP: 12345678, modal: '1',
    dhEmi: new Date('2026-11-16T10:00:00-03:00'), dCompet: '2026-11-16',
    tpEmis: '1', verProc: '1.0.0.0', CFOP: '5104',
  },
  emit: {
    CNPJ: '11222333000181', IE: '12345678901', xNome: 'EMPRESA DE TESTE', xFant: 'TESTE',
    IM: '123', CNAE: '1234567', CRT: '3',
    enderEmit: {
      xLgr: 'RUA DE TESTE', nro: '100', xCpl: 'SALA 1', xBairro: 'CENTRO', cMun: '3131901', xMun: 'ITABIRITO',
      CEP: '35450000', UF: 'MG', fone: '3133334444', email: 'endereco@provedor.com.br',
    },
  },
  detBPeTM: [{
    idEqpCont: 1, UFIniViagem: 'MG', UFFimViagem: 'MG', placa: 'XYZ1234', prefixo: '123',
    det: [{
      nViagem: 1, cMunIni: '3131901', cMunFim: '3131901', nContInicio: '1', nContFim: '2', qPass: 10, vBP: 100,
      imp: {
        ICMS: { tipo: 'ICMS00', CST: '00', vBC: 98, pICMS: 18, vICMS: 17.64 },
        IBSCBS: {
          CST: '200', cClassTrib: '000001',
          gIBSCBS: {
            vBC: 100,
            gIBSUF: { pIBSUF: 5, gDif: { pDif: 5, vDif: 50 }, gDevTrib: { vDevTrib: 50 }, gRed: { pRedAliq: 5, pAliqEfet: 5 }, vIBSUF: 50 },
            gIBSMun: { pIBSMun: 5, gDif: { pDif: 5, vDif: 50 }, gDevTrib: { vDevTrib: 50 }, gRed: { pRedAliq: 5, pAliqEfet: 5 }, vIBSMun: 50 },
            vIBS: 100,
            gCBS: { pCBS: 5, gDif: { pDif: 5, vDif: 50 }, gDevTrib: { vDevTrib: 50 }, gRed: { pRedAliq: 5, pAliqEfet: 5 }, vCBS: 50 },
            gTribRegular: {
              CSTReg: '000', cClassTribReg: '000001',
              pAliqEfetRegIBSUF: 5, vTribRegIBSUF: 50, pAliqEfetRegIBSMun: 5, vTribRegIBSMun: 50, pAliqEfetRegCBS: 5, vTribRegCBS: 50,
            },
          },
        },
      },
      Comp: [{ xNome: 'IDOSOS', qComp: 1 }, { xNome: 'VT', qComp: 9 }],
    }],
  }],
  total: {
    qPass: 10, vBP: 100, ICMSTot: { vBC: 100, vICMS: 18 },
    IBSCBSTot: {
      vBCIBSCBS: 100,
      gIBS: { gIBSUF: { vDif: 100, vDevTrib: 100, vIBSUF: 100 }, gIBSMun: { vDif: 100, vDevTrib: 100, vIBSMun: 100 }, vIBS: 100 },
      gCBS: { vDif: 100, vDevTrib: 100, vCBS: 100 },
    },
    vTotDFe: 100,
  },
  infAdic: { infCpl: 'Informações Complementares' },
  infRespTec: { CNPJ: '11222333000181', xContato: 'CONTATO DE TESTE', email: 'contato@provedor.com.br', fone: '3133334444' },
});

/** Cola uma `Signature` vazia, só para o XML passar no XSD. */
export const comAssinatura = (xml: string) => xml.replace('</BPeTM>',
  '<Signature xmlns="http://www.w3.org/2000/09/xmldsig#"><SignedInfo>' +
  '<CanonicalizationMethod Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/>' +
  '<SignatureMethod Algorithm="http://www.w3.org/2000/09/xmldsig#rsa-sha1"/>' +
  `<Reference URI="#${xml.match(/Id="(BPe\d{44})"/)![1]}"><Transforms>` +
  '<Transform Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature"/>' +
  '<Transform Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/></Transforms>' +
  '<DigestMethod Algorithm="http://www.w3.org/2000/09/xmldsig#sha1"/><DigestValue/></Reference></SignedInfo>' +
  '<SignatureValue/><KeyInfo><X509Data><X509Certificate/></X509Data></KeyInfo></Signature></BPeTM>');

/**
 * BP-e TM real de homologação, série 888, `nBP` do relógio (+ `deslocamento`). Emitente: o titular do certificado.
 * Cadastro na SEFAZ-MG do `.env`: BPE_IE, BPE_TAR, BPE_CMUN, BPE_XMUN, BPE_CEP.
 */
export function bpeReal(cert: { certPEM: string }, deslocamento = 0): BPeTM {
  const cn = forge.pki.certificateFromPem(cert.certPEM).subject.getField('CN').value as string;
  const [razao, cnpj] = cn.split(':') as [string, string];
  const env = (k: string) => process.env[k] ?? assert.fail(`Falta ${k}`);
  const cMun = env('BPE_CMUN');
  const b = referencia();
  // CFOP 5351 (transporte intermunicipal) e CNAE 4921302, perfil já autorizado em MG.
  b.ide = { ...b.ide, tpAmb: '2', serie: 888, nBP: ((Math.floor(Date.now() / 1000) + deslocamento) % 999_999_999) + 1, dhEmi: new Date(), cBP: undefined, verProc: 'acbrjs 0.1', CFOP: '5351' };
  b.ide.dCompet = b.ide.dhEmi.toISOString().slice(0, 10);
  b.emit = {
    // Modal rodoviário exige o TAR (rejeição 414).
    ...b.emit, CNPJ: cnpj, IE: env('BPE_IE'), TAR: env('BPE_TAR'), xNome: razao, xFant: undefined, IM: '00000', CNAE: '4921302',
    enderEmit: { ...b.emit.enderEmit, cMun, xMun: env('BPE_XMUN'), CEP: env('BPE_CEP'), xCpl: undefined },
  };
  // Perfil do BP-e TM autorizado: ICMS isento (CST 40) e IBS/CBS isento (CST 400), totais de imposto zerados.
  // Com ICMS00 a SEFAZ-MG devolveu 700 mesmo com a base fechando (ver PROGRESSO.md).
  for (const e of b.detBPeTM) for (const d of e.det) {
    Object.assign(d, { cMunIni: cMun, cMunFim: cMun });
    d.imp = { ICMS: { tipo: 'ICMS45', CST: '40' }, IBSCBS: { CST: '400', cClassTrib: '400001' } };
  }
  b.total = {
    qPass: 10, vBP: 100, ICMSTot: { vBC: 0, vICMS: 0 }, vTotDFe: 100,
    IBSCBSTot: {
      vBCIBSCBS: 0,
      gIBS: { gIBSUF: { vDif: 0, vDevTrib: 0, vIBSUF: 0 }, gIBSMun: { vDif: 0, vDevTrib: 0, vIBSMun: 0 }, vIBS: 0 },
      gCBS: { vDif: 0, vDevTrib: 0, vCBS: 0 },
    },
  };
  b.infRespTec = { ...b.infRespTec!, CNPJ: cnpj };

  return b;
}
