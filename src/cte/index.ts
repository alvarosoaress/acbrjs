// Família CT-e: entrada `acbrjs/cte`. O modelo 57 entra a partir da parte 02; o CT-e OS está em `acbrjs/cteos`.
export { adicionarQRCode, chaveDoXML } from './qrcode.ts';
export { consultar, type Consulta } from './consultar.ts';
export { cancelar, type Cancelamento, type PedidoCancelamento } from './cancelar.ts';
export { cartaCorrecao, gerarEventoCCe, type Correcao, type PedidoCCe } from './cce.ts';
export { statusServico, type Status } from './status.ts';
export type { RetornoEvento } from './evento.ts';
