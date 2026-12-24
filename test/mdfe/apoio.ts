// Dados do MDF-e compartilhados pelos testes de test/mdfe/.
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
export { validar } from '../apoio.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { codigoDaUF, type UF } from '../../src/comum/util.ts';
import { lerTag } from '../../src/comum/xml.ts';
import type { Certificado } from '../../src/comum/certificado.ts';
import { autorizar, gerarAssinado } from '../../src/mdfe/autorizar.ts';
import { consultar } from '../../src/mdfe/consultar.ts';
import { encerrar } from '../../src/mdfe/eventos.ts';
import { chaveDoXML } from '../../src/mdfe/qrcode.ts';
import type { MDFe } from '../../src/mdfe/model.ts';
import { titular } from '../apoio.ts';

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

export interface CTeDoEmitente {
  chave: string;
  cMunIni: string; xMunIni: string; UFIni: UF;
  cMunFim: string; xMunFim: string; UFFim: UF;
}

/**
 * Um `cteProc` de homologação do emitente (`<chave>-procCTe.xml` em `saida/`, modelo 57, tpAmb 2), para o MDF-e de
 * transportadora citar. Ordena por nome e devolve `lista[indice % lista.length]`; `undefined` sem nenhum.
 */
export function cteDoEmitente(cnpj: string, indice = 0, pasta = new URL('../../saida/', import.meta.url)): CTeDoEmitente | undefined {
  let nomes: string[];
  try { nomes = readdirSync(pasta); } catch { return undefined; }
  const lista = nomes
    .filter((n) => /^\d{44}-procCTe\.xml$/.test(n) && n.slice(20, 22) === '57' && n.slice(6, 20) === cnpj && n[34] === '1')
    .sort()
    .map((n) => ({ chave: n.slice(0, 44), xml: readFileSync(new URL(n, pasta), 'utf8') }))
    .filter((c) => lerTag(c.xml, 'tpAmb') === '2' && lerTag(c.xml.match(/<protCTe[\s\S]*<\/protCTe>/)?.[0] ?? '', 'cStat') === '100');
  const c = lista[indice % lista.length];
  if (!c) return undefined;
  const t = (nome: string) => lerTag(c.xml, nome)!;
  return {
    chave: c.chave,
    cMunIni: t('cMunIni'), xMunIni: t('xMunIni'), UFIni: t('UFIni') as UF,
    cMunFim: t('cMunFim'), xMunFim: t('xMunFim'), UFFim: t('UFFim') as UF,
  };
}

/**
 * MDF-e rodoviário real de homologação, série 888, `nMDF` do relógio (+ `deslocamento`). Emitente: o titular do certificado.
 * Cadastro: MDFE_UF (padrão MG), MDFE_IE, MDFE_CMUN, MDFE_XMUN, MDFE_RNTRC, MDFE_PLACA, sem recuo para as variáveis de outro documento.
 * Cita um `cteProc` do emitente em `saida/` (`pasta`); sem nenhum, lança `ErroDFe`.
 */
export function mdfeReal(cert: { certPEM: string }, deslocamento = 0, pasta?: URL): MDFe {
  const e = process.env;
  const uf = (e.MDFE_UF ?? 'MG') as UF;
  const { cnpj } = titular(cert);
  const cte = cteDoEmitente(cnpj, deslocamento > 0 ? 1 : 0, pasta);
  if (!cte) throw new ErroDFe('validacao', 'Nenhum cteProc do emitente em saida/; emita um CT-e 57 (CTE_EMITIR=1)');
  const m = referencia();
  const nome = 'MDFE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';
  m.ide = {
    ...m.ide, cUF: codigoDaUF(uf), tpAmb: '2', serie: 888, tpEmit: '1', tpEmis: '1', modal: '1', cMDF: undefined, tpTransp: undefined,
    nMDF: ((Math.floor(Date.now() / 1000) + deslocamento) % 999_999_999) + 1, dhEmi: new Date(), dhIniViagem: undefined,
    UFIni: cte.UFIni, UFFim: cte.UFFim, indCanalVerde: undefined, infPercurso: undefined,
    infMunCarrega: [{ cMunCarrega: cte.cMunIni, xMunCarrega: cte.xMunIni }],
  };
  m.emit = {
    CNPJ: cnpj, IE: e.MDFE_IE!, xNome: nome,
    enderEmit: { xLgr: 'RUA TESTE', nro: '1', xBairro: 'CENTRO', cMun: e.MDFE_CMUN!, xMun: e.MDFE_XMUN!, UF: uf },
  };
  m.infModal = {
    rodo: {
      infANTT: { ...(m.infModal as { rodo: { infANTT: object } }).rodo.infANTT, valePed: undefined, RNTRC: e.MDFE_RNTRC! },
      veicTracao: {
        placa: e.MDFE_PLACA!, tara: 5000, capKG: 4500, tpRod: '01', tpCar: '02', UF: uf,
        condutor: [{ xNome: 'JOAO', CPF: '11144477735' }],
      },
    },
  };
  m.infDoc = { infMunDescarga: [{ cMunDescarga: cte.cMunFim, xMunDescarga: cte.xMunFim, infCTe: [{ chCTe: cte.chave }] }] };
  m.tot = { qCTe: 1, vCarga: 100, cUnid: '01', qCarga: 10 };
  m.lacres = undefined;
  m.autXML = undefined;
  m.infAdic = undefined;
  m.infRespTec = { CNPJ: cnpj, xContato: 'Responsavel Tecnico', email: 'resp@exemplo.com', fone: '1133334444' };
  return m;
}

/** Consulta até 5 vezes, com 2 s entre elas, até o cStat 100: a base da SEFAZ pode demorar a ver o MDF-e recém-autorizado. */
export async function aguardarAutorizado(chave: string, cert: Certificado): Promise<number> {
  let cStat = 0;
  for (let i = 0; i < 5; i++) {
    cStat = (await consultar(chave, '2', cert)).cStat;
    if (cStat === 100) break;
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  return cStat;
}

// ---- Apoio dos testes reais: emitir e fechar (encerrar) o MDF-e ----
export const SAIDA = new URL('../../saida/', import.meta.url);

export function gravar(nome: string, conteudo: string) {
  mkdirSync(SAIDA, { recursive: true });
  writeFileSync(new URL(nome, SAIDA), conteudo);
}

export function dados(chave: string, m: ReturnType<typeof mdfeReal>) {
  const d = m.infDoc.infMunDescarga[0]!;
  // cUF e cMun da descarga (demo do ACBr): pode ser de outra UF que a do emitente.
  return { chave, tpAmb: '2' as const, cUF: d.cMunDescarga.slice(0, 2), cMun: d.cMunDescarga };
}

/** Emite e devolve chave e protocolo logo após autorizado: quem chama fecha o MDF-e em finally. */
export async function emitir(cert: Certificado, m: ReturnType<typeof mdfeReal>, xml?: string) {
  // Regra 8: a chave sai do XML antes do envio; se autorizar lançar (tempo/conexão) ou não autorizar, ela pode ter chegado à SEFAZ.
  const assinado = xml ?? gerarAssinado(m, cert);
  const chaveEnviada = chaveDoXML(assinado);
  let a;
  try {
    a = await autorizar(assinado, { cert });
  } catch (e) {
    registrarAberto(chaveEnviada);
    throw e;
  }
  console.log('autorizar', a.cStat, a.xMotivo);
  // Sem protocolo e com retorno ilegível (cStat NaN) não dá para saber se a SEFAZ autorizou: deixa registrado.
  if (!a.nProt && Number.isNaN(a.cStat)) registrarAberto(chaveEnviada);
  if (!a.autorizado) console.log(a.xmlRetorno); // rejeição não deixa MDF-e aberto
  assert.equal(a.autorizado, true, `${a.cStat} ${a.xMotivo}`);
  gravar(`${a.chave}-procMDFe.xml`, a.xmlProc!);
  return { chave: a.chave, nProt: a.nProt! };
}

export function registrarAberto(chave: string) {
  mkdirSync(SAIDA, { recursive: true });
  appendFileSync(new URL('mdfe-abertos.txt', SAIDA), chave + '\n');
}

/** Encerra; em insucesso ou exceção, registra em saida/mdfe-abertos.txt e falha o teste. */
export async function fechar(cert: Certificado, m: ReturnType<typeof mdfeReal>, chave: string, nProt: string) {
  let r;
  try {
    assert.equal(await aguardarAutorizado(chave, cert), 100);
    r = await encerrar({ ...dados(chave, m), nProt }, cert);
  } catch (e) {
    registrarAberto(chave);
    throw e;
  }
  console.log('encerrar', r.cStat, r.xMotivo);
  if (!r.sucesso) {
    registrarAberto(chave);
    console.log(r.xmlRetorno);
    assert.fail(`MDF-e ${chave} ficou aberto: ${r.cStat} ${r.xMotivo}; registrado em saida/mdfe-abertos.txt`);
  }
  gravar(`${chave}-procEventoMDFe-encerramento.xml`, r.xmlProc!);
  return r;
}
