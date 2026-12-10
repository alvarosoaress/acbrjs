import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { X509Certificate } from 'node:crypto';
import { lerCertificado } from '../src/comum/certificado.ts';
import type { UF } from '../src/cte/model.ts';
import { lerChave, urlServico } from '../src/comum/servicos.ts';
import { chamar, comVagaDoCertificado, ENVIOS_POR_CERTIFICADO, envelope, extrairResultado } from '../src/comum/soap.ts';
import { ErroDFe } from '../src/comum/erros.ts';
import { ambiente, pfxDeTeste } from './apoio.ts';
import { statusServico } from '../src/cte/status.ts';
import { lerTag } from '../src/comum/xml.ts';

test('urlServico segue CTeOS -> CTe pelo Usar=', () => {
  assert.equal(urlServico('CTeOS', 'SP', '2', 'CTeStatusServico'), 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx');
  assert.equal(urlServico('CTeOS', 'SP', '2', 'CTeRecepcaoOS'), 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoOSV4.asmx');
  // TO não tem seção própria com URLs: CTeOS_TO_H -> CTe_TO_H -> CTe_SVRS_H.
  assert.match(urlServico('CTeOS', 'TO', '2', 'CTeStatusServico'), /svrs\.rs\.gov\.br/);
});

test('urlServico usa a maior versão que não passa da pedida', () => {
  assert.equal(urlServico('CTeOS', 'SP', '2', 'CTeStatusServico', '4.10'), urlServico('CTeOS', 'SP', '2', 'CTeStatusServico', '4.00'));
  assert.equal(urlServico('CTeOS', 'SP', '2', 'CTeStatusServico', '3.50'), 'https://homologacao.nfe.fazenda.sp.gov.br/cteWEB/services/cteStatusServico.asmx');
  assert.throws(() => urlServico('CTeOS', 'SP', '2', 'CTeStatusServico', '2.00'), /não encontrado/);
});

test('chaves do .ini ignoram maiúsculas', () => {
  assert.equal(lerChave('CTe', 'SP', '2', 'url-qrcode'), lerChave('CTe', 'SP', '2', 'URL-QRCode'));
});

test('envelope SOAP 1.2 sem header e leitura do Result', () => {
  assert.equal(
    envelope('cte', 'CTeStatusServicoV4', '<x/>'),
    '<soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" ' +
      'xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"><soap12:Body>' +
      '<cteDadosMsg xmlns="http://www.portalfiscal.inf.br/cte/wsdl/CTeStatusServicoV4"><x/></cteDadosMsg></soap12:Body></soap12:Envelope>',
  );
  const resposta = '<soap:Envelope><soap:Body><cteStatusServicoCTResult xmlns="ns"><ret><cStat>107</cStat></ret></cteStatusServicoCTResult></soap:Body></soap:Envelope>';
  const r = extrairResultado(resposta, 'cteStatusServicoCT');
  assert.equal(r, '<ret><cStat>107</cStat></ret>');
  assert.equal(lerTag(r, 'cStat'), '107');
  const an = '<soap:Body><nfeRecepcaoEventoNFResult xmlns="ns"><retEnvEvento><cStat>128</cStat></retEnvEvento></nfeRecepcaoEventoNFResult></soap:Body>';
  assert.equal(extrairResultado(an, 'nfeRecepcaoEvento'), '<retEnvEvento><cStat>128</cStat></retEnvEvento>');
});

// Teste real em homologação: CTE_PFX=caminho CTE_PFX_SENHA=senha [CTE_UF=SP] npm test
// O certificado de testes só pode ser usado em homologação.
test('status do serviço em homologação responde 107', { skip: !process.env.CTE_PFX_SENHA }, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const uf = (process.env.CTE_UF ?? 'SP') as UF;
  const s = await statusServico(uf, ambiente('CTE'), cert);
  console.log(`${uf}: ${s.cStat} ${s.xMotivo}`);
  assert.equal(s.cStat, 107, s.xml);
});

test('falha de rede vira ErroDFe do tipo conexao', async () => {
  const cert = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
  await assert.rejects(
    chamar({ doc: 'cte', url: 'https://127.0.0.1:1/x', servico: 'S', acao: 'a', corpo: '<x/>', cert }),
    (e) => e instanceof ErroDFe && e.tipo === 'conexao' && /ECONNREFUSED/.test(e.message),
  );
});

test('no máximo ENVIOS_POR_CERTIFICADO envios por vez por certificado, independentes entre si', async () => {
  const certs = [pfxDeTeste('1234'), pfxDeTeste('1234')].map((p) => lerCertificado(p, '1234', new Date('2026-11-11')));
  assert.notEqual(certs[0]!.certPEM, certs[1]!.certPEM);
  const ativas = [0, 0];
  const pico = [0, 0];
  let total = 0;
  let picoTotal = 0;
  const tarefa = (i: number) => async () => {
    pico[i] = Math.max(pico[i]!, ++ativas[i]!);
    picoTotal = Math.max(picoTotal, ++total);
    await new Promise((r) => setTimeout(r, 5));
    ativas[i]!--;
    total--;
  };
  await Promise.all(Array.from({ length: 40 }, (_, n) => comVagaDoCertificado(certs[n % 2]!, tarefa(n % 2))));
  assert.deepEqual(pico, [ENVIOS_POR_CERTIFICADO, ENVIOS_POR_CERTIFICADO]);
  assert.equal(picoTotal, 2 * ENVIOS_POR_CERTIFICADO);
});

test('raiz ICP-Brasil v10 embutida é a do ITI', () => {
  const c = new X509Certificate(readFileSync(new URL('../data/icp-brasil-v10.pem', import.meta.url)));
  assert.match(c.subject, /CN=Autoridade Certificadora Raiz Brasileira v10/);
  assert.equal(c.fingerprint.replaceAll(':', ''), '6C155ED7271A904A0DC040F0C857FF53BF6DB290');
  assert.ok(c.ca);
});

test('intermediária SERPRO AR46 embutida é a da GlobalSign', () => {
  const c = new X509Certificate(readFileSync(new URL('../data/serpro-ar46-ov-tls-ca-2025.pem', import.meta.url)));
  assert.match(c.subject, /CN=AC SERPRO AR46 OV TLS CA 2025/);
  assert.match(c.issuer, /CN=GlobalSign Root R46/);
  assert.equal(c.fingerprint.replaceAll(':', ''), 'F88AB54A8D4819790D19FACE63720F651E7BC2E8');
  assert.ok(c.ca);
});
