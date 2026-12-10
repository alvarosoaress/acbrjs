import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { autorizar } from '../../src/nfe/autorizar.ts';
import { cancelar } from '../../src/nfe/cancelar.ts';
import { consultar } from '../../src/nfe/consultar.ts';
import { desenharDANFE, montarDados } from '../../src/nfe/danfe.ts';
import { enviarEPEC, gerarEPEC } from '../../src/nfe/epec.ts';
import { chaveDoXML, gerarNFe } from '../../src/nfe/gerar.ts';
import type { NFe } from '../../src/nfe/model.ts';
import { statusServico } from '../../src/nfe/status.ts';
import { validarNFe } from '../../src/nfe/xsd.ts';
import { pfxDeTeste } from '../apoio.ts';
import { notaReal, referencia, restaurarSefaz, retEnvEvento, simularSefaz, validarEvento } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const XJUST = 'SEFAZ autorizadora fora do ar';

function nfeEm(tpEmis: NFe['ide']['tpEmis']): string {
  const nfe = referencia();
  Object.assign(nfe.ide, { tpEmis, dhCont: new Date('2026-12-10T13:00:00Z'), xJust: XJUST });
  return assinar(gerarNFe(nfe), 'infNFe', CERT);
}

const SAIDA = new URL('../../saida/', import.meta.url);

test('NF-e: tpEmis 2, 4, 5, 6 e 7 passam no XSD, com dhCont e xJust depois de verProc', async () => {
  for (const tpEmis of ['2', '4', '5', '6', '7'] as const) {
    const xml = nfeEm(tpEmis);
    assert.equal(chaveDoXML(xml)[34], tpEmis);
    assert.match(xml, /<\/verProc><dhCont>2026-12-10T10:00:00-03:00<\/dhCont><xJust>SEFAZ autorizadora fora do ar<\/xJust>/);
    assert.deepEqual(await validarNFe(xml), [], `tpEmis ${tpEmis}`);
  }
});

test('NF-e: autorização, recibo, consulta e cancelamento no SVC; FS-DA na UF', async () => {
  const pedidos = simularSefaz(
    '<retEnviNFe><cStat>103</cStat><xMotivo>Lote recebido</xMotivo><infRec><nRec>351000000000001</nRec></infRec></retEnviNFe>',
    '<retConsReciNFe><cStat>999</cStat><xMotivo>simulado</xMotivo></retConsReciNFe>',
    '<retEnviNFe><cStat>999</cStat><xMotivo>simulado</xMotivo></retEnviNFe>',
  );
  try {
    const svcAN = nfeEm('6');
    const r = await autorizar(svcAN, { cert: CERT, intervaloMs: 1000, tentativas: 1 });
    assert.equal(r.xmlAssinado, svcAN);
    assert.deepEqual(r.avisos, []);
    await autorizar(nfeEm('7'), { cert: CERT });
    await autorizar(nfeEm('5'), { cert: CERT });
    const chave = chaveDoXML(svcAN);
    await consultar(chave, '2', CERT, undefined, true);
    await cancelar({ chave, nProt: '135260000000001', xJust: 'Erro na digitacao da nota', tpAmb: '2', svc: true }, CERT);
    await cancelar({ chave, nProt: '135260000000001', xJust: 'Erro na digitacao da nota', tpAmb: '2' }, CERT);
    assert.deepEqual(pedidos.map((p) => p.url), [
      urlServico('NFe', 'SVC-AN', '2', 'NfeAutorizacao'),
      urlServico('NFe', 'SVC-AN', '2', 'NFeRetAutorizacao'),
      urlServico('NFe', 'SVC-RS', '2', 'NfeAutorizacao'),
      urlServico('NFe', 'SP', '2', 'NfeAutorizacao'),
      urlServico('NFe', 'SVC-AN', '2', 'NfeConsultaProtocolo'),
      urlServico('NFe', 'SVC-AN', '2', 'RecepcaoEvento'),
      urlServico('NFe', 'SP', '2', 'RecepcaoEvento'),
    ]);
    // O evento no SVC mantém o cOrgao da UF da chave.
    assert.match(pedidos[5]!.corpo, /<cOrgao>35<\/cOrgao>/);
  } finally {
    restaurarSefaz();
  }
});

test('DANFE FS-DA: chave de contingência, 2º código de barras e faixa, nos dois leiautes', async () => {
  const xml = nfeEm('5');
  const d = montarDados(xml);
  const p = d.protocolo;
  assert.equal(p.descricao, 'DADOS DA NF-E');
  assert.equal(p.barrasContingencia!.length, 36);
  assert.equal(p.barrasContingencia!.slice(2, 3), '5');
  assert.equal(p.substitui, p.texto);
  assert.equal(p.aviso, null);
  assert.equal(p.consulta, false);
  assert.equal(p.homologacao, 'AMBIENTE DE HOMOLOGAÇÃO - NF-E SEM VALOR FISCAL');
  assert.deepEqual(p.contingencia, {
    aviso: 'DANFE em Contingência - Impresso em decorrência de problemas técnicos',
    linha: `Data / Hora da entrada em contingência: 10/12/2026 10:00:00 Motivo contingência: ${XJUST}`,
  });
  mkdirSync(SAIDA, { recursive: true });
  writeFileSync(new URL('danfe-contingencia-fsda.pdf', SAIDA), await desenharDANFE(xml));
  writeFileSync(new URL('danfe-contingencia-fsda-padrao.pdf', SAIDA), await desenharDANFE(xml, { leiaute: 'padrao' }));
});

test('DANFE EPEC: registro do evento até a autorização; SVC só com a faixa', async () => {
  const xml = nfeEm('4');
  const p = montarDados(xml, { epec: { nProt: '891260000000001', dhRegEvento: '2026-12-10T10:05:00-03:00' } }).protocolo;
  assert.equal(p.descricao, 'NÚMERO DE REGISTRO DO EPEC');
  assert.equal(p.texto, '891260000000001 10/12/2026 10:05:00');
  assert.match(p.contingencia!.aviso, /DPEC regularmente recebida/);
  writeFileSync(new URL('danfe-contingencia-epec.pdf', SAIDA), await desenharDANFE(xml, { epec: { nProt: '891260000000001' } }));
  const proc = `<nfeProc versao="4.00">${xml}<protNFe><infProt><nProt>135260000000001</nProt><dhRecbto>2026-12-10T11:00:00-03:00</dhRecbto><cStat>100</cStat></infProt></protNFe></nfeProc>`;
  const autorizada = montarDados(proc).protocolo;
  assert.equal(autorizada.descricao, 'PROTOCOLO DE AUTORIZAÇÃO DE USO');
  assert.equal(autorizada.contingencia, null);

  const svc = montarDados(nfeEm('6')).protocolo;
  assert.equal(svc.aviso, null);
  assert.equal(svc.barrasContingencia, null);
  assert.match(svc.contingencia!.aviso, /problemas técnicos/);
});

test('EPEC: evento 110140 tirado da NF-e, no XSD, enviado ao Ambiente Nacional', async () => {
  const xml = nfeEm('4');
  const chave = chaveDoXML(xml);
  const retorno = retEnvEvento(136, 'Evento registrado, mas nao vinculado a NF-e')
    .replace(/<chNFe>\d+<\/chNFe><tpEvento>210210<\/tpEvento><xEvento>Ciencia da Operacao<\/xEvento>/, `<chNFe>${chave}</chNFe><tpEvento>110140</tpEvento><xEvento>EPEC autorizado</xEvento>`)
    .replace('<CNPJDest>11222333000181</CNPJDest>', '<cOrgaoAutor>35</cOrgaoAutor>');
  const pedidos = simularSefaz(retorno);
  try {
    const r = await enviarEPEC(xml, CERT);
    const p = pedidos[0]!;
    assert.equal(p.url, urlServico('NFe', 'AN', '2', 'RecepcaoEvento'));
    assert.match(p.corpo, new RegExp(`<infEvento Id="ID110140${chave}01"><cOrgao>91</cOrgao>`));
    // dhEmi, vNF, vICMS e vST iguais aos da nota.
    assert.match(p.corpo, new RegExp(`<cOrgaoAutor>35</cOrgaoAutor><tpAutor>1</tpAutor><verAplic>[^<]+</verAplic><dhEmi>${xml.match(/<dhEmi>([^<]+)/)![1]}</dhEmi>`));
    assert.match(p.corpo, new RegExp(`<vNF>${xml.match(/<vNF>([^<]+)/)![1]}</vNF>`));
    assert.deepEqual(await validarEvento(p.corpo.match(/<envEvento.*<\/envEvento>/)![0], 'envEPEC_v1.00.xsd'), []);
    assert.deepEqual([r.sucesso, r.cStat, r.nProt, r.dhRegEvento], [true, 136, '891260000000001', '2026-11-12T10:00:01-03:00']);
    assert.deepEqual(await validarEvento(r.xmlProc!, 'procEPEC_v1.00.xsd'), []);
  } finally {
    restaurarSefaz();
  }
  assert.throws(() => gerarEPEC(nfeEm('5')), /só para NF-e com tpEmis 4/);
});

/* ------------------- reais: homologação, série 888, MG ------------------- */
// Só com NFE_CONTINGENCIA=1: cada teste cria uma NF-e de verdade. Certificado e cadastro como em autorizar.test.ts.

const REAL = { skip: process.env.NFE_CONTINGENCIA !== '1' };
const certReal = () => lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);

function contingenciaReal(cert: ReturnType<typeof certReal>, tpEmis: NFe['ide']['tpEmis'], deslocamento: number): string {
  const nfe = notaReal(cert, deslocamento);
  Object.assign(nfe.ide, { tpEmis, dhCont: new Date(Date.now() - 60_000), xJust: 'Teste de contingencia em homologacao' });
  assert.equal(nfe.ide.tpAmb, '2');
  assert.equal(nfe.ide.serie, 888);
  return assinar(gerarNFe(nfe), 'infNFe', cert);
}

async function transmitir(xml: string, cert: ReturnType<typeof certReal>, nome: string) {
  const r = await autorizar(xml, { cert, validarXSD: true });
  console.log(`${nome} ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  writeFileSync(new URL(`${r.chave}-nfeProc.xml`, SAIDA), r.xmlProc!);
  return r;
}

test('real: FS-DA impressa e transmitida depois à UF', REAL, async () => {
  const cert = certReal();
  const xml = contingenciaReal(cert, '5', 0);
  mkdirSync(SAIDA, { recursive: true });
  writeFileSync(new URL(`${chaveDoXML(xml)}-danfe-fsda.pdf`, SAIDA), await desenharDANFE(xml));
  const r = await transmitir(xml, cert, 'FS-DA');
  writeFileSync(new URL(`${r.chave}-danfe-fsda-autorizada.pdf`, SAIDA), await desenharDANFE(r.xmlProc!));
});

test('real: EPEC no Ambiente Nacional e a nota transmitida depois à UF', REAL, async () => {
  const cert = certReal();
  const xml = contingenciaReal(cert, '4', 7);
  const ev = await enviarEPEC(xml, cert);
  console.log(`EPEC ${chaveDoXML(xml)}: ${ev.cStat} ${ev.xMotivo} ${ev.nProt ?? ''}`);
  if (!ev.sucesso) console.log(ev.xmlRetorno);
  assert.equal(ev.sucesso, true);
  mkdirSync(SAIDA, { recursive: true });
  writeFileSync(new URL(`${chaveDoXML(xml)}-procEPEC.xml`, SAIDA), ev.xmlProc!);
  writeFileSync(new URL(`${chaveDoXML(xml)}-danfe-epec.pdf`, SAIDA), await desenharDANFE(xml, { epec: { nProt: ev.nProt!, dhRegEvento: ev.dhRegEvento } }));
  await transmitir(xml, cert, 'EPEC');
});

test('real: SVC-AN (status e autorização; a SEFAZ recusa se a UF não ativou o SVC)', REAL, async () => {
  const cert = certReal();
  const status = await statusServico('MG', '2', cert, 'SVC-AN');
  console.log(`status SVC-AN: ${status.cStat} ${status.xMotivo}`);
  const xml = contingenciaReal(cert, '6', 14);
  const r = await autorizar(xml, { cert, validarXSD: true });
  console.log(`SVC-AN ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  assert.ok(r.cStat > 0);
  if (r.autorizado) writeFileSync(new URL(`${r.chave}-nfeProc.xml`, SAIDA), r.xmlProc!);
});
