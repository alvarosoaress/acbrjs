// Alertas que não impedem o envio (o wAlerta do ACBr). A SEFAZ decide se rejeita.
import { chaveValida, cnpjValido, cpfValido, municipioValido } from '../comum/validadores.ts';
import { dec } from '../comum/util.ts';
import type { NFe } from './model.ts';

/** Avisos sobre a NF-e: CNPJ/CPF, município, chaves referenciadas e soma dos itens contra o vProd do total. Lista vazia: nada a avisar. A IE não é conferida. */
export function verificar(nfe: NFe): string[] {
  const avisos: string[] = [];
  const mun = (campo: string, v: string | undefined) => v && !municipioValido(v) && avisos.push(`${campo} inválido: ${v}`);
  const ch = (campo: string, v: string | undefined) => v && !chaveValida(v) && avisos.push(`${campo} inválida: ${v}`);
  // Até 11 caracteres é CPF; acima disso, CNPJ (mesma regra do gerador).
  const doc = (campo: string, v: string | undefined) => {
    const d = v?.replace(/[^0-9A-Za-z]/g, '');
    if (!d) return;
    if (d.length <= 11 ? !cpfValido(d) : !cnpjValido(d)) avisos.push(`${campo} inválido: ${v}`);
  };
  const { ide, emit, dest } = nfe;
  const destNoBrasil = !dest.enderDest.cPais || dest.enderDest.cPais === '1058';

  mun('ide/cMunFG', ide.cMunFG);
  mun('ide/cMunFGIBS', ide.cMunFGIBS);
  mun('emit/enderEmit/cMun', emit.enderEmit.cMun);
  if (destNoBrasil) mun('dest/enderDest/cMun', dest.enderDest.cMun);
  mun('retirada/cMun', nfe.retirada?.cMun);
  mun('entrega/cMun', nfe.entrega?.cMun);
  mun('transp/retTransp/cMunFG', nfe.transp.retTransp?.cMunFG);

  doc('emit/CNPJCPF', emit.CNPJCPF);
  if (destNoBrasil) doc('dest/CNPJCPF', dest.CNPJCPF);
  doc('retirada/CNPJCPF', nfe.retirada?.CNPJCPF);
  doc('entrega/CNPJCPF', nfe.entrega?.CNPJCPF);
  nfe.autXML?.forEach((a, i) => doc(`autXML[${i}]`, a.CNPJCPF));
  doc('transp/transporta/CNPJCPF', nfe.transp.transporta?.CNPJCPF);
  doc('infIntermed/CNPJ', nfe.infIntermed?.CNPJ);
  doc('infRespTec/CNPJ', nfe.infRespTec?.CNPJ);

  ide.NFref?.forEach((r, i) => {
    if ('refNFe' in r) ch(`NFref[${i}]/refNFe`, r.refNFe);
    if ('refNFeSig' in r) ch(`NFref[${i}]/refNFeSig`, r.refNFeSig);
    if ('refCTe' in r) ch(`NFref[${i}]/refCTe`, r.refCTe);
  });
  nfe.det.forEach((d, n) => {
    d.DFeReferenciado?.forEach((r, i) => ch(`det[${n}]/DFeReferenciado[${i}]/chaveAcesso`, r.chaveAcesso));
    d.gPagAntecipado?.forEach((c, i) => ch(`det[${n}]/gPagAntecipado[${i}]`, c));
  });

  // Só os itens com indTot 1 compõem o vProd do total.
  const soma = dec(nfe.det.reduce((s, d) => s + (d.prod.indTot === '1' ? d.prod.vProd : 0), 0));
  const vProd = dec(nfe.total.ICMSTot.vProd);
  if (soma !== vProd) avisos.push(`total/ICMSTot/vProd ${vProd} difere da soma dos itens ${soma}`);
  return avisos;
}
