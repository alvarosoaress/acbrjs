// Dados e validação compartilhados pelos testes.
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import forge from 'node-forge';
import type { CTeOS } from '../src/cte/model.ts';
export { validarXSD as validar } from '../src/comum/xsd.ts';

const dir = new URL('./', import.meta.url);

// Mesmos dados de test/XMLCompleto_CTeOS_400.xml, gerado pelo ACBr.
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

/** PFX autoassinado, válido de 2024-01-01 a 2030-01-01, com cifra 3DES como a de muitos A1. */
export function pfxDeTeste(senha: string): Buffer {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const chave = forge.pki.privateKeyFromPem(privateKey.export({ type: 'pkcs1', format: 'pem' }).toString());
  const cert = forge.pki.createCertificate();
  cert.publicKey = forge.pki.setRsaPublicKey(chave.n, chave.e);
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date('2024-01-01T00:00:00Z');
  cert.validity.notAfter = new Date('2030-01-01T00:00:00Z');
  const nome = [{ name: 'commonName', value: 'TESTE:18760500000000' }];
  cert.setSubject(nome);
  cert.setIssuer(nome);
  cert.sign(chave, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(chave, [cert], senha, { algorithm: '3des' });
  return Buffer.from(forge.asn1.toDer(p12).getBytes(), 'binary');
}


/** Razão social e CNPJ do titular, lidos do CN do certificado ("RAZAO:CNPJ"). Testes reais não gravam CNPJ no código. */
export function titular(cert: { certPEM: string }): { razao: string; cnpj: string } {
  const cn = forge.pki.certificateFromPem(cert.certPEM).subject.getField('CN').value as string;
  const [razao, cnpj] = cn.split(':') as [string, string];
  return { razao, cnpj };
}

/** Chaves que nenhum teste real pode cancelar ou inutilizar: uma por linha em `saida/reservadas.txt`, que fica fora do git. */
export function reservada(chave: string): boolean {
  try {
    return readFileSync(new URL('../saida/reservadas.txt', import.meta.url), 'utf8').split(/\s+/).includes(chave);
  } catch {
    return false;
  }
}

/** Ambiente dos testes reais: produção ('1') só com `<DOC>_PRODUCAO=1` no `.env`; senão, homologação ('2'). */
export function ambiente(doc: 'CTE' | 'NFE' | 'BPETM' | 'NFSE'): '1' | '2' {
  return process.env[`${doc}_PRODUCAO`] === '1' ? '1' : '2';
}
