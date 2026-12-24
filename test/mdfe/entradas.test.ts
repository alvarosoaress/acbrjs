import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as raiz from '../../src/index.ts';
import * as mdfe from '../../src/mdfe/index.ts';

test('acbrjs/mdfe exporta exatamente os nomes desta parte; acbrjs não ganha nome', () => {
  assert.deepEqual(Object.keys(mdfe).sort(), ['adicionarQRCode', 'autorizar', 'cabecalhoSoap', 'cancelar', 'chaveDoXML', 'consultar', 'encerrar', 'enviarEvento', 'gerarAssinado', 'gerarEvento', 'gerarEventoCancelamento', 'gerarEventoEncerramento', 'gerarEventoInclusaoCondutor', 'gerarEventoInclusaoDFe', 'gerarInfPag', 'gerarMDFe', 'incluirCondutor', 'incluirDFe', 'lerConsulta', 'lerRetorno', 'lerRetornoEvento', 'protocolo', 'statusServico', 'textoEvento', 'urlQRCode', 'validarEventoMDFe', 'validarMDFe', 'verificar']);
  assert.equal(typeof mdfe.validarMDFe, 'function');
  assert.equal(typeof mdfe.gerarMDFe, 'function');
  assert.ok(!('validarMDFe' in raiz));
});
