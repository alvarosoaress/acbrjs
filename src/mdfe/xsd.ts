import { validarXSD } from '../comum/xsd.ts';

const XSD_DO_MODAL: Record<string, string> = {
  rodo: 'mdfeModalRodoviario', aereo: 'mdfeModalAereo', aquav: 'mdfeModalAquaviario', ferrov: 'mdfeModalFerroviario',
};

/** Valida o `<infModal>` do XML no XSD do modal, que o XSD principal não verifica (`xs:any`). */
export async function validarInfModal(xml: string): Promise<string[]> {
  const interno = xml.match(/<infModal[^>]*>([\s\S]*)<\/infModal>/)?.[1];
  const nome = interno?.match(/^<(\w+)/)?.[1];
  if (!interno || !nome) return [];
  const arquivo = XSD_DO_MODAL[nome];
  if (!arquivo) return [`Modal desconhecido: ${nome}`];
  return validarXSD(interno.replace(/^<\w+/, `$& xmlns="http://www.portalfiscal.inf.br/mdfe"`), `mdfe/${arquivo}_v3.00.xsd`);
}

/** Valida o MDF-e assinado e o modal. */
export async function validarMDFe(xml: string): Promise<string[]> {
  return [...(await validarXSD(xml, 'mdfe/mdfe_v3.00.xsd')), ...(await validarInfModal(xml))];
}
