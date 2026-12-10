import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { lerRetorno, autorizar } from '../src/cte/autorizar.ts';
import { assinar } from '../src/comum/assinar.ts';
import { lerCertificado } from '../src/comum/certificado.ts';
import { gerarCTeOS } from '../src/cte/gerar.ts';
import type { CTeOS, UF } from '../src/cte/model.ts';
import { adicionarQRCode, chaveDoXML } from '../src/cte/qrcode.ts';
import { codigoDaUF } from '../src/comum/util.ts';
import { ambiente, pfxDeTeste, referencia, titular, validar } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));

function assinadoDeTeste() {
  const cte = referencia();
  cte.infRespTec!.email = 'email@mail.com';
  cte.infCTeNorm!.rodoOS!.veic!.prop!.IE = '12345678901234';
  return adicionarQRCode(assinar(gerarCTeOS(cte), 'infCte', CERT));
}

const retorno = (xml: string, cStat: number, xMotivo: string) => {
  const chave = chaveDoXML(xml);
  const digVal = xml.match(/<DigestValue>([^<]+)</)![1];
  return (
    '<retCTeOS xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><tpAmb>2</tpAmb><cUF>35</cUF><verAplic>SP-CTe</verAplic>' +
    '<cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo><protCTe versao="4.00"><infProt Id="CTe135240000000001">' +
    `<tpAmb>2</tpAmb><verAplic>SP-CTe</verAplic><chCTe>${chave}</chCTe><dhRecbto>2024-01-26T10:12:15-03:00</dhRecbto>` +
    `<nProt>135240000000001</nProt><digVal>${digVal}</digVal><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></infProt></protCTe></retCTeOS>`
  );
};

test('retorno autorizado monta o cteOSProc, que passa no XSD', async () => {
  const xml = assinadoDeTeste();
  const r = lerRetorno(retorno(xml, 100, 'Autorizado o uso do CT-e'), xml);
  assert.equal(r.autorizado, true);
  assert.equal(r.cStat, 100);
  assert.equal(r.nProt, '135240000000001');
  assert.equal(r.chave, chaveDoXML(xml));
  assert.ok(r.xmlProc!.startsWith(`<cteOSProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">${xml}<protCTe versao="4.00">`));
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procCTeOS_v4.00.xsd'), []);
});

test('rejeição no protocolo volta como resultado, sem cteOSProc', () => {
  const xml = assinadoDeTeste();
  const r = lerRetorno(retorno(xml, 539, 'Rejeicao: Duplicidade de CT-e'), xml);
  assert.deepEqual([r.autorizado, r.cStat, r.xMotivo, r.xmlProc], [false, 539, 'Rejeicao: Duplicidade de CT-e', undefined]);
});

test('rejeição sem protocolo usa o cStat do retorno', () => {
  const xml = assinadoDeTeste();
  const ret = '<retCTeOS versao="4.00"><tpAmb>2</tpAmb><cUF>35</cUF><verAplic>SP</verAplic><cStat>215</cStat><xMotivo>Rejeicao: Falha no schema XML</xMotivo></retCTeOS>';
  const r = lerRetorno(ret, xml);
  assert.deepEqual([r.autorizado, r.cStat, r.xMotivo, r.nProt], [false, 215, 'Rejeicao: Falha no schema XML', undefined]);
});

/**
 * Emissão real em homologação. Só roda com CTE_EMITIR=1, para não emitir a cada `npm test`.
 * Regra do certificado de testes: só homologação e série 888.
 * Variáveis: CTE_PFX, CTE_PFX_SENHA, CTE_UF, CTE_IE, CTE_CMUN, CTE_XMUN.
 */
test('emite CT-e OS em homologação', { skip: process.env.CTE_EMITIR !== '1' }, async () => {
  const e = process.env;
  const cert = lerCertificado(readFileSync(e.CTE_PFX!), e.CTE_PFX_SENHA!);
  const uf = e.CTE_UF as UF;
  const mun = { cMun: e.CTE_CMUN!, xMun: e.CTE_XMUN!, UF: uf };
  const tpAmb = ambiente('CTE');
  const cte: CTeOS = {
    ide: {
      cUF: codigoDaUF(uf), CFOP: '5357', natOp: 'PRESTACAO DE SERVICO DE TRANSPORTE',
      serie: 888, nCT: (Math.floor(Date.now() / 1000) % 999_999_999) + 1, dhEmi: new Date(),
      tpImp: '1', tpEmis: '1', tpAmb, tpCTe: '0', procEmi: '0', verProc: 'acbrjs 0.1',
      cMunEnv: mun.cMun, xMunEnv: mun.xMun, UFEnv: uf, modal: '01', tpServ: '6', indIEToma: '9',
      cMunIni: mun.cMun, xMunIni: mun.xMun, UFIni: uf, cMunFim: mun.cMun, xMunFim: mun.xMun, UFFim: uf,
    },
    emit: {
      CNPJ: titular(cert).cnpj, IE: e.CTE_IE!, xNome: tpAmb === '2' ? 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL' : titular(cert).razao,
      enderEmit: { xLgr: 'RUA TESTE', nro: '1', xBairro: 'CENTRO', ...mun },
      CRT: '3',
    },
    // Tomador obrigatório em transporte de pessoas (rejeição 757). CPF de teste válido, não contribuinte.
    toma: {
      CPF: '11144477735', xNome: tpAmb === '2' ? 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL' : 'TOMADOR DE TESTE',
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
  assert.equal(cte.ide.tpAmb, tpAmb);
  assert.equal(cte.ide.serie, 888);
  const r = await autorizar(cte, { cert, validarXSD: true });
  console.log(`nCT ${cte.ide.nCT} chave ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procCTeOS_v4.00.xsd'), []);
  mkdirSync(new URL('../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../saida/${r.chave}-procCTeOS.xml`, import.meta.url), r.xmlProc!);
});
