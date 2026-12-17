import { validarXSD } from '../comum/xsd.ts';

const XSD_DO_MODAL: Record<string, string> = {
  rodo: 'cteModalRodoviario', aereo: 'cteModalAereo', aquav: 'cteModalAquaviario',
  ferrov: 'cteModalFerroviario', duto: 'cteModalDutoviario', multimodal: 'cteMultiModal',
};

/** Valida o `<infModal>` do XML no XSD do modal, que o XSD principal não verifica (`xs:any`). */
export async function validarInfModal(xml: string): Promise<string[]> {
  const interno = xml.match(/<infModal[^>]*>([\s\S]*)<\/infModal>/)?.[1];
  const nome = interno?.match(/^<(\w+)/)?.[1];
  if (!interno || !nome) return [];
  const arquivo = XSD_DO_MODAL[nome];
  if (!arquivo) return [`Modal desconhecido: ${nome}`];
  return validarXSD(interno.replace(/^<\w+/, `$& xmlns="http://www.portalfiscal.inf.br/cte"`), `cte/${arquivo}_v4.00.xsd`);
}

/** Valida o CT-e assinado e o modal. */
export async function validarCTe(xml: string): Promise<string[]> {
  return [...(await validarXSD(xml, 'cte/cte_v4.00.xsd')), ...(await validarInfModal(xml))];
}
