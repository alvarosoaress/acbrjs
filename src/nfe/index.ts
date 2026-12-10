// NF-e (modelo 55). Entrada `acbrjs/nfe`.
export type * from './model.ts';
export { gerarNFe, chaveDoXML } from './gerar.ts';
export { validarNFe } from './xsd.ts';
export { statusServico, type Status } from './status.ts';
export { autorizar, lerRetorno, gerarEnviNFe, type ConfigEnvio, type Autorizacao } from './autorizar.ts';
export { verificar } from './avisos.ts';
export { gerarDANFE, type OpcoesDANFE } from './danfe.ts';
export { eventoDaNota, gerarPDFEvento, imprimir, type OpcoesEvento } from './danfeEvento.ts';
export { gerarEvento, enviarEvento, lerRetornoEvento, type DadosEvento, type EnvioEvento, type RetornoEvento } from './evento.ts';
export { consultar, lerConsulta, gerarConsSitNFe, type Consulta } from './consultar.ts';
export { cancelar, gerarCancelamento, type PedidoCancelamento } from './cancelar.ts';
export { inutilizar, gerarInutilizacao, lerRetornoInut, type PedidoInutilizacao, type Inutilizacao } from './inutilizar.ts';
export { cartaCorrecao, gerarCCe, type PedidoCCe } from './cce.ts';
export { enviarEPEC, gerarEPEC, type OpcoesEPEC } from './epec.ts';
export { manifestar, gerarManifestacao, type PedidoManifestacao, type TipoManifestacao } from './manifestar.ts';
export {
  distribuicaoDFe, gerarDistribuicao, lerDistribuicao,
  type PedidoDistribuicao, type Distribuicao, type DocumentoDFe, type ResumoNFe, type ResumoEvento,
} from './distribuicao.ts';
