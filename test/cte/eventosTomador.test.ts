import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { ufDoCodigo } from '../../src/comum/util.ts';
import { gerarEvento } from '../../src/cte/evento.ts';
import { autorizar } from '../../src/cte/autorizar.ts';
import { chaveDoXML } from '../../src/cte/qrcode.ts';
import {
  apropriarCreditoPresumido, cancelarPrestacaoEmDesacordo, estornarApropriacaoCreditoPresumido,
  gerarEventoApropriacaoCredito, gerarEventoCancelamentoDesacordo, gerarEventoDesacordo, gerarEventoEstornoApropriacao,
  prestacaoEmDesacordo,
} from '../../src/cte/eventosTomador.ts';
import { pfxDeTeste, titular } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { REF, cteRealTomador, validar } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const CHAVE = chaveDoXML(REF);
const AUTOR = '11444777000161';
const PROT = '135240000000001';
const NS = 'http://www.portalfiscal.inf.br/cte';
const DH = new Date('2026-12-01T10:00:00-03:00');
const base = { chave: CHAVE, tpAmb: '2' as const, autor: AUTOR };

afterEach(() => restaurarSefaz());

async function noXSD(xml: string, tag: string, xsd: string) {
  assert.deepEqual(await validar(assinar(xml, 'infEvento', CERT), 'cte/eventoCTe_v4.00.xsd'), []);
  const ev = xml.match(new RegExp(`<${tag}[ >].*</${tag}>`))![0].replace(`<${tag}`, `<${tag} xmlns="${NS}"`);
  assert.deepEqual(await validar(ev, `cte/${xsd}`), []);
}

test('gerarEvento sem autor não mudou', () => {
  const det = '<evCancCTe><descEvento>Cancelamento</descEvento></evCancCTe>';
  const a = gerarEvento(CHAVE, '2', '110111', 1, det, DH);
  assert.equal(gerarEvento(CHAVE, '2', '110111', 1, det, DH, undefined), a);
  assert.ok(a.includes(`<CNPJ>${CHAVE.slice(6, 20)}</CNPJ>`));
  const cpf = gerarEvento(CHAVE, '2', '110111', 1, det, DH, '11144477735');
  assert.ok(cpf.includes('<CPF>11144477735</CPF>') && !cpf.includes('<CNPJ>'));
  assert.ok(gerarEvento(CHAVE, '2', '110111', 1, det, DH, AUTOR).includes(`<CNPJ>${AUTOR}</CNPJ>`));
  assert.throws(() => gerarEvento(CHAVE, '2', '110111', 1, det, DH, '123'), ErroDFe);
  assert.throws(() => gerarEvento(CHAVE, '2', '110111', 1, det, DH, 'ABC45678901'), ErroDFe);
});

test('desacordo leva o CNPJ do tomador, não o do emitente', async () => {
  const xml = gerarEventoDesacordo({ ...base, xObs: 'Servico prestado em desacordo' });
  assert.ok(xml.includes('<CNPJ>11444777000161</CNPJ>'));
  assert.notEqual(CHAVE.slice(6, 20), AUTOR);
  assert.ok(xml.includes(`Id="ID610110${CHAVE}001"`));
  assert.ok(xml.includes('<indDesacordoOper>1</indDesacordoOper><xObs>'));
  await noXSD(xml, 'evPrestDesacordo', 'evPrestDesacordo_v4.00.xsd');
  assert.throws(() => gerarEventoDesacordo({ ...base, xObs: '12345678901234' }), ErroDFe);
});

test('cancelamento do desacordo', async () => {
  const xml = gerarEventoCancelamentoDesacordo({ ...base, nProtEvPrestDes: PROT });
  assert.ok(xml.includes(`Id="ID610111${CHAVE}001"`));
  assert.ok(xml.includes(`<nProtEvPrestDes>${PROT}</nProtEvPrestDes>`));
  await noXSD(xml, 'evCancPrestDesacordo', 'evCancPrestDesacordo_v4.00.xsd');
  assert.throws(() => gerarEventoCancelamentoDesacordo({ ...base, nProtEvPrestDes: '123' }), ErroDFe);
});

test('crédito: ordem, omissão e declaração', async () => {
  const xsd = readFileSync(new URL('../../schemas/cte/evApropriaCredPres_v4.00.xsd', import.meta.url), 'utf8');
  const decl = xsd.match(/value="(Declaro, para fins de apropriacao[^"]*)"/)![1];
  const p = { ...base, vBCCredPres: 1000, cCredPres: '01', gIBSCredPres: { pCredPres: 0.1, vCredPres: 1 }, gCBSCredPres: { pCredPres: 0.9, vCredPres: 0 } };
  const xml = gerarEventoApropriacaoCredito({ ...p, declaracaoPagamento: true });
  assert.ok(xml.includes(`Id="ID211110${CHAVE}001"`));
  assert.ok(xml.includes('<vBCCredPres>1000.00</vBCCredPres><cCredPres>01</cCredPres><gIBSCredPres><pCredPres>0.1000</pCredPres><vCredPres>1.00</vCredPres></gIBSCredPres><xDecPag>'));
  assert.ok(!xml.includes('gCBSCredPres'));
  assert.ok(xml.includes(`<xDecPag>${decl}</xDecPag>`));
  await noXSD(xml, 'evApropriaCredPres', 'evApropriaCredPres_v4.00.xsd');
  const sem = gerarEventoApropriacaoCredito(p);
  assert.ok(!sem.includes('xDecPag'));
  await noXSD(sem, 'evApropriaCredPres', 'evApropriaCredPres_v4.00.xsd');
  assert.throws(() => gerarEventoApropriacaoCredito({ ...p, cCredPres: '1' }), ErroDFe);
});

test('estorno', async () => {
  const p = { ...base, nProt: PROT, nProtApropCredPres: PROT, vCredPresIBS: 1, vCredPresCBS: 0 };
  const xml = gerarEventoEstornoApropriacao(p);
  assert.ok(xml.includes(`Id="ID211111${CHAVE}001"`));
  assert.ok(xml.includes(`<idEvento>211110${CHAVE}001</idEvento>`));
  assert.ok(xml.includes('<vCredPresIBS>1.00</vCredPresIBS><vCredPresCBS>0.00</vCredPresCBS>'));
  assert.ok(gerarEventoEstornoApropriacao({ ...p, nSeqApropriacao: 2 }).includes(`<idEvento>211110${CHAVE}002</idEvento>`));
  await noXSD(xml, 'evEstornoApropCredPres', 'evEstornoApropCredPres_v4.00.xsd');
  assert.throws(() => gerarEventoEstornoApropriacao({ ...p, idEvento: `211110${CHAVE}001`.slice(1) }), ErroDFe);
});

test('roteamento', async () => {
  const ret = `<retEventoCTe xmlns="${NS}" versao="4.00"><infEvento><tpAmb>2</tpAmb><verAplic>W</verAplic><cOrgao>35</cOrgao>` +
    `<cStat>135</cStat><xMotivo>Evento registrado e vinculado a CT-e</xMotivo><chCTe>${CHAVE}</chCTe><tpEvento>610110</tpEvento>` +
    `<xEvento>Evento</xEvento><nSeqEvento>1</nSeqEvento><dhRegEvento>2026-12-10T10:30:01-03:00</dhRegEvento><nProt>${PROT}</nProt></infEvento></retEventoCTe>`;
  const uf = ufDoCodigo(Number(CHAVE.slice(0, 2)));
  const pedidos = simularSefaz(ret);
  const r1 = await prestacaoEmDesacordo({ ...base, xObs: 'Servico prestado em desacordo' }, CERT);
  const r2 = await apropriarCreditoPresumido({ ...base, vBCCredPres: 1000, cCredPres: '01' }, CERT);
  const r3 = await estornarApropriacaoCreditoPresumido({ ...base, nProt: PROT, nProtApropCredPres: PROT, vCredPresIBS: 1, vCredPresCBS: 0 }, CERT);
  const r4 = await cancelarPrestacaoEmDesacordo({ ...base, nProtEvPrestDes: PROT }, CERT);
  const urlUF = urlServico('CTe', uf, '2', 'RecepcaoEvento');
  const urlSVRS = urlServico('CTe', 'SVRS', '2', 'RecepcaoEvento');
  assert.equal(pedidos[0]!.url, urlUF);
  assert.equal(pedidos[1]!.url, urlSVRS);
  assert.equal(pedidos[2]!.url, urlSVRS);
  assert.equal(pedidos[3]!.url, urlUF);
  if (uf !== 'RS') assert.notEqual(urlUF, urlSVRS);
  for (const p of pedidos) assert.ok(p.soapAction.endsWith('CTeRecepcaoEventoV4/cteRecepcaoEvento"'));
  for (const r of [r1, r2, r3, r4]) {
    assert.equal(r.sucesso, true);
    assert.deepEqual(await validar(r.xmlProc!, 'cte/procEventoCTe_v4.00.xsd'), []);
  }
});

// Só com CTE_EVENTOS_TOMADOR=1: emite um CT-e e cria eventos de verdade na homologação. Uma execução, nunca em loop.
const REAL = { skip: process.env.CTE_EVENTOS_TOMADOR !== '1' };

test('real: emite CT-e com o titular como tomador, desacordo, cancelamento, crédito e estorno', REAL, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const cte = cteRealTomador(cert, 35);
  assert.equal(cte.ide.tpAmb, '2');
  assert.equal(cte.ide.serie, 888);
  const aut = await autorizar(cte, { cert, validarXSD: true });
  console.log(`autorizar: ${aut.cStat} ${aut.xMotivo} ${aut.nProt ?? ''}`);
  assert.ok(aut.cStat > 0);
  const saida = new URL('../../saida/', import.meta.url);
  mkdirSync(saida, { recursive: true });
  if (!aut.autorizado) { console.log(aut.xmlRetorno); return; }
  const chave = aut.chave;
  const nProt = aut.nProt!;
  writeFileSync(new URL(`${chave}-cteProc.xml`, saida), aut.xmlProc!);
  appendFileSync(new URL('reservadas.txt', saida), `${chave}\n`);
  const passo = (nome: string, r: { cStat: number; xMotivo: string; nProt?: string; xmlProc?: string; xmlRetorno: string }) => {
    console.log(`${nome}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
    if (!r.xmlProc) console.log(r.xmlRetorno);
    else writeFileSync(new URL(`${chave}-procEventoCTe-${nome}.xml`, saida), r.xmlProc);
    assert.ok(r.cStat > 0);
    return r;
  };
  const autor = titular(cert).cnpj;
  // A SEFAZ recusa (637) evento com dhEvento antes do dhRecbto do CT-e: espera 2 s depois do protocolo (relógios diferentes).
  const recbto = new Date(aut.xmlProc!.match(/<protCTe[\s\S]*?<dhRecbto>([^<]+)<\/dhRecbto>/)![1]!).getTime();
  const alvo = Math.max(Date.now(), recbto + 2000);
  await new Promise((r) => setTimeout(r, alvo - Date.now()));
  const p = { chave, tpAmb: '2' as const, autor, dhEvento: new Date(alvo) };
  const d = passo('desacordo', await prestacaoEmDesacordo({ ...p, xObs: 'Teste de desacordo em homologacao' }, cert));
  if (d.nProt) passo('cancelamento-desacordo', await cancelarPrestacaoEmDesacordo({ ...p, nProtEvPrestDes: d.nProt }, cert));
  const c = passo('credito', await apropriarCreditoPresumido({
    ...p, vBCCredPres: 100, cCredPres: '01', gCBSCredPres: { pCredPres: 0.9, vCredPres: 0.9 }, declaracaoPagamento: true,
  }, cert));
  if ([134, 135, 136].includes(c.cStat) && c.nProt) {
    passo('estorno', await estornarApropriacaoCreditoPresumido({ ...p, nProt, nProtApropCredPres: c.nProt, vCredPresIBS: 0, vCredPresCBS: 0.9 }, cert));
  }
});
