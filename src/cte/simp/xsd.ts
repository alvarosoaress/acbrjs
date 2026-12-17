import { validarXSD } from '../../comum/xsd.ts';
import { validarInfModal } from '../xsd.ts';

/** Valida o CT-e Simplificado assinado e o modal (o XSD principal o trata como `any`). */
export async function validarCTeSimp(xml: string): Promise<string[]> {
  return [...(await validarXSD(xml, 'cte/cteSimp_v4.00.xsd')), ...(await validarInfModal(xml))];
}
