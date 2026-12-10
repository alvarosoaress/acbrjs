// Comum a todos os documentos.
export { lerCertificado, type Certificado } from './comum/certificado.ts';
export { assinar } from './comum/assinar.ts';
export { validarXSD } from './comum/xsd.ts';
export { ErroDFe, ErroDFe as ErroCTe, type TipoErro } from './comum/erros.ts';
export { lerTag } from './comum/xml.ts';
export { codigoDaUF, dataHoraUF, ufDoCodigo, type UF } from './comum/util.ts';

// Cada documento novo ganha só o subcaminho (`acbrjs/nfe`): os nomes dos serviços se repetem.
export * from './cte/index.ts';
