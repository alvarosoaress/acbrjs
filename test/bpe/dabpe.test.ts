import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { ErroDFe } from '../../src/comum/erros.ts';
import { gerarDABPeTM, montarDados } from '../../src/bpe/dabpe.ts';
import { gerarBPeTM } from '../../src/bpe/gerar.ts';
import type { BPeTM } from '../../src/bpe/model.ts';
import { referencia } from './apoio.ts';

const paginas = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
const proc = (b: BPeTM) =>
  `<bpeTMProc xmlns="http://www.portalfiscal.inf.br/bpe" versao="1.00">${gerarBPeTM(b)}` +
  '<protBPe versao="1.00"><infProt><nProt>131260000000001</nProt><dhRecbto>2026-11-16T10:00:05-03:00</dhRecbto><cStat>100</cStat></infProt></protBPe></bpeTMProc>';
const saida = (nome: string, pdf: Buffer) => {
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../../saida/${nome}`, import.meta.url), pdf);
};

test('DABPe TM: modelo formatado a partir do XML', () => {
  const d = montarDados(proc(referencia()), { municipios: { '3133303': 'ITABIRITO' }, nomeLinha: 'Centro' });
  assert.match(d.chave, /^3126 1111 2223 3300 0181 6388 8000 0000 0111 2345 6785$/);
  assert.equal(d.homologacao, true);
  assert.equal(d.nProt, '131260000000001');
  assert.equal(d.dhRecbto, '16/11/2026 10:00:05');
  assert.equal(d.qrCode, 'https://portalbpe.fazenda.mg.gov.br/portalbpe/sistema/qrcode.xhtml?chBPe=31261111222333000181638880000000011123456785&tpAmb=2');
  assert.equal(d.urlConsulta, 'https://hbpe.fazenda.mg.gov.br/bpe/services/BPeConsultaDFe');
  assert.equal(d.cancelado, false);
});

test('DABPe TM: cancelamento pelo procEventoBPe', () => {
  const ev =
    '<procEventoBPe versao="1.00"><eventoBPe><infEvento><dhEvento>2026-11-16T10:30:00-03:00</dhEvento><tpEvento>110111</tpEvento>' +
    '<detEvento><evCancBPe><xJust>Viagem nao realizada pelo cliente</xJust></evCancBPe></detEvento></infEvento></eventoBPe>' +
    '<retEventoBPe><infEvento><nProt>131260000000002</nProt><dhRegEvento>2026-11-16T10:30:01-03:00</dhRegEvento></infEvento></retEventoBPe></procEventoBPe>';
  const d = montarDados(proc(referencia()), { cancelamento: ev });
  assert.deepEqual([d.cancelado, d.cancelamento], [true, { nProt: '131260000000002', dhEvento: '16/11/2026 10:30:01', xJust: 'Viagem nao realizada pelo cliente' }]);
  assert.throws(() => montarDados(proc(referencia()), { cancelamento: ev.replace('110111', '110115') }), ErroDFe);
});

test('DABPe TM: gera PDF de 1 página e recusa XML que não é BP-e TM', async () => {
  const pdf = await gerarDABPeTM(proc(referencia()));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.equal(paginas(pdf), 1);
  saida('DABPeTM-referencia.pdf', pdf);
  saida('DABPeTM-cancelado.pdf', await gerarDABPeTM(proc(referencia()), { cancelamento: { nProt: '131260000000002', dhEvento: '2026-11-16T10:30:01-03:00', xJust: 'Viagem nao realizada' } }));
  assert.throws(() => montarDados('<BPeTM'), ErroDFe);
  assert.throws(() => montarDados(proc(referencia()).replace('<mod>63</mod>', '<mod>64</mod>')), ErroDFe);
});

test('DABPe TM: 3 detBPeTM com muitas viagens passam de uma página', async () => {
  const b = referencia();
  const e = b.detBPeTM[0]!;
  b.detBPeTM = [1, 2, 3].map((n) => ({ ...e, idEqpCont: n, placa: `ABC000${n}`, det: Array.from({ length: 8 }, (_, i) => ({ ...e.det[0]!, nViagem: i + 1 })) }));
  const pdf = await gerarDABPeTM(proc(b));
  const d = montarDados(proc(b));
  assert.deepEqual(d.grupos.map((g) => [g.veiculo, g.viagens.length]), [['ABC0001', 8], ['ABC0002', 8], ['ABC0003', 8]]);
  assert.ok(paginas(pdf) > 1, `${paginas(pdf)} página(s)`);
  saida('DABPeTM-paginas.pdf', pdf);
});
