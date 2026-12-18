import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as raiz from '../../src/index.ts';
import * as os from '../../src/cte/os/index.ts';
import * as cte from '../../src/cte/index.ts';

// Cada entrada exporta exatamente estes nomes de valor: nome novo sem estar aqui falha o teste.
function confere(entrada: Record<string, unknown>, nomes: string[]): void {
  assert.deepEqual(Object.keys(entrada).sort(), [...nomes].sort());
  for (const nome of nomes) assert.equal(typeof entrada[nome], 'function', nome);
}

test('acbrjs: só o comum, sem o CT-e OS', () => {
  for (const nome of ['autorizar', 'gerarCTeOS', 'gerarDACTE']) assert.ok(!(nome in raiz), nome);
  assert.equal(typeof raiz.lerCertificado, 'function');
  assert.equal(raiz.ErroCTe, raiz.ErroDFe);
});

test('acbrjs/cteos: os 13 nomes do OS e o que as partes 12 e 15 reexportaram', () => {
  confere(os, [
    // Parte 01: os nomes que acbrjs/cte exportava.
    'gerarCTeOS', 'adicionarQRCode', 'chaveDoXML', 'autorizar', 'gerarAssinado', 'consultar', 'cancelar',
    'cartaCorrecao', 'gerarEventoCCe', 'statusServico', 'verificar', 'validarCTeOS', 'gerarDACTE',
    // Parte 12: distribuição e cadastro.
    'distribuicaoDFe', 'gerarDistribuicaoCTe', 'lerDistribuicaoCTe', 'consultarCadastro', 'gerarConsCad', 'lerCadastro',
    // Parte 15: PDF de evento.
    'gerarPDFEvento',
  ]);
});

test('acbrjs/cte: o modelo 57, o Simplificado e a família, sem o OS', () => {
  confere(cte, [
    // Família e autorização (partes 01 e 06).
    'statusServico', 'consultar', 'cancelar', 'cartaCorrecao', 'gerarEventoCCe', 'adicionarQRCode', 'chaveDoXML',
    'gerarCTe', 'validarCTe', 'verificar', 'autorizar', 'gerarAssinado', 'lerRetorno',
    // Contingência (07).
    'gerarEPEC', 'enviarEPEC', 'chaveContingenciaCTe',
    // Eventos de entrega (08).
    'hashEntrega', 'comprovanteEntrega', 'cancelarComprovanteEntrega', 'insucessoEntrega', 'cancelarInsucessoEntrega',
    'gerarEventoComprovanteEntrega', 'gerarEventoCancelamentoComprovante', 'gerarEventoInsucessoEntrega', 'gerarEventoCancelamentoInsucesso',
    // Eventos do emitente (09).
    'registroMultimodal', 'informacoesGTV', 'vincularPagamento', 'cancelarVinculacaoPagamento',
    'gerarEventoRegistroMultimodal', 'gerarEventoGTV', 'gerarEventoVinculacaoPagamento', 'gerarEventoCancelamentoVinculacao',
    // Eventos do tomador (10).
    'prestacaoEmDesacordo', 'cancelarPrestacaoEmDesacordo', 'apropriarCreditoPresumido', 'estornarApropriacaoCreditoPresumido',
    'gerarEventoDesacordo', 'gerarEventoCancelamentoDesacordo', 'gerarEventoApropriacaoCredito', 'gerarEventoEstornoApropriacao',
    // Simplificado (11).
    'gerarCTeSimp', 'validarCTeSimp', 'autorizarSimp', 'gerarAssinadoSimp', 'lerRetornoSimp', 'verificarSimp',
    // Distribuição e cadastro (12).
    'distribuicaoDFe', 'gerarDistribuicaoCTe', 'lerDistribuicaoCTe', 'consultarCadastro', 'gerarConsCad', 'lerCadastro',
    // DACTE e PDF de evento (13 a 15).
    'gerarDACTE', 'desenharDACTE', 'gerarPDFEvento',
  ]);
  assert.ok(!('gerarCTeOS' in cte));
});
