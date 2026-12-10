import { validarXSD } from '../comum/xsd.ts';

/** Valida o BP-e TM assinado (o XSD exige a `Signature`). Lista vazia = válido. */
export const validarBPeTM = (xml: string): Promise<string[]> => validarXSD(xml, 'bpe/bpeTM_v1.00.xsd');
