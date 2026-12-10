import { validarXSD } from '../comum/xsd.ts';

/** Valida a NF-e assinada (o XSD exige a `Signature`). Lista vazia = válida. */
export const validarNFe = (xml: string): Promise<string[]> => validarXSD(xml, 'nfe/nfe_v4.00.xsd');
