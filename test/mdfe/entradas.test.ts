import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as raiz from '../../src/index.ts';
import * as mdfe from '../../src/mdfe/index.ts';

test('acbrjs/mdfe exporta exatamente os nomes desta parte; acbrjs não ganha nome', () => {
  assert.deepEqual(Object.keys(mdfe).sort(), ['adicionarQRCode', 'alterarPagamento', 'autorizar', 'cabecalhoSoap', 'cancelar', 'chaveDoXML', 'confirmarServico', 'consultar', 'consultarNaoEncerrados', 'desenharDAMDFE', 'desenharPDFEvento', 'distribuicaoDFe', 'encerrar', 'enviarEvento', 'gerarAssinado', 'gerarConsNaoEnc', 'gerarDAMDFE', 'gerarDistribuicaoMDFe', 'gerarEvento', 'gerarEventoAlteracaoPagamento', 'gerarEventoCancelamento', 'gerarEventoConfirmacaoServico', 'gerarEventoEncerramento', 'gerarEventoInclusaoCondutor', 'gerarEventoInclusaoDFe', 'gerarEventoPagamentoOperacao', 'gerarInfPag', 'gerarMDFe', 'gerarPDFEvento', 'incluirCondutor', 'incluirDFe', 'lerConsulta', 'lerDistribuicaoMDFe', 'lerNaoEncerrados', 'lerRetorno', 'lerRetornoEvento', 'pagamentoOperacao', 'protocolo', 'statusServico', 'textoEvento', 'urlQRCode', 'validarEventoMDFe', 'validarMDFe', 'verificar']);
  assert.equal(typeof mdfe.validarMDFe, 'function');
  assert.equal(typeof mdfe.gerarMDFe, 'function');
  assert.ok(!('validarMDFe' in raiz));
  // Nenhum nome do MDF-e vaza para a raiz.
  for (const nome of Object.keys(mdfe)) assert.ok(!(nome in raiz), `${nome} está em acbrjs`);
});
