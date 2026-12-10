// NFS-e do Padrão Nacional (DPS 1.01). Entrada `acbrjs/nfse`.
export { url, type Servico } from './servicos.ts';
export { gerarDPS, idDPS } from './gerar.ts';
export { validarDPS, validarEvento } from './xsd.ts';
export { emitir, type ConfigEnvio, type Emissao, type Mensagem } from './emitir.ts';
export { consultar, consultarDPS, consultarEventos, type ConfigConsulta, type ConsultaNFSe, type ConsultaDPS, type EventoNFSe } from './consultar.ts';
export { cancelar, gerarPedidoCancelamento, type PedidoCancelamento, type Cancelamento } from './cancelar.ts';
export type * from './model.ts';
export { distribuicaoDFe, type PedidoDistribuicao, type DocumentoNFSe, type Distribuicao } from './distribuicao.ts';
export { gerarDANFSe, desenharDANFSe, type OpcoesDANFSe } from './danfse.ts';
