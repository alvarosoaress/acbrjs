import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { ufDoCodigo } from '../../src/comum/util.ts';
import { chaveDoXML } from '../../src/cte/qrcode.ts';
import {
  cancelarComprovanteEntrega, cancelarInsucessoEntrega, comprovanteEntrega, gerarEventoCancelamentoComprovante,
  gerarEventoCancelamentoInsucesso, gerarEventoComprovanteEntrega, gerarEventoInsucessoEntrega, hashEntrega,
  insucessoEntrega,
} from '../../src/cte/entrega.ts';
import { pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { REF, validar } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const CHAVE = chaveDoXML(REF);
const NFE = '35240111222333000181550010000000011000000015';
const PROT = '135240000000001';
const NS = 'http://www.portalfiscal.inf.br/cte';

afterEach(() => restaurarSefaz());

const comprovante = () => ({
  chave: CHAVE, tpAmb: '2' as const, nProt: PROT, dhEntrega: new Date('2026-12-10T13:30:00Z'), nDoc: '12345678',
  xNome: 'Maria da Silva', latitude: -19.9191, longitude: -43.9386, hashEntrega: hashEntrega(CHAVE, Buffer.from('imagem')),
  dhHashEntrega: new Date('2026-12-10T13:31:00Z'), infEntrega: [NFE],
});
const insucesso = () => ({
  chave: CHAVE, tpAmb: '2' as const, nProt: PROT, dhTentativaEntrega: new Date('2026-12-10T13:30:00Z'),
  tpMotivo: '4' as const, xJustMotivo: 'Endereco fechado hoje',
});

async function noXSD(xml: string, tag: string, xsd: string) {
  assert.deepEqual(await validar(assinar(xml, 'infEvento', CERT), 'cte/eventoCTe_v4.00.xsd'), []);
  const ev = xml.match(new RegExp(`<${tag}>.*</${tag}>`))![0].replace(`<${tag}>`, `<${tag} xmlns="${NS}">`);
  assert.deepEqual(await validar(ev, `cte/${xsd}`), []);
}

test('evCECTe na ordem do XSD, assinado, passa no XSD', async () => {
  const xml = gerarEventoComprovanteEntrega(comprovante());
  const em = (...p: string[]) => p.reduce((i, s) => { const j = xml.indexOf(s, i); assert.ok(j >= i, s); return j; }, 0);
  em('<descEvento>Comprovante de Entrega do CT-e</descEvento><nProt>135240000000001</nProt><dhEntrega>',
    '<latitude>-19.919100</latitude><longitude>-43.938600</longitude><hashEntrega>',
    `<infEntrega><chNFe>${NFE}</chNFe></infEntrega>`);
  assert.ok(xml.includes(`Id="ID110180${CHAVE}001"`));
  assert.ok(xml.includes(`<CNPJ>${CHAVE.slice(6, 20)}</CNPJ>`));
  await noXSD(xml, 'evCECTe', 'evCECTe_v4.00.xsd');
});

test('latitude zero não some', () => {
  assert.ok(gerarEventoComprovanteEntrega({ ...comprovante(), latitude: 0 }).includes('<latitude>0.000000</latitude>'));
  assert.throws(() => gerarEventoComprovanteEntrega({ ...comprovante(), latitude: 91 }), ErroDFe);
  assert.throws(() => gerarEventoComprovanteEntrega({ ...comprovante(), longitude: -181 }), ErroDFe);
});

test('hashEntrega', async () => {
  const h = hashEntrega(CHAVE, Buffer.from('imagem'));
  assert.equal(h, createHash('sha1').update(CHAVE + Buffer.from('imagem').toString('base64')).digest('base64'));
  assert.equal(h.length, 28);
  const xml = `<evCECTe xmlns="${NS}"><descEvento>Comprovante de Entrega do CT-e</descEvento><nProt>${PROT}</nProt>` +
    `<dhEntrega>2026-12-10T10:30:00-03:00</dhEntrega><nDoc>12</nDoc><xNome>Ma</xNome><hashEntrega>${h}</hashEntrega>` +
    '<dhHashEntrega>2026-12-10T10:30:00-03:00</dhHashEntrega></evCECTe>';
  assert.deepEqual(await validar(xml, 'cte/evCECTe_v4.00.xsd'), []);
});

test('evCancCECTe, evIECTe e evCancIECTe passam no XSD respectivo', async () => {
  const cancCE = gerarEventoCancelamentoComprovante({ chave: CHAVE, tpAmb: '2', nProt: PROT, nProtCE: '135240000000002' });
  assert.ok(cancCE.includes(`Id="ID110181${CHAVE}001"`) && cancCE.includes('<nProtCE>135240000000002</nProtCE>'));
  await noXSD(cancCE, 'evCancCECTe', 'evCancCECTe_v4.00.xsd');

  const ie = gerarEventoInsucessoEntrega({ ...insucesso(), nTentativa: 2 });
  assert.ok(ie.includes(`Id="ID110190${CHAVE}001"`));
  assert.ok(ie.includes('<nTentativa>002</nTentativa><tpMotivo>4</tpMotivo><xJustMotivo>Endereco fechado hoje</xJustMotivo>'));
  await noXSD(ie, 'evIECTe', 'evIECTe_v4.00.xsd');
  const completo = gerarEventoInsucessoEntrega({
    ...insucesso(), latitude: -19.9, longitude: -43.9, hashTentativaEntrega: hashEntrega(CHAVE, Buffer.from('x')),
    dhHashTentativaEntrega: new Date('2026-12-10T13:31:00Z'), infEntrega: [NFE],
  });
  await noXSD(completo, 'evIECTe', 'evIECTe_v4.00.xsd');

  assert.ok(!gerarEventoInsucessoEntrega({ ...insucesso(), tpMotivo: '1' }).includes('xJustMotivo'));

  const cancIE = gerarEventoCancelamentoInsucesso({ chave: CHAVE, tpAmb: '2', nProt: PROT, nProtIE: '135240000000003' });
  assert.ok(cancIE.includes(`Id="ID110191${CHAVE}001"`) && cancIE.includes('<nProtIE>135240000000003</nProtIE>'));
  await noXSD(cancIE, 'evCancIECTe', 'evCancIECTe_v4.00.xsd');
});

test('recusas não chegam à SEFAZ', async () => {
  const pedidos = simularSefaz('');
  const hash = hashEntrega(CHAVE, Buffer.from('x'));
  const invalidos: (() => Promise<unknown>)[] = [
    () => comprovanteEntrega({ ...comprovante(), nProt: '12345678901234' }, CERT),
    () => comprovanteEntrega({ ...comprovante(), xNome: 'M' }, CERT),
    () => comprovanteEntrega({ ...comprovante(), infEntrega: [NFE.slice(1)] }, CERT),
    () => comprovanteEntrega({ ...comprovante(), hashEntrega: 'curto' }, CERT),
    () => insucessoEntrega({ ...insucesso(), xJustMotivo: '12345678901234' }, CERT),
    () => insucessoEntrega({ ...insucesso(), hashTentativaEntrega: hash }, CERT),
    () => insucessoEntrega({ ...insucesso(), nTentativa: 1000 }, CERT),
    () => cancelarComprovanteEntrega({ chave: CHAVE, tpAmb: '2', nProt: PROT, nProtCE: '1' }, CERT),
    () => cancelarInsucessoEntrega({ chave: CHAVE, tpAmb: '2', nProt: PROT, nProtIE: 'abc' }, CERT),
  ];
  for (const f of invalidos) await assert.rejects(f, (e: ErroDFe) => e instanceof ErroDFe && e.tipo === 'validacao');
  assert.equal(pedidos.length, 0);
});

const ret = (tpEvento: string) =>
  `<retEventoCTe xmlns="${NS}" versao="4.00"><infEvento><tpAmb>2</tpAmb><verAplic>W</verAplic><cOrgao>35</cOrgao>` +
  `<cStat>135</cStat><xMotivo>Evento registrado e vinculado a CT-e</xMotivo><chCTe>${CHAVE}</chCTe><tpEvento>${tpEvento}</tpEvento>` +
  '<xEvento>Evento de entrega</xEvento><nSeqEvento>1</nSeqEvento><dhRegEvento>2026-12-10T10:30:01-03:00</dhRegEvento><nProt>135240000000009</nProt></infEvento></retEventoCTe>';

test('os quatro eventos vão ao RecepcaoEvento da UF da chave', async () => {
  const casos: [string, () => Promise<{ sucesso: boolean; xmlProc?: string }>][] = [
    ['110180', () => comprovanteEntrega(comprovante(), CERT)],
    ['110181', () => cancelarComprovanteEntrega({ chave: CHAVE, tpAmb: '2', nProt: PROT, nProtCE: '135240000000002' }, CERT)],
    ['110190', () => insucessoEntrega(insucesso(), CERT)],
    ['110191', () => cancelarInsucessoEntrega({ chave: CHAVE, tpAmb: '2', nProt: PROT, nProtIE: '135240000000003' }, CERT)],
  ];
  for (const [tp, enviar] of casos) {
    const pedidos = simularSefaz(ret(tp));
    const r = await enviar();
    assert.equal(pedidos[0]!.url, urlServico('CTe', ufDoCodigo(Number(CHAVE.slice(0, 2))), '2', 'RecepcaoEvento'));
    assert.ok(pedidos[0]!.soapAction.endsWith('CTeRecepcaoEventoV4/cteRecepcaoEvento"'));
    assert.ok(pedidos[0]!.corpo.includes(`<tpEvento>${tp}</tpEvento>`));
    assert.equal(r.sucesso, true);
    assert.deepEqual(await validar(r.xmlProc!, 'cte/procEventoCTe_v4.00.xsd'), []);
    restaurarSefaz();
  }
});

// Só com CTE_EVENTOS_ENTREGA=1: cria eventos de verdade na homologação. Uma execução, nunca em loop.
const REAL = { skip: process.env.CTE_EVENTOS_ENTREGA !== '1' };

test('real: comprovante, cancelamento, insucesso e cancelamento', REAL, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const chave = process.env.CTE_CHAVE!;
  const nProt = process.env.CTE_NPROT!;
  assert.equal(chave.slice(20, 22) === '57', true);
  assert.equal(Number(chave.slice(22, 25)), 888);
  const saida = new URL('../../saida/', import.meta.url);
  mkdirSync(saida, { recursive: true });
  const passo = (nome: string, r: { cStat: number; xMotivo: string; nProt?: string; xmlProc?: string; xmlRetorno: string }) => {
    console.log(`${nome}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
    if (!r.xmlProc) console.log(r.xmlRetorno);
    else writeFileSync(new URL(`${chave}-procEventoCTe-${nome}.xml`, saida), r.xmlProc);
    assert.ok(r.cStat > 0);
    return r;
  };
  const agora = new Date();
  const ce = passo('comprovante', await comprovanteEntrega({
    chave, tpAmb: '2', nProt, dhEntrega: agora, nDoc: '12345678', xNome: 'Teste de Entrega',
    hashEntrega: hashEntrega(chave, Buffer.from('imagem de teste')), dhHashEntrega: agora, dhEvento: agora,
  }, cert));
  if (ce.nProt) passo('cancelamento-comprovante', await cancelarComprovanteEntrega({ chave, tpAmb: '2', nProt, nProtCE: ce.nProt }, cert));
  const ie = passo('insucesso', await insucessoEntrega({
    chave, tpAmb: '2', nProt, dhTentativaEntrega: agora, tpMotivo: '4', xJustMotivo: 'Teste de insucesso em homologacao',
  }, cert));
  if (ie.nProt) passo('cancelamento-insucesso', await cancelarInsucessoEntrega({ chave, tpAmb: '2', nProt, nProtIE: ie.nProt }, cert));
});
