import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import {
  alterarPagamento, confirmarServico, gerarEventoAlteracaoPagamento, gerarEventoConfirmacaoServico,
  gerarEventoPagamentoOperacao, pagamentoOperacao, type InfPagEvento,
} from '../../src/mdfe/eventos.ts';
import { gerarInfPag } from '../../src/mdfe/modais.ts';
import type { Rodo } from '../../src/mdfe/modelModais.ts';
import { chaveDoXML } from '../../src/mdfe/qrcode.ts';
import { validarEventoMDFe } from '../../src/mdfe/xsd.ts';
import { pfxDeTeste, validar } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { aguardarAutorizado, emitir, fechar, gravar, mdfeReal, referencia, REF } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
const CHAVE = chaveDoXML(REF);
const PROT = '135240000000001';
const DH = new Date('2026-12-18T13:00:00Z');
const base = { chave: CHAVE, tpAmb: '2' as const, dhEvento: DH };
const CHAVE_MG = '31' + CHAVE.slice(2);
const PAG: InfPagEvento[] = (referencia().infModal as { rodo: Rodo }).rodo.infANTT!.infPag!.map((p) => {
  const { indAltoDesemp: _, ...resto } = p;
  return resto;
});
const VIAGENS = { qtdViagens: 1, nroViagem: 2 };

afterEach(() => restaurarSefaz());

const assinado = (xml: string) => assinar(xml, 'infEvento', CERT);

test('pagamento da operação: ordem, Id e XSD', async () => {
  const xml = gerarEventoPagamentoOperacao({ ...base, nProt: PROT, infViagens: VIAGENS, infPag: PAG });
  assert.ok(xml.includes(`Id="ID110116${CHAVE}01"`));
  assert.ok(xml.includes(`<evPagtoOperMDFe><descEvento>Pagamento Operacao MDF-e</descEvento><nProt>${PROT}</nProt><infViagens><qtdViagens>00001</qtdViagens><nroViagem>00002</nroViagem></infViagens><infPag>`));
  const fatia = xml.slice(xml.indexOf('</infViagens>') + 13, xml.indexOf('</evPagtoOperMDFe>'));
  assert.equal(fatia, gerarInfPag(PAG));
  assert.deepEqual(await validarEventoMDFe(assinado(xml)), []);
  for (const n of [100000, 0, 1.5]) {
    assert.throws(() => gerarEventoPagamentoOperacao({ ...base, nProt: PROT, infViagens: { ...VIAGENS, qtdViagens: n }, infPag: PAG }), ErroDFe);
  }
  assert.throws(() => gerarEventoPagamentoOperacao({ ...base, nProt: PROT, infViagens: { ...VIAGENS, nroViagem: 100000 }, infPag: PAG }), ErroDFe);
});

test('confirmação do serviço', async () => {
  const xml = gerarEventoConfirmacaoServico({ ...base, nProt: PROT });
  assert.ok(xml.includes(`Id="ID110117${CHAVE}01"`));
  assert.ok(xml.includes(`<evConfirmaServMDFe><descEvento>Confirmacao Servico Transporte</descEvento><nProt>${PROT}</nProt></evConfirmaServMDFe>`));
  assert.deepEqual(await validarEventoMDFe(assinado(xml)), []);
  assert.throws(() => gerarEventoConfirmacaoServico({ ...base, nProt: '12345678901234' }), /15 dígitos/);
});

test('alteração do pagamento com dois infPag', async () => {
  const p = { ...base, nProt: PROT, infPag: [PAG[0]!, { ...PAG[0]!, xNome: 'OUTRO CONTRATANTE' }] };
  const xml = gerarEventoAlteracaoPagamento(p);
  assert.ok(xml.includes(`Id="ID110118${CHAVE}01"`));
  assert.ok(xml.includes(`<evAlteracaoPagtoServMDFe><descEvento>Alteracao Pagamento Servico MDFe</descEvento><nProt>${PROT}</nProt><infPag>`));
  assert.equal(xml.match(/<infPag>/g)!.length, 2);
  assert.deepEqual(await validarEventoMDFe(assinado(xml)), []);
  assert.throws(() => gerarEventoAlteracaoPagamento({ ...p, infPag: [] }), /infPag/);
  assert.throws(() => gerarEventoAlteracaoPagamento({ ...p, infPag: [{ ...PAG[0]!, Comp: [] }] }), ErroDFe);
});

test('infPag do evento não leva indAltoDesemp', () => {
  const ruim = [{ ...PAG[0]!, indAltoDesemp: '1' }] as unknown as InfPagEvento[];
  assert.throws(() => gerarEventoPagamentoOperacao({ ...base, nProt: PROT, infViagens: VIAGENS, infPag: ruim }), /indAltoDesemp/);
  assert.throws(() => gerarEventoAlteracaoPagamento({ ...base, nProt: PROT, infPag: ruim }), /indAltoDesemp/);
  assert.ok(!gerarEventoPagamentoOperacao({ ...base, nProt: PROT, infViagens: VIAGENS, infPag: PAG }).includes('indAltoDesemp'));
});

test('texto do usuário com $& e $$ sai literal', () => {
  const x: InfPagEvento = { ...PAG[0]!, xNome: 'A$&B $$' };
  for (const xml of [
    gerarEventoPagamentoOperacao({ ...base, nProt: PROT, infViagens: VIAGENS, infPag: [x] }),
    gerarEventoAlteracaoPagamento({ ...base, nProt: PROT, infPag: [x] }),
  ]) assert.ok(xml.includes('<xNome>A$&amp;B $$</xNome>'));
});

test('infPag a prazo e banco', () => {
  const p: InfPagEvento = {
    ...PAG[0]!, indPag: '1',
    infPrazo: [{ nParcela: 1, dVenc: '2027-01-10', vParcela: 50 }, { nParcela: 2, dVenc: '2027-02-10', vParcela: 50 }],
    infBanc: { codBanco: '001', codAgencia: '00001' },
  };
  const xml = gerarEventoAlteracaoPagamento({ ...base, nProt: PROT, infPag: [p] });
  assert.ok(xml.includes('<nParcela>001</nParcela>') && xml.includes('<nParcela>002</nParcela>'));
  assert.ok(xml.includes('<codBanco>001</codBanco><codAgencia>00001</codAgencia>'));
});

const retorno = (tpEvento: string, cStat: number) =>
  '<retEventoMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><infEvento Id="ID135240000000002">' +
  `<tpAmb>2</tpAmb><verAplic>RS20230101</verAplic><cOrgao>35</cOrgao><cStat>${cStat}</cStat><xMotivo>Evento registrado e vinculado a MDF-e</xMotivo>` +
  `<chMDFe>${CHAVE}</chMDFe><tpEvento>${tpEvento}</tpEvento><xEvento>Evento</xEvento><nSeqEvento>1</nSeqEvento>` +
  '<dhRegEvento>2026-12-18T10:00:00-03:00</dhRegEvento><nProt>135240000000002</nProt></infEvento></retEventoMDFe>';

test('os três vão ao RecepcaoEvento da UF da chave', async () => {
  const b = { ...base, chave: CHAVE_MG };
  const envios = [
    ['110116', () => pagamentoOperacao({ ...b, nProt: PROT, infViagens: VIAGENS, infPag: PAG }, CERT)],
    ['110117', () => confirmarServico({ ...b, nProt: PROT }, CERT)],
    ['110118', () => alterarPagamento({ ...b, nProt: PROT, infPag: PAG }, CERT)],
  ] as const;
  for (const [tp, enviar] of envios) {
    const pedidos = simularSefaz(retorno(tp, 135));
    const r = await enviar();
    assert.equal(pedidos[0]!.url, urlServico('MDFe', 'MG', '2', 'RecepcaoEvento', '3.00'));
    assert.match(pedidos[0]!.soapAction, /MDFeRecepcaoEvento\/mdfeRecepcaoEvento"$/);
    assert.equal(r.sucesso, true);
    assert.deepEqual(await validar(r.xmlProc!, 'mdfe/procEventoMDFe_v3.00.xsd'), []);
    restaurarSefaz();
    simularSefaz(retorno(tp, 573));
    assert.equal((await enviar()).sucesso, false);
    restaurarSefaz();
  }
});

// ---- Real: homologação, série 888, tpAmb '2'. Termina encerrando o MDF-e em `finally`. ----

test('real: eventos de pagamento', { skip: process.env.MDFE_EVENTOS !== '1' || !process.env.MDFE_PFX }, async () => {
  const cert = lerCertificado(readFileSync(process.env.MDFE_PFX!), process.env.MDFE_PFX_SENHA!);
  const m = mdfeReal(cert, 21);
  assert.equal(m.ide.tpAmb, '2');
  assert.equal(m.ide.serie, 888);
  // O MDF-e leva o infPag do mdfeReal (a SEFAZ o exige na carga lotação, 302). Não se sabe se ela registra ou recusa cada evento:
  // o teste só imprime o resultado e exige cStat > 0.
  const { chave, nProt } = await emitir(cert, m);
  try {
    assert.equal(await aguardarAutorizado(chave, cert), 100);
    const CNPJ = chave.slice(6, 20);
    const infPag: InfPagEvento[] = [{ CNPJ, Comp: [{ tpComp: '01', vComp: 100 }], vContrato: 100, indPag: '0', infBanc: { PIX: 'pix@exemplo.com' } }];
    const passos = [
      ['confirmarServico', () => confirmarServico({ chave, tpAmb: '2', nProt }, cert)],
      ['pagamentoOperacao', () => pagamentoOperacao({ chave, tpAmb: '2', nProt, infViagens: { qtdViagens: 1, nroViagem: 1 }, infPag }, cert)],
      ['alterarPagamento', () => alterarPagamento({ chave, tpAmb: '2', nProt, infPag }, cert)],
    ] as const;
    for (const [nome, enviar] of passos) {
      const r = await enviar();
      console.log(nome, r.cStat, r.xMotivo);
      if (r.sucesso) gravar(`${chave}-procEventoMDFe-${nome}.xml`, r.xmlProc!);
      assert.ok(r.cStat > 0, `${nome}: sem cStat`);
    }
  } finally {
    await fechar(cert, m, chave, nProt);
  }
});
