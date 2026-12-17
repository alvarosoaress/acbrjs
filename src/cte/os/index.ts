// CT-e OS (modelo 67): entrada `acbrjs/cteos`.
export type * from './model.ts';
export type * from '../tipos.ts';
export { gerarCTeOS } from './gerar.ts';
export { adicionarQRCode, chaveDoXML } from '../qrcode.ts';
export { autorizar, gerarAssinado, type Autorizacao, type ConfigEnvio } from './autorizar.ts';
export { consultar, type Consulta } from '../consultar.ts';
export { cancelar, type Cancelamento, type PedidoCancelamento } from '../cancelar.ts';
export { cartaCorrecao, gerarEventoCCe, type Correcao, type PedidoCCe } from '../cce.ts';
export { statusServico, type Status } from '../status.ts';
export { verificar } from './avisos.ts';
export { validarCTeOS } from './xsd.ts';
export { gerarDACTE, type OpcoesDACTE } from './dacte.ts';
