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

const XSD_DO_EVENTO: Record<string, string> = {
  '110111': 'evCancMDFe', '110112': 'evEncMDFe', '110114': 'evIncCondutorMDFe', '110115': 'evInclusaoDFeMDFe',
  '110116': 'evPagtoOperMDFe', '110117': 'evConfirmaServMDFe', '110118': 'evAlteracaoPagtoServMDFe',
};

/** Valida o `eventoMDFe` assinado e o filho de `detEvento` no XSD do `tpEvento`. */
export async function validarEventoMDFe(xml: string): Promise<string[]> {
  const tpEvento = xml.match(/<tpEvento>(\d+)<\/tpEvento>/)?.[1] ?? '';
  const arquivo = XSD_DO_EVENTO[tpEvento];
  if (!arquivo) return [`Evento desconhecido: ${tpEvento}`];
  const erros = await validarXSD(xml, 'mdfe/eventoMDFe_v3.00.xsd');
  const interno = xml.match(/<detEvento[^>]*>([\s\S]*)<\/detEvento>/)?.[1];
  if (!interno) return [...erros, 'detEvento vazio'];
  return [...erros, ...(await validarXSD(interno.replace(/^<\w+/, `$& xmlns="http://www.portalfiscal.inf.br/mdfe"`), `mdfe/${arquivo}_v3.00.xsd`))];
}
