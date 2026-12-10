// BP-e TM (modelo 63). Entrada `acbrjs/bpe`.
export type * from './model.ts';
export { gerarBPeTM, chaveDoXML } from './gerar.ts';
export { validarBPeTM } from './xsd.ts';
export { statusServico, type Status } from './status.ts';
export { autorizarTM, lerRetorno, type Autorizacao, type ConfigEnvio } from './autorizar.ts';
export { consultar, lerConsulta, type Consulta } from './consultar.ts';
export { cancelar, gerarEventoCancelamento, lerRetornoEvento, type Cancelamento, type PedidoCancelamento } from './cancelar.ts';
export { gerarDABPeTM, montarDados as montarDadosDABPe, type OpcoesDABPe, type CancelamentoDABPe } from './dabpe.ts';
