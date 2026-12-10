import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { extrairResultado } from '../../src/comum/soap.ts';
import type { UF } from '../../src/comum/util.ts';
import { validarXSD } from '../../src/comum/xsd.ts';
import { gerarConsStatServ, lerStatus, statusServico } from '../../src/nfe/status.ts';
import { ambiente } from '../apoio.ts';

test('consStatServ é o do ACBr e passa no XSD', async () => {
  const corpo = gerarConsStatServ('MG', '2');
  assert.equal(corpo,
    '<consStatServ xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><tpAmb>2</tpAmb><cUF>31</cUF><xServ>STATUS</xServ></consStatServ>');
  assert.deepEqual(await validarXSD(corpo, 'nfe/consStatServ_v4.00.xsd'), []);
});

test('lerStatus lê o retConsStatServ', () => {
  const s = lerStatus('<retConsStatServ xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><tpAmb>2</tpAmb><verAplic>X</verAplic>' +
    '<cStat>107</cStat><xMotivo>Servico em Operacao</xMotivo><cUF>31</cUF><dhRecbto>2026-11-12T10:00:00-03:00</dhRecbto><tMed>1</tMed></retConsStatServ>');
  assert.equal(s.emOperacao, true);
  assert.equal(s.cStat, 107);
  assert.equal(s.xMotivo, 'Servico em Operacao');
  assert.equal(s.tMed, 1);
});

test('a resposta da NF-e 4.00 vem em nfeResultMsg, não em <acao>Result', () => {
  const resposta = '<S:Envelope><S:Body><nfeResultMsg xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeStatusServico4">' +
    '<retConsStatServ><cStat>107</cStat></retConsStatServ></nfeResultMsg></S:Body></S:Envelope>';
  assert.equal(extrairResultado(resposta, 'nfeStatusServicoNF'), '<retConsStatServ><cStat>107</cStat></retConsStatServ>');
});

// Teste real em homologação: CTE_PFX=caminho CTE_PFX_SENHA=senha [NFE_UF=MG] npm test
test('status da NF-e em homologação responde 107', { skip: !process.env.CTE_PFX_SENHA }, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const uf = (process.env.NFE_UF ?? 'MG') as UF;
  const s = await statusServico(uf, ambiente('NFE'), cert);
  console.log(`${uf}: ${s.cStat} ${s.xMotivo}`);
  assert.equal(s.cStat, 107, s.xml);
});
