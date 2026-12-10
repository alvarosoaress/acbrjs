import { validarXSD } from '../comum/xsd.ts';

/** Valida a DPS no XSD do ambiente dela (produção restrita tem pasta própria). Lista vazia = válida. */
export const validarDPS = (xml: string, tpAmb: '1' | '2'): Promise<string[]> =>
  validarXSD(xml, tpAmb === '1' ? 'nfse/DPS_v1.01.xsd' : 'nfse/homologacao/DPS_v1.01.xsd');

/** Valida o pedido de registro de evento (`pedRegEvento`) no XSD do ambiente. */
export const validarEvento = (xml: string, tpAmb: '1' | '2'): Promise<string[]> =>
  validarXSD(xml, tpAmb === '1' ? 'nfse/pedRegEvento_v1.01.xsd' : 'nfse/homologacao/pedRegEvento_v1.01.xsd');
