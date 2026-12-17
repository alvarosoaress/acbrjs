// XML do CT-e 57 para os testes do DACTE: o REF (rodoviário) com outro modal, tipo ou fluxo.
import { REF, ref } from './apoio.ts';

const CODIGOS = { Rodoviario: '01', Aereo: '02', Aquaviario: '03', Ferroviario: '04', Dutoviario: '05', Multimodal: '06' };
const INF_MODAL = /<infModal[\s\S]*?<\/infModal>/;

/** Chave fictícia do CT-e substituído (emitente 11222333000181, nCT 2). */
export const CHAVE_SUBSTITUIDA = '35240111222333000181570010000000021000000020';

/** O `REF` com o `infModal` do fragmento `XMLModal<nome>_CTe_400` do ACBr e o código do modal no `ide`. */
export const comModal = (nome: keyof typeof CODIGOS): string => REF
  .replace('<modal>01</modal>', `<modal>${CODIGOS[nome]}</modal>`)
  .replace(INF_MODAL, ref(`XMLModal${nome}_CTe_400`).match(INF_MODAL)![0]);

/** `'3'`: substituto com `infCteSub`; `'1'`: complementar com os `infCteComp` do `XMLCompleto_CTe_Comp_400`. */
export function comTipo(xml: string, tpCTe: '1' | '3'): string {
  const tipo = xml.replace(/<tpCTe>\d<\/tpCTe>/, `<tpCTe>${tpCTe}</tpCTe>`);
  if (tpCTe === '3') return tipo.replace('</infCTeNorm>', `<infCteSub><chCte>${CHAVE_SUBSTITUIDA}</chCte></infCteSub></infCTeNorm>`);
  const comp = ref('XMLCompleto_CTe_Comp_400').match(/<infCteComp>.*<\/infCteComp>/)![0];
  return tipo.replace(/<infCTeNorm>.*<\/infCTeNorm>/, comp);
}

/** `compl/fluxo` com origem, duas passagens e destino, antes de `<Entrega>`. */
export const comFluxo = (xml: string): string => xml.replace('<Entrega>',
  '<fluxo><xOrig>GRU</xOrig><pass><xPass>BSB</xPass></pass><pass><xPass>CNF</xPass></pass><xDest>SSA</xDest></fluxo><Entrega>');
