import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado, type Certificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { urlServico } from '../../src/comum/servicos.ts';
import { autorizar, gerarAssinado } from '../../src/mdfe/autorizar.ts';
import { consultar } from '../../src/mdfe/consultar.ts';
import { gerarEvento, lerRetornoEvento } from '../../src/mdfe/evento.ts';
import {
  cancelar, encerrar, gerarEventoCancelamento, gerarEventoEncerramento, gerarEventoInclusaoCondutor,
  gerarEventoInclusaoDFe, incluirCondutor, incluirDFe,
} from '../../src/mdfe/eventos.ts';
import { chaveDoXML } from '../../src/mdfe/qrcode.ts';
import { validarEventoMDFe } from '../../src/mdfe/xsd.ts';
import { pfxDeTeste, validar } from '../apoio.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { aguardarAutorizado, mdfeReal, REF } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
const CHAVE = chaveDoXML(REF);
const PROT = '135240000000001';
const DH = new Date('2026-12-18T13:00:00Z');
const base = { chave: CHAVE, tpAmb: '2' as const, dhEvento: DH };
const CHAVE_MG = '31' + CHAVE.slice(2);
const CHAVE_NFE = '35261211444777000161550010000000011876543211';

afterEach(() => restaurarSefaz());

const assinado = (xml: string) => assinar(xml, 'infEvento', CERT);

test('gerarEvento: Id com 2 dígitos e ordem', () => {
  const xml = gerarEvento(CHAVE, '2', '110111', 1, '<x/>', DH);
  const cnpj = CHAVE.slice(6, 20);
  assert.ok(xml.startsWith(`<eventoMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><infEvento Id="ID110111${CHAVE}01"><cOrgao>35</cOrgao><tpAmb>2</tpAmb><CNPJ>${cnpj}</CNPJ><chMDFe>${CHAVE}</chMDFe><dhEvento>`));
  assert.match(xml, /<\/dhEvento><tpEvento>110111<\/tpEvento><nSeqEvento>1<\/nSeqEvento><detEvento versaoEvento="3.00"><x\/><\/detEvento><\/infEvento><\/eventoMDFe>$/);
  assert.ok(gerarEvento(CHAVE, '2', '110111', 3, '<x/>', DH).includes(`${CHAVE}03"`));
  assert.throws(() => gerarEvento(CHAVE, '2', '110111', 100, '<x/>', DH), ErroDFe);
  assert.throws(() => gerarEvento(CHAVE, '2', '110111', 0, '<x/>', DH), ErroDFe);
  assert.throws(() => gerarEvento('1', '2', '110111', 1, '<x/>', DH), /Chave inválida/);
  const cpf = gerarEvento(CHAVE.slice(0, 22) + '915' + CHAVE.slice(25), '2', '110111', 1, '<x/>', DH);
  assert.match(cpf, new RegExp(`<CPF>${CHAVE.slice(9, 20)}</CPF>`));
  assert.ok(!cpf.includes('<CNPJ>'));
  assert.ok(gerarEvento(CHAVE_MG, '2', '110111', 1, '<x/>', DH).includes('<dhEvento>2026-12-18T10:00:00-03:00</dhEvento>'));
});

test('cancelar: passa no XSD', async () => {
  const xml = gerarEventoCancelamento({ ...base, nProt: PROT, xJust: 'Cancelamento de teste do MDF-e' });
  assert.ok(xml.includes(`<evCancMDFe><descEvento>Cancelamento</descEvento><nProt>${PROT}</nProt><xJust>`));
  assert.deepEqual(await validarEventoMDFe(assinado(xml)), []);
  assert.throws(() => gerarEventoCancelamento({ ...base, nProt: PROT, xJust: '12345678901234' }), /15 a 255/);
  assert.throws(() => gerarEventoCancelamento({ ...base, nProt: '12345678901234', xJust: 'Cancelamento de teste do MDF-e' }), /15 dígitos/);
});

test('encerrar: dtEnc, cUF, cMun', async () => {
  const p = { ...base, nProt: PROT, cUF: '31', cMun: '3106200', dtEnc: '2026-12-18' };
  const xml = gerarEventoEncerramento(p);
  assert.ok(xml.includes('<dtEnc>2026-12-18</dtEnc><cUF>31</cUF><cMun>3106200</cMun></evEncMDFe>'));
  assert.deepEqual(await validarEventoMDFe(assinado(xml)), []);
  const t = gerarEventoEncerramento({ ...p, indEncPorTerceiro: '1' });
  assert.ok(t.includes('<cMun>3106200</cMun><indEncPorTerceiro>1</indEncPorTerceiro></evEncMDFe>'));
  assert.deepEqual(await validarEventoMDFe(assinado(t)), []);
  const sem = gerarEventoEncerramento({ ...p, dtEnc: undefined, chave: CHAVE_MG, dhEvento: new Date('2026-12-19T01:30:00Z') });
  assert.ok(sem.includes('<dtEnc>2026-12-18</dtEnc>'));
  assert.throws(() => gerarEventoEncerramento({ ...p, cMun: '310620' }), ErroDFe);
  assert.throws(() => gerarEventoEncerramento({ ...p, cUF: '3' }), ErroDFe);
});

test('incluirCondutor: XSD e nSeqEvento', async () => {
  const p = { ...base, condutor: { xNome: 'JOAO DA SILVA', CPF: '11144477735' } };
  const xml = gerarEventoInclusaoCondutor(p);
  assert.ok(xml.includes('<evIncCondutorMDFe><descEvento>Inclusao Condutor</descEvento><condutor><xNome>JOAO DA SILVA</xNome><CPF>11144477735</CPF></condutor>'));
  assert.deepEqual(await validarEventoMDFe(assinado(xml)), []);
  assert.throws(() => gerarEventoInclusaoCondutor({ ...p, condutor: { xNome: 'JOAO', CPF: '1114447773' } }), ErroDFe);
  assert.ok(gerarEventoInclusaoCondutor({ ...p, nSeqEvento: 2 }).includes('02"'));
});

test('incluirDFe: ordem, limites e XSD', async () => {
  const p = {
    ...base, nProt: PROT, cMunCarrega: '3106200', xMunCarrega: 'BELO HORIZONTE',
    infDoc: [
      { cMunDescarga: '3550308', xMunDescarga: 'SAO PAULO', chNFe: CHAVE_NFE },
      { cMunDescarga: '3304557', xMunDescarga: 'RIO DE JANEIRO', chNFe: CHAVE_NFE },
    ],
  };
  const xml = gerarEventoInclusaoDFe(p);
  assert.ok(xml.includes(`<evIncDFeMDFe><descEvento>Inclusao DF-e</descEvento><nProt>${PROT}</nProt><cMunCarrega>3106200</cMunCarrega><xMunCarrega>BELO HORIZONTE</xMunCarrega><infDoc><cMunDescarga>3550308</cMunDescarga><xMunDescarga>SAO PAULO</xMunDescarga><chNFe>${CHAVE_NFE}</chNFe></infDoc><infDoc>`));
  assert.equal(xml.match(/<infDoc>/g)!.length, 2);
  assert.deepEqual(await validarEventoMDFe(assinado(xml)), []);
  assert.throws(() => gerarEventoInclusaoDFe({ ...p, infDoc: [] }), ErroDFe);
  assert.throws(() => gerarEventoInclusaoDFe({ ...p, infDoc: [{ ...p.infDoc[0]!, chNFe: CHAVE_NFE.slice(1) }] }), ErroDFe);
});

test('validarEventoMDFe: tpEvento desconhecido', async () => {
  const xml = assinado(gerarEvento(CHAVE, '2', '999999', 1, '<x/>', DH));
  const erros = await validarEventoMDFe(xml);
  assert.deepEqual(erros, ['Evento desconhecido: 999999']);
});

const retEvento = (cStat: number, xMotivo = 'Evento registrado e vinculado a MDF-e') =>
  '<retEventoMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><infEvento Id="ID135240000000002">' +
  `<tpAmb>2</tpAmb><verAplic>RS20230101</verAplic><cOrgao>35</cOrgao><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo>` +
  `<chMDFe>${CHAVE}</chMDFe><tpEvento>110111</tpEvento><xEvento>Cancelamento</xEvento><nSeqEvento>1</nSeqEvento>` +
  '<dhRegEvento>2026-12-18T10:00:00-03:00</dhRegEvento><nProt>135240000000002</nProt></infEvento></retEventoMDFe>';

test('enviarEvento vai ao RecepcaoEvento da UF da chave', async () => {
  const pedidos = simularSefaz(retEvento(135));
  const r = await cancelar({ ...base, chave: CHAVE_MG, nProt: PROT, xJust: 'Cancelamento de teste do MDF-e' }, CERT);
  assert.equal(pedidos[0]!.url, urlServico('MDFe', 'MG', '2', 'RecepcaoEvento', '3.00'));
  assert.equal(pedidos[0]!.url, 'https://mdfe-homologacao.svrs.rs.gov.br/ws/mdferecepcaoevento/MDFeRecepcaoEvento.asmx');
  assert.match(pedidos[0]!.soapAction, /MDFeRecepcaoEvento\/mdfeRecepcaoEvento"$/);
  assert.ok(pedidos[0]!.corpo.includes('<soap12:Header><mdfeCabecMsg xmlns="http://www.portalfiscal.inf.br/mdfe/wsdl/MDFeRecepcaoEvento"><cUF>31</cUF><versaoDados>3.00</versaoDados>'));
  assert.match(pedidos[0]!.corpo, /<mdfeDadosMsg[^>]*><eventoMDFe/);
  assert.ok(pedidos[0]!.corpo.includes('<Signature'));
  assert.equal(r.sucesso, true);
  assert.equal(r.nProt, '135240000000002');
  assert.deepEqual(await validar(r.xmlProc!, 'mdfe/procEventoMDFe_v3.00.xsd'), []);
});

test('cStat de sucesso: 135 e 136; 134 e 573 não', () => {
  assert.equal(lerRetornoEvento(retEvento(136), '<e/>').sucesso, true);
  for (const c of [134, 573]) {
    const r = lerRetornoEvento(retEvento(c, 'Rejeicao teste'), '<e/>');
    assert.deepEqual([r.sucesso, r.xmlProc, r.xMotivo, r.cStat], [false, undefined, 'Rejeicao teste', c]);
  }
});

// ---- Reais: homologação, série 888, tpAmb '2'. Cada emissão termina encerrando ou cancelando em `finally`. ----

function certReal() {
  return lerCertificado(readFileSync(process.env.MDFE_PFX!), process.env.MDFE_PFX_SENHA!);
}
const SAIDA = new URL('../../saida/', import.meta.url);

function gravar(nome: string, conteudo: string) {
  mkdirSync(SAIDA, { recursive: true });
  writeFileSync(new URL(nome, SAIDA), conteudo);
}

function dados(chave: string, m: ReturnType<typeof mdfeReal>) {
  const d = m.infDoc.infMunDescarga[0]!;
  // cUF e cMun da descarga (demo do ACBr): pode ser de outra UF que a do emitente.
  return { chave, tpAmb: '2' as const, cUF: d.cMunDescarga.slice(0, 2), cMun: d.cMunDescarga };
}

/** Emite e devolve chave e protocolo logo após autorizado: quem chama fecha o MDF-e em finally. */
async function emitir(cert: Certificado, m: ReturnType<typeof mdfeReal>, xml?: string) {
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
  if (!a.autorizado) console.log(a.xmlRetorno); // rejeição não deixa MDF-e aberto
  assert.equal(a.autorizado, true, `${a.cStat} ${a.xMotivo}`);
  gravar(`${a.chave}-procMDFe.xml`, a.xmlProc!);
  return { chave: a.chave, nProt: a.nProt! };
}

function registrarAberto(chave: string) {
  mkdirSync(SAIDA, { recursive: true });
  appendFileSync(new URL('mdfe-abertos.txt', SAIDA), chave + '\n');
}

/** Encerra; em insucesso ou exceção, registra em saida/mdfe-abertos.txt e falha o teste. */
async function fechar(cert: Certificado, m: ReturnType<typeof mdfeReal>, chave: string, nProt: string) {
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

test('real: offline transmitido depois e encerrado', { skip: process.env.MDFE_CONTINGENCIA !== '1' || !process.env.MDFE_PFX }, async () => {
  const cert = certReal();
  const m = mdfeReal(cert, 21);
  m.ide.tpEmis = '2';
  assert.equal(m.ide.tpAmb, '2');
  assert.equal(m.ide.serie, 888);
  const xml = gerarAssinado(m, cert);
  gravar(`${chaveDoXML(xml)}-offline-MDFe.xml`, xml);
  const { chave, nProt } = await emitir(cert, m, xml);
  try {
    assert.equal(chave, chaveDoXML(xml));
  } finally {
    await fechar(cert, m, chave, nProt);
  }
});

test('real: emite, consulta e encerra', { skip: process.env.MDFE_EMITIR !== '1' || !process.env.MDFE_PFX }, async () => {
  const cert = certReal();
  const m = mdfeReal(cert, 0);
  assert.equal(m.ide.tpAmb, '2');
  assert.equal(m.ide.serie, 888);
  const { chave, nProt } = await emitir(cert, m);
  let r;
  try {
    assert.equal(await aguardarAutorizado(chave, cert), 100);
    assert.equal((await consultar(chave, '2', cert)).cStat, 100);
  } finally {
    r = await fechar(cert, m, chave, nProt);
  }
  const c = await consultar(chave, '2', cert);
  console.log('consultar', c.cStat, c.xMotivo);
  assert.equal(c.cStat, 132);
  assert.ok(r.xmlProc);
});

test('real: emite e cancela', { skip: process.env.MDFE_EMITIR !== '1' || !process.env.MDFE_PFX }, async () => {
  const cert = certReal();
  const m = mdfeReal(cert, 7);
  assert.equal(m.ide.tpAmb, '2');
  assert.equal(m.ide.serie, 888);
  const { chave, nProt } = await emitir(cert, m);
  let cancelado = false;
  try {
    assert.equal(await aguardarAutorizado(chave, cert), 100);
    const r = await cancelar({ chave, tpAmb: '2', nProt, xJust: 'Cancelamento de teste em homologacao' }, cert);
    console.log('cancelar', r.cStat, r.xMotivo);
    if (!r.sucesso) console.log(r.xmlRetorno);
    assert.equal(r.sucesso, true, `${r.cStat} ${r.xMotivo}`);
    cancelado = true;
    gravar(`${chave}-procEventoMDFe-cancelamento.xml`, r.xmlProc!);
  } finally {
    // Cancelamento falhou (ou nem rodou): tenta encerrar; fechar registra a chave se também falhar.
    if (!cancelado) await fechar(cert, m, chave, nProt);
  }
  assert.equal((await consultar(chave, '2', cert)).cStat, 101);
});

test('real: condutor e DF-e', { skip: process.env.MDFE_EVENTOS !== '1' || !process.env.MDFE_PFX }, async () => {
  const cert = certReal();
  const m = mdfeReal(cert, 14);
  assert.equal(m.ide.tpAmb, '2');
  assert.equal(m.ide.serie, 888);
  const { chave, nProt } = await emitir(cert, m);
  try {
    // CPF diferente do condutor do mdfeReal (11144477735): a SEFAZ recusa incluir condutor já existente no MDF-e.
    const c = await incluirCondutor({ chave, tpAmb: '2', condutor: { xNome: 'MARIA TESTE', CPF: '52998224725' } }, cert);
    console.log('incluirCondutor', c.cStat, c.xMotivo);
    if (!c.sucesso) console.log(c.xmlRetorno);
    assert.equal(c.cStat, 135);
    // Chave de NF-e fictícia: a recusa é esperada (documento inexistente) e vira pendência, não falha.
    const d = m.infDoc.infMunDescarga[0]!;
    const f = await incluirDFe({
      chave, tpAmb: '2', nProt, cMunCarrega: m.ide.infMunCarrega[0]!.cMunCarrega, xMunCarrega: m.ide.infMunCarrega[0]!.xMunCarrega,
      infDoc: [{ cMunDescarga: d.cMunDescarga, xMunDescarga: d.xMunDescarga, chNFe: CHAVE_NFE }],
    }, cert);
    console.log('incluirDFe (recusa esperada)', f.cStat, f.xMotivo);
  } finally {
    await fechar(cert, m, chave, nProt);
  }
});
