// Família CT-e: entrada `acbrjs/cte`: tipos do modelo 57 e serviços da família. O CT-e OS está em `acbrjs/cteos`.
export { adicionarQRCode, chaveDoXML } from './qrcode.ts';
export { autorizar, gerarAssinado, lerRetorno, type Autorizacao, type ConfigEnvio } from './autorizar.ts';
export { gerarCTe } from './gerar.ts';
export { validarCTe } from './xsd.ts';
export { verificar } from './avisos.ts';
export { consultar, type Consulta } from './consultar.ts';
export { cancelar, type Cancelamento, type PedidoCancelamento } from './cancelar.ts';
export { cartaCorrecao, gerarEventoCCe, type Correcao, type PedidoCCe } from './cce.ts';
export { statusServico, type Status } from './status.ts';
export { gerarEPEC, enviarEPEC, type OpcoesEPEC } from './epec.ts';
export { chaveContingenciaCTe } from './contingencia.ts';
export { gerarDACTE, desenharDACTE, type OpcoesDACTE } from './dacte.ts';
export type { RetornoEvento, PedidoEvento } from './evento.ts';
export {
  hashEntrega, comprovanteEntrega, cancelarComprovanteEntrega, insucessoEntrega, cancelarInsucessoEntrega,
  gerarEventoComprovanteEntrega, gerarEventoCancelamentoComprovante, gerarEventoInsucessoEntrega, gerarEventoCancelamentoInsucesso,
  type PedidoComprovanteEntrega, type PedidoCancelamentoComprovante, type PedidoInsucessoEntrega, type PedidoCancelamentoInsucesso,
} from './entrega.ts';
export {
  registroMultimodal, informacoesGTV, vincularPagamento, cancelarVinculacaoPagamento,
  gerarEventoRegistroMultimodal, gerarEventoGTV, gerarEventoVinculacaoPagamento, gerarEventoCancelamentoVinculacao,
  type PedidoRegistroMultimodal, type PedidoGTV, type PedidoVinculacaoPagamento, type PedidoCancelamentoVinculacao, type InfGTV, type ParteGTV,
} from './eventosEmitente.ts';
export {
  prestacaoEmDesacordo, cancelarPrestacaoEmDesacordo, apropriarCreditoPresumido, estornarApropriacaoCreditoPresumido,
  gerarEventoDesacordo, gerarEventoCancelamentoDesacordo, gerarEventoApropriacaoCredito, gerarEventoEstornoApropriacao,
  type PedidoEventoTomador, type PedidoDesacordo, type PedidoCancelamentoDesacordo, type PedidoApropriacaoCredito,
  type PedidoEstornoApropriacao, type GrupoCredito,
} from './eventosTomador.ts';
export { gerarCTeSimp } from './simp/gerar.ts';
export { validarCTeSimp } from './simp/xsd.ts';
export { autorizarSimp, gerarAssinadoSimp, lerRetornoSimp, verificarSimp } from './simp/autorizar.ts';
export {
  distribuicaoDFe, gerarDistribuicaoCTe, lerDistribuicaoCTe,
  type PedidoDistribuicaoCTe, type DistribuicaoCTe, type DocumentoCTe, type ResumoCTe, type ResumoEventoCTe,
} from './distribuicao.ts';
export { consultarCadastro, gerarConsCad, lerCadastro, type PedidoCadastro, type Cadastro, type InfCad } from './cadastro.ts';
export type * from './model.ts';
export type * from './simp/model.ts';
export { gerarPDFEvento, type OpcoesPDFEvento } from './pdfEvento.ts';
