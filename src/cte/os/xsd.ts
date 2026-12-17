import { validarXSD } from '../../comum/xsd.ts';

/** Valida o CT-e OS assinado e o rodoOS, que o XSD principal não verifica. */
export async function validarCTeOS(xml: string): Promise<string[]> {
  const erros = await validarXSD(xml, 'cte/cteOS_v4.00.xsd');
  const rodoOS = xml.match(/<rodoOS>.*<\/rodoOS>/)?.[0];
  if (rodoOS) {
    const doc = rodoOS.replace('<rodoOS>', '<rodoOS xmlns="http://www.portalfiscal.inf.br/cte">');
    erros.push(...(await validarXSD(doc, 'cte/cteModalRodoviarioOS_v4.00.xsd')));
  }
  return erros;
}
