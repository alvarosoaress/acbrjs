import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { lerRetorno, autorizar } from '../../src/cte/os/autorizar.ts';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { gerarCTeOS } from '../../src/cte/os/gerar.ts';
import { adicionarQRCode, chaveDoXML } from '../../src/cte/qrcode.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { restaurarSefaz, simularSefaz } from '../nfe/apoio.ts';
import { pfxDeTeste, validar } from '../apoio.ts';
import { cteReal, referencia } from './apoio.ts';

afterEach(() => restaurarSefaz());

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));

function assinadoDeTeste() {
  const cte = referencia();
  cte.infRespTec!.email = 'email@mail.com';
  cte.infCTeNorm!.rodoOS!.veic!.prop!.IE = '12345678901234';
  return adicionarQRCode(assinar(gerarCTeOS(cte), 'infCte', CERT));
}

const retorno = (xml: string, cStat: number, xMotivo: string) => {
  const chave = chaveDoXML(xml);
  const digVal = xml.match(/<DigestValue>([^<]+)</)![1];
  return (
    '<retCTeOS xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><tpAmb>2</tpAmb><cUF>35</cUF><verAplic>SP-CTe</verAplic>' +
    '<cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo><protCTe versao="4.00"><infProt Id="CTe135240000000001">' +
    `<tpAmb>2</tpAmb><verAplic>SP-CTe</verAplic><chCTe>${chave}</chCTe><dhRecbto>2024-01-26T10:12:15-03:00</dhRecbto>` +
    `<nProt>135240000000001</nProt><digVal>${digVal}</digVal><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></infProt></protCTe></retCTeOS>`
  );
};

test('retorno autorizado monta o cteOSProc, que passa no XSD', async () => {
  const xml = assinadoDeTeste();
  const r = lerRetorno(retorno(xml, 100, 'Autorizado o uso do CT-e'), xml);
  assert.equal(r.autorizado, true);
  assert.equal(r.cStat, 100);
  assert.equal(r.nProt, '135240000000001');
  assert.equal(r.chave, chaveDoXML(xml));
  assert.ok(r.xmlProc!.startsWith(`<cteOSProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">${xml}<protCTe versao="4.00">`));
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procCTeOS_v4.00.xsd'), []);
});

test('rejeição no protocolo volta como resultado, sem cteOSProc', () => {
  const xml = assinadoDeTeste();
  const r = lerRetorno(retorno(xml, 539, 'Rejeicao: Duplicidade de CT-e'), xml);
  assert.deepEqual([r.autorizado, r.cStat, r.xMotivo, r.xmlProc], [false, 539, 'Rejeicao: Duplicidade de CT-e', undefined]);
});

test('rejeição sem protocolo usa o cStat do retorno', () => {
  const xml = assinadoDeTeste();
  const ret = '<retCTeOS versao="4.00"><tpAmb>2</tpAmb><cUF>35</cUF><verAplic>SP</verAplic><cStat>215</cStat><xMotivo>Rejeicao: Falha no schema XML</xMotivo></retCTeOS>';
  const r = lerRetorno(ret, xml);
  assert.deepEqual([r.autorizado, r.cStat, r.xMotivo, r.nProt], [false, 215, 'Rejeicao: Falha no schema XML', undefined]);
});

/**
 * Emissão real em homologação. Só roda com CTEOS_EMITIR=1, para não emitir a cada `npm test`.
 * Regra do certificado de testes: só homologação e série 888.
 * Variáveis: CTEOS_PFX, CTEOS_PFX_SENHA, CTEOS_UF, CTEOS_IE, CTEOS_CMUN, CTEOS_XMUN.
 */
test('emite CT-e OS em homologação', { skip: process.env.CTEOS_EMITIR !== '1' }, async () => {
  const cert = lerCertificado(readFileSync(process.env.CTEOS_PFX!), process.env.CTEOS_PFX_SENHA!);
  const cte = cteReal(cert);
  assert.equal(cte.ide.tpAmb, '2');
  assert.equal(cte.ide.serie, 888);
  const r = await autorizar(cte, { cert, validarXSD: true });
  console.log(`nCT ${cte.ide.nCT} chave ${r.chave}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.autorizado) console.log(r.xmlRetorno);
  assert.equal(r.autorizado, true);
  assert.deepEqual(await validar(r.xmlProc!, 'cte/procCTeOS_v4.00.xsd'), []);
  mkdirSync(new URL('../../saida/', import.meta.url), { recursive: true });
  writeFileSync(new URL(`../saida/${r.chave}-procCTeOS.xml`, import.meta.url), r.xmlProc!);
});

test('recusa XML que não é CT-e OS (raiz ou modelo da chave)', async () => {
  const x = assinadoDeTeste();
  const chave = chaveDoXML(x);
  const pedidos = simularSefaz('<retCTeOS/>');
  const ruins = [
    x.replace('<CTeOS ', '<CTe ').replace('</CTeOS>', '</CTe>'),
    x.replace(`Id="CTe${chave}"`, `Id="CTe${chave.slice(0, 20)}57${chave.slice(22)}"`),
  ];
  for (const ruim of ruins) {
    await assert.rejects(autorizar(ruim, { cert: CERT }), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
  }
  assert.equal(pedidos.length, 0);
  await autorizar(`<?xml version="1.0" encoding="UTF-8"?>${x}`, { cert: CERT }).catch(() => {});
  assert.equal(pedidos.length, 1, 'a declaração XML não faz o OS ser recusado');
});

test('cMun numérico (JSON): autoriza sem lançar depois do envio, e os avisos saem antes dele', async (t) => {
  const cte = referencia();
  (cte.emit.enderEmit as { cMun: unknown }).cMun = Number(cte.emit.enderEmit.cMun);
  const pedidos = simularSefaz('<retCTeOS versao="4.00"><cStat>215</cStat><xMotivo>x</xMotivo></retCTeOS>');
  t.after(() => restaurarSefaz());
  // Mexer no objeto depois da hora de calcular os avisos não os altera.
  const r = await autorizar(cte, { cert: CERT, antesDeEnviar: () => { cte.emit.CNPJ = '11222333000182'; } });
  assert.equal(r.cStat, 215);
  assert.equal(pedidos.length, 1);
  assert.ok(!r.avisos.some((a) => /enderEmit|11222333000182/.test(a)), r.avisos.join('; '));
});
