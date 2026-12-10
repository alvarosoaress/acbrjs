import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { distribuicaoDFe } from '../../src/nfse/distribuicao.ts';
import { ambiente, pfxDeTeste, titular } from '../apoio.ts';
import { restaurarSefaz } from '../nfe/apoio.ts';
import { simularSefin } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-12-03T12:00:00Z'));
const NFSE = readFileSync(new URL('NFSe-exemplo.xml', import.meta.url), 'utf8');
const CHAVE = '14001591299999999999999000000000000022097579757684';
const ADN = 'https://adn.producaorestrita.nfse.gov.br/contribuintes/DFe';
const gz = (x: string) => gzipSync(Buffer.from(x, 'utf8')).toString('base64');
const cfg = { cert: CERT, tpAmb: '2' as const };
const EVENTO = `<evento xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00"><infEvento Id="EVT${CHAVE}101101001"></infEvento></evento>`;
// Formato visto na ADN da produção restrita em 2026-12-03.
const cabecalho = { TipoConsulta: 'CnpjBase', Alertas: [], TipoAmbiente: 'HOMOLOGACAO', VersaoAplicativo: '1.0.0.0', DataHoraProcessamento: '2026-12-03T20:07:13.80-03:00' };

test('distribuicaoDFe: lote com NFS-e e evento, cnpjConsulta na URL', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefin(200, {
    ...cabecalho, StatusProcessamento: 'DOCUMENTOS_LOCALIZADOS', Erros: [],
    LoteDFe: [
      { NSU: 7, ChaveAcesso: CHAVE, TipoDocumento: 'NFSE', ArquivoXml: gz(NFSE), DataHoraGeracao: '2025-10-31T13:55:49.837' },
      { NSU: 8, ChaveAcesso: CHAVE, TipoDocumento: 'EVENTO', TipoEvento: 'CANCELAMENTO', ArquivoXml: gz(EVENTO), DataHoraGeracao: '2025-10-31T14:04:15.73' },
    ],
  });
  const r = await distribuicaoDFe({ nsu: 6, cnpjConsulta: '11.222.333/0001-81' }, cfg);
  assert.deepEqual(pedidos.map((p) => [p.method, p.url]), [['GET', `${ADN}/6?cnpjConsulta=11222333000181`]]);
  assert.deepEqual(r, {
    status: 'DOCUMENTOS_LOCALIZADOS', ultNSU: 8, alertas: [], erros: [],
    documentos: [
      { nsu: 7, tipo: 'NFSE', tipoEvento: undefined, chave: CHAVE, xml: NFSE },
      { nsu: 8, tipo: 'EVENTO', tipoEvento: 'CANCELAMENTO', chave: CHAVE, xml: EVENTO },
    ],
  });
});

test('distribuicaoDFe: nenhum documento (404, E2220) é resultado e mantém o NSU', async (t) => {
  t.after(restaurarSefaz);
  const pedidos = simularSefin(404, {
    ...cabecalho, StatusProcessamento: 'NENHUM_DOCUMENTO_LOCALIZADO', LoteDFe: [],
    Erros: [{ Codigo: 'E2220', Descricao: 'Nenhum documento localizado - não existem documentos fiscais para o Contribuinte a partir do NSU informado.' }],
  });
  const r = await distribuicaoDFe({ nsu: 42 }, { ...cfg, tpAmb: '1' });
  assert.equal(pedidos[0]!.url, 'https://adn.nfse.gov.br/contribuintes/DFe/42');
  assert.deepEqual([r.status, r.ultNSU, r.documentos, r.erros.map((e) => e.codigo)], ['NENHUM_DOCUMENTO_LOCALIZADO', 42, [], ['E2220']]);
});

test('distribuicaoDFe: rejeição da ADN volta como resultado; resposta fora do formato lança', async (t) => {
  t.after(restaurarSefaz);
  simularSefin(400, { ...cabecalho, TipoConsulta: 'InscricaoCertificado', StatusProcessamento: 'REJEICAO', LoteDFe: [], Erros: [] });
  const r = await distribuicaoDFe({ nsu: 0 }, cfg);
  assert.deepEqual([r.status, r.ultNSU, r.documentos], ['REJEICAO', 0, []]);
  restaurarSefaz();
  simularSefin(400, { message: 'erro' });
  await assert.rejects(distribuicaoDFe({ nsu: 0 }, cfg), (e) => e instanceof ErroDFe && e.tipo === 'sefaz');
  await assert.rejects(distribuicaoDFe({ nsu: -1 }, cfg), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
});

/**
 * Leitura real na produção restrita, sem efeito, uma chamada só:
 * `NFSE_DISTRIBUICAO=1 node --env-file=.env --test test/nfse/distribuicao.test.ts`. Não rode em laço nem em CI.
 */
test('distribuição na ADN da produção restrita', { skip: !process.env.NFSE_DISTRIBUICAO }, async () => {
  const cert = lerCertificado(readFileSync(process.env.NFSE_PFX!), process.env.NFSE_PFX_SENHA!);
  const r = await distribuicaoDFe({ nsu: 0, cnpjConsulta: titular(cert).cnpj }, { cert, tpAmb: ambiente('NFSE') });
  console.log(`${r.status} ultNSU=${r.ultNSU} documentos=${r.documentos.length}`);
  assert.equal(r.status, 'DOCUMENTOS_LOCALIZADOS');
  assert.ok(r.documentos.every((d) => d.xml.startsWith('<?xml')));
});
