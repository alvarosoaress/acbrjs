import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { ufDoCodigo } from '../../src/comum/util.ts';
import { chaveDoXML } from '../../src/cte/qrcode.ts';
import {
  cancelarVinculacaoPagamento, gerarEventoCancelamentoVinculacao, gerarEventoGTV, gerarEventoRegistroMultimodal,
  gerarEventoVinculacaoPagamento, informacoesGTV, registroMultimodal, vincularPagamento, type InfGTV,
} from '../../src/cte/eventosEmitente.ts';
import { pfxDeTeste } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { REF, validar } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'));
const CHAVE = chaveDoXML(REF);
const PROT = '135240000000001';
const NS = 'http://www.portalfiscal.inf.br/cte';
const base = { chave: CHAVE, tpAmb: '2' as const };

afterEach(() => restaurarSefaz());

async function noXSD(xml: string, tag: string, xsd: string) {
  assert.deepEqual(await validar(assinar(xml, 'infEvento', CERT), 'cte/eventoCTe_v4.00.xsd'), []);
  const ev = xml.match(new RegExp(`<${tag}[ >].*</${tag}>`))![0].replace(`<${tag}`, `<${tag} xmlns="${NS}"`);
  assert.deepEqual(await validar(ev, `cte/${xsd}`), []);
}

test('evRegMultimodal, assinado, passa no XSD', async () => {
  const nDoc = '1'.repeat(44);
  const xml = gerarEventoRegistroMultimodal({ ...base, xRegistro: 'Registro de teste 123', nDoc });
  assert.ok(xml.includes(`Id="ID110160${CHAVE}001"`));
  assert.ok(xml.includes('<evRegMultimodal><descEvento>Registro Multimodal</descEvento><xRegistro>Registro de teste 123</xRegistro><nDoc>'));
  await noXSD(xml, 'evRegMultimodal', 'evRegMultimodal_v4.00.xsd');
  const sem = gerarEventoRegistroMultimodal({ ...base, xRegistro: 'Registro de teste 123' });
  assert.ok(!sem.includes('<nDoc>'));
  await noXSD(sem, 'evRegMultimodal', 'evRegMultimodal_v4.00.xsd');
  assert.throws(() => gerarEventoRegistroMultimodal({ ...base, xRegistro: '12345678901234' }), ErroDFe);
  assert.throws(() => gerarEventoRegistroMultimodal({ ...base, xRegistro: 'Registro de teste 123', nDoc: '1'.repeat(45) }), ErroDFe);
  assert.throws(() => gerarEventoRegistroMultimodal({ ...base, xRegistro: 'Registro de teste 123', nDoc: 'abc' }), ErroDFe);
});

const gtv1 = (): InfGTV => ({
  nDoc: '123', id: 'AIDF1', serie: '1', dEmi: '2026-12-01', nDV: '7', qCarga: 12.5,
  infEspecie: [{ tpEspecie: '1', vEspecie: 100 }, { tpEspecie: '4' }],
  rem: { CNPJ: '11222333000181', IE: 'ISENTO', UF: 'MG', xNome: 'Remetente Teste' },
  dest: { CPF: '11144477735', UF: 'SP', xNome: 'Destinatario Teste' },
  placa: 'ABC1D23', UF: 'MG', RNTRC: '12345678',
});
const gtv2 = (): InfGTV => ({
  nDoc: '124', id: 'AIDF1', dEmi: '2026-12-02', nDV: '1', qCarga: 1,
  infEspecie: [{ tpEspecie: '2' }],
  rem: { CNPJ: '11444777000161', UF: 'MG', xNome: 'Remetente Dois' },
  dest: { CNPJ: '11222333000181', IE: '123456789', UF: 'MG', xNome: 'Destinatario Dois' },
});

test('evGTV com dois infGTV passa no XSD', async () => {
  const xml = gerarEventoGTV({ ...base, infGTV: [gtv1(), gtv2()] });
  assert.ok(xml.includes(`Id="ID110170${CHAVE}001"`));
  assert.ok(xml.includes('<descEvento>Informacoes da GTV</descEvento>'));
  assert.ok(xml.includes('<qCarga>12.5000</qCarga>'));
  assert.ok(xml.includes('<vEspecie>100.00</vEspecie>'));
  assert.ok(xml.includes('<infEspecie><tpEspecie>4</tpEspecie></infEspecie>'));
  const ordem = ['<nDoc>', '<id>', '<dEmi>', '<nDV>', '<qCarga>', '<infEspecie>', '<rem>', '<dest>', '<placa>', '<RNTRC>'];
  let i = 0;
  for (const t of ordem) { const j = xml.indexOf(t, i); assert.ok(j >= i, t); i = j; }
  await noXSD(xml, 'evGTV', 'evGTV_v4.00.xsd');
});

test('GTV recusa', () => {
  const g = (o: Partial<InfGTV>) => () => gerarEventoGTV({ ...base, infGTV: [{ ...gtv1(), ...o }] });
  assert.throws(() => gerarEventoGTV({ ...base, infGTV: [] }), ErroDFe);
  assert.throws(g({ infEspecie: [] }), ErroDFe);
  assert.throws(g({ RNTRC: '1234567' }), ErroDFe);
  assert.throws(g({ nDV: '12' }), ErroDFe);
  assert.throws(g({ serie: '1234' }), ErroDFe);
  assert.throws(g({ rem: { ...gtv1().rem, xNome: 'A' } }), ErroDFe);
});

test('vinculação e cancelamento passam no XSD', async () => {
  const pgto = { nPag: 1, idTransacao: 'TX0001', tpMeioPgto: '01', CNPJReceb: '11444777000161', CNPJBasePSP: '11222333' };
  const v = gerarEventoVinculacaoPagamento({ ...base, nProt: PROT, pgto });
  assert.ok(v.includes(`Id="ID110300${CHAVE}001"`));
  assert.ok(v.includes('<pgto nPag="1" idTransacao="TX0001"><tpMeioPgto>01</tpMeioPgto>'));
  await noXSD(v, 'evVincPgto', 'evVincPgto_v4.00.xsd');
  const c = gerarEventoCancelamentoVinculacao({ ...base, nProt: PROT, nProtVincPgto: '135240000000002' });
  assert.ok(c.includes(`Id="ID110301${CHAVE}001"`) && c.includes('<nProtVincPgto>135240000000002</nProtVincPgto>'));
  await noXSD(c, 'evCancVincPgto', 'evCancVincPgto_v4.00.xsd');
  assert.throws(() => gerarEventoVinculacaoPagamento({ ...base, nProt: PROT, pgto: { ...pgto, nPag: 991 } }), ErroDFe);
  assert.throws(() => gerarEventoVinculacaoPagamento({ ...base, nProt: PROT, pgto: { ...pgto, tpMeioPgto: '1' } }), ErroDFe);
  assert.throws(() => gerarEventoVinculacaoPagamento({ ...base, nProt: PROT, pgto: { ...pgto, CNPJBasePSP: '123' } }), ErroDFe);
  assert.throws(() => gerarEventoCancelamentoVinculacao({ ...base, nProt: PROT, nProtVincPgto: '1' }), ErroDFe);
});

const ret = (tpEvento: string) =>
  `<retEventoCTe xmlns="${NS}" versao="4.00"><infEvento><tpAmb>2</tpAmb><verAplic>W</verAplic><cOrgao>35</cOrgao>` +
  `<cStat>135</cStat><xMotivo>Evento registrado e vinculado a CT-e</xMotivo><chCTe>${CHAVE}</chCTe><tpEvento>${tpEvento}</tpEvento>` +
  '<xEvento>Evento</xEvento><nSeqEvento>1</nSeqEvento><dhRegEvento>2026-12-10T10:30:01-03:00</dhRegEvento><nProt>135240000000009</nProt></infEvento></retEventoCTe>';

const pgtoOk = { nPag: 1, idTransacao: 'TX0001', tpMeioPgto: '01', CNPJReceb: '11444777000161', CNPJBasePSP: '11222333' };

test('os quatro vão ao RecepcaoEvento da UF da chave', async () => {
  const casos: [string, () => Promise<{ sucesso: boolean; xmlProc?: string }>][] = [
    ['110160', () => registroMultimodal({ ...base, xRegistro: 'Registro de teste 123' }, CERT)],
    ['110170', () => informacoesGTV({ ...base, infGTV: [gtv1()] }, CERT)],
    ['110300', () => vincularPagamento({ ...base, nProt: PROT, pgto: pgtoOk }, CERT)],
    ['110301', () => cancelarVinculacaoPagamento({ ...base, nProt: PROT, nProtVincPgto: '135240000000002' }, CERT)],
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

// Só com CTE_EVENTOS_EMITENTE=1: cria eventos de verdade na homologação. Uma execução, nunca em loop.
const REAL = { skip: process.env.CTE_EVENTOS_EMITENTE !== '1' };

test('real: vinculação, cancelamento, multimodal e GTV', REAL, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTE_PFX!), process.env.CTE_PFX_SENHA!);
  const chave = process.env.CTE_CHAVE!;
  const nProt = process.env.CTE_NPROT!;
  assert.equal(chave.slice(20, 22), '57');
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
  const p = { chave, tpAmb: '2' as const };
  const v = passo('vinculacao', await vincularPagamento({ ...p, nProt, pgto: pgtoOk }, cert));
  if (v.nProt) passo('cancelamento-vinculacao', await cancelarVinculacaoPagamento({ ...p, nProt, nProtVincPgto: v.nProt }, cert));
  // Esperado recusar: CT-e que não é multimodal e GTV fora do transporte de valores. Vira pendência.
  passo('multimodal', await registroMultimodal({ ...p, xRegistro: 'Registro de teste em homologacao' }, cert));
  passo('gtv', await informacoesGTV({ ...p, infGTV: [gtv1()] }, cert));
});
