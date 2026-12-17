import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarChave } from '../../src/comum/util.ts';
import { comAssinatura, ref, REF, referencia, validar } from './apoio.ts';

test('XML completo do ACBr passa no cte_v4.00.xsd', async () => {
  assert.deepEqual(await validar(comAssinatura(REF), 'cte/cte_v4.00.xsd'), []);
});

test('cada modal do ACBr passa no XSD do modal, menos o nOCA do aéreo', async () => {
  const modais = [
    ['Rodoviario', 'rodo', 'cteModalRodoviario'], ['Aereo', 'aereo', 'cteModalAereo'],
    ['Aquaviario', 'aquav', 'cteModalAquaviario'], ['Ferroviario', 'ferrov', 'cteModalFerroviario'],
    ['Dutoviario', 'duto', 'cteModalDutoviario'], ['Multimodal', 'multimodal', 'cteMultiModal'],
  ] as const;
  for (const [arquivo, tag, xsd] of modais) {
    const xml = ref(`XMLModal${arquivo}_CTe_400`).match(new RegExp(`<${tag}>.*</${tag}>`))![0]
      .replace(`<${tag}>`, `<${tag} xmlns="http://www.portalfiscal.inf.br/cte">`);
    const erros = await validar(xml, `cte/${xsd}_v4.00.xsd`);
    if (tag === 'aereo') {
      assert.equal(erros.length, 1, erros.join('\n'));
      assert.match(erros[0]!, /nOCA/);
    } else {
      assert.deepEqual(erros, [], arquivo);
    }
  }
});

test('referencia() leva à chave do XML do ACBr', () => {
  const { ide, emit } = referencia();
  const chave = gerarChave({
    cUF: ide.cUF, dhEmi: ide.dhEmi, cnpj: emit.CNPJ!, modelo: 57, serie: ide.serie, numero: ide.nCT,
    tpEmis: ide.tpEmis, codigo: ide.cCT!,
  });
  assert.equal(chave, REF.match(/Id="CTe(\d{44})"/)![1]);
});
