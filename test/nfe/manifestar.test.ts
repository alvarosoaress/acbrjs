import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assinar } from '../../src/comum/assinar.ts';
import { lerCertificado } from '../../src/comum/certificado.ts';
import { ErroDFe } from '../../src/comum/erros.ts';
import { gerarManifestacao, manifestar, type TipoManifestacao } from '../../src/nfe/manifestar.ts';
import { ambiente, pfxDeTeste, titular, validar } from '../apoio.ts';
import { CHAVE, restaurarSefaz, retEnvEvento as retEvento, simularSefaz, validarEvento } from './apoio.ts';

const CERT = lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'));
const DEST = '11222333000181';
const pedido = (tipo: TipoManifestacao, xJust?: string) => ({
  chave: CHAVE, tpAmb: '2' as const, cnpj: DEST, tipo, xJust, dhEvento: new Date('2026-11-12T13:00:00Z'),
});
const envEvento = (xml: string) => `<envEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00"><idLote>1</idLote>${xml}</envEvento>`;

after(restaurarSefaz);

test('os 4 eventos passam no XSD do lote e do detEvento', async () => {
  const tipos: [TipoManifestacao, string?][] = [['210200'], ['210210'], ['210220', 'Nao reconheco esta operacao'], ['210240', 'Mercadoria devolvida ao emitente']];
  for (const [tipo, xJust] of tipos) {
    const xml = assinar(gerarManifestacao(pedido(tipo, xJust)), 'infEvento', CERT);
    assert.deepEqual(await validarEvento(envEvento(xml), 'envConfRecebto_v1.00.xsd'), [], tipo);
    const det = xml.match(/<detEvento.*<\/detEvento>/)![0].replace('<detEvento', '<detEvento xmlns="http://www.portalfiscal.inf.br/nfe"');
    assert.deepEqual(await validar(det, `nfe/e${tipo}_v1.00.xsd`), [], tipo);
  }
  // 210220 sem justificativa também vale.
  assert.doesNotMatch(gerarManifestacao(pedido('210220')), /xJust/);
});

test('210240 sem xJust lança ErroDFe de validação', () => {
  assert.throws(() => gerarManifestacao(pedido('210240')), (e) => e instanceof ErroDFe && e.tipo === 'validacao');
});

test('manifestar vai ao Ambiente Nacional com cOrgao 91 e o CNPJ do destinatário', async () => {
  const pedidos = simularSefaz(retEvento(135, 'Evento registrado e vinculado a NF-e'));
  const r = await manifestar(pedido('210210'), CERT);
  restaurarSefaz();
  assert.equal(pedidos.length, 1);
  const p = pedidos[0]!;
  assert.equal(p.url, 'https://hom1.nfe.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx');
  assert.equal(p.soapAction, '"http://www.portalfiscal.inf.br/nfe/wsdl/NFeRecepcaoEvento4/nfeRecepcaoEvento"');
  assert.match(p.corpo, new RegExp(`<infEvento Id="ID210210${CHAVE}01"><cOrgao>91</cOrgao><tpAmb>2</tpAmb><CNPJ>${DEST}</CNPJ>`));
  assert.match(p.corpo, /<dhEvento>2026-11-12T10:00:00-03:00<\/dhEvento>/);
  assert.deepEqual(await validarEvento(p.corpo.match(/<envEvento.*<\/envEvento>/)![0], 'envConfRecebto_v1.00.xsd'), []);
  assert.deepEqual([r.sucesso, r.cStat], [true, 135]);
  assert.deepEqual(await validarEvento(r.xmlProc!, 'procConfRecebtoNFe_v1.00.xsd'), []);
});

/**
 * Real em homologação: NFE_MANIFESTAR=1, CTE_PFX, CTE_PFX_SENHA, NFE_CHAVE e NFE_TIPO (padrão 210210).
 * A chave precisa ser de uma NF-e emitida contra o CNPJ do certificado.
 */
const e = process.env;
test('manifestação real em homologação', { skip: e.NFE_MANIFESTAR !== '1' }, async () => {
  const cert = lerCertificado(readFileSync(e.CTE_PFX!), e.CTE_PFX_SENHA!);
  const tipo = (e.NFE_TIPO ?? '210210') as TipoManifestacao;
  const r = await manifestar({ chave: e.NFE_CHAVE!, tpAmb: ambiente('NFE'), cnpj: titular(cert).cnpj, tipo, xJust: tipo === '210240' ? 'Operacao nao realizada teste acbrjs' : undefined }, cert);
  console.log(`manifestação ${tipo} ${e.NFE_CHAVE}: ${r.cStat} ${r.xMotivo} ${r.nProt ?? ''}`);
  if (!r.sucesso) console.log(r.xmlRetorno);
  assert.ok(r.sucesso || r.cStat === 573, r.xmlRetorno);
});
