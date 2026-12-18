// De seg a infRespTec do MDF-e (ACBrMDFe.XmlWriter.pas:2572-2812).
import { ErroDFe } from '../comum/erros.ts';
import { grupo, tag } from '../comum/xml.ts';
import { gerarInfDoc } from './documentos.ts';
import { alfanum, doc, OB, OB2, OB4, OB6 } from './grupos.ts';
import type { Documento, Ide, InfAdic, InfRespTec, LocalLotacao, MDFe, ProdPred, Seg, Tot } from './model.ts';

/** `infSeg` é obrigatório com `tpEmit` 1 e 3 (o writer cria o grupo sempre): sem ele, lança. */
export function gerarSeg(s: Seg[] | undefined, tpEmit: Ide['tpEmit']): string {
  return (s ?? []).map((x) => {
    if (!x.infSeg && tpEmit !== '2') throw new ErroDFe('validacao', `seg: infSeg é obrigatório com tpEmit ${tpEmit}`);
    return grupo('seg', [
      grupo('infResp', [tag('respSeg', x.infResp.respSeg, OB), x.infResp.respSeg === '2' && (x.infResp.CNPJ || x.infResp.CPF) && doc(x.infResp)]),
      x.infSeg && grupo('infSeg', [tag('xSeg', x.infSeg.xSeg, OB), tag('CNPJ', alfanum(x.infSeg.CNPJ), OB)]),
      tag('nApol', x.nApol),
      ...(x.nAver ?? []).map((n) => tag('nAver', n, OB)),
    ]);
  }).join('');
}

const local = (nome: string, l: LocalLotacao) => grupo(nome, 'CEP' in l
  ? [tag('CEP', l.CEP.replace(/\D/g, ''), OB)]
  : [tag('latitude', l.latitude, OB6), tag('longitude', l.longitude, OB6)]);

export function gerarProdPred(p: ProdPred | undefined): string {
  if (!p) return '';
  return grupo('prodPred', [
    tag('tpCarga', p.tpCarga, OB),
    tag('xProd', p.xProd, OB),
    tag('cEAN', p.cEAN),
    tag('NCM', p.NCM),
    p.infLotacao && grupo('infLotacao', [local('infLocalCarrega', p.infLotacao.infLocalCarrega), local('infLocalDescarrega', p.infLotacao.infLocalDescarrega)]),
  ]);
}

export const gerarTot = (t: Tot): string => grupo('tot', [
  tag('qCTe', t.qCTe),
  tag('qNFe', t.qNFe),
  tag('qMDFe', t.qMDFe),
  tag('vCarga', t.vCarga, OB2),
  tag('cUnid', t.cUnid, OB),
  tag('qCarga', t.qCarga, OB4),
]);

export const gerarLacres = (l: string[] | undefined): string => (l ?? []).map((n) => grupo('lacres', [tag('nLacre', n, OB)])).join('');

export function gerarAutXML(a: Documento[] | undefined): string {
  if ((a?.length ?? 0) > 10) throw new ErroDFe('validacao', `autXML: até 10 itens; tem ${a!.length}`);
  return (a ?? []).map((d) => grupo('autXML', [doc(d)])).join('');
}

export const gerarInfAdic = (i: InfAdic | undefined): string => grupo('infAdic', [tag('infAdFisco', i?.infAdFisco), tag('infCpl', i?.infCpl)]);

export const gerarInfRespTec = (r: InfRespTec | undefined): string => !r ? '' : grupo('infRespTec', [
  tag('CNPJ', alfanum(r.CNPJ), OB),
  tag('xContato', r.xContato, OB),
  tag('email', r.email, OB),
  tag('fone', r.fone, OB),
]);

/** De `<infDoc>` a `</infRespTec>`. */
export const gerarCorpo = (m: MDFe): string =>
  gerarInfDoc(m.infDoc, m.ide) +
  gerarSeg(m.seg, m.ide.tpEmit) +
  gerarProdPred(m.prodPred) +
  gerarTot(m.tot) +
  gerarLacres(m.lacres) +
  gerarAutXML(m.autXML) +
  gerarInfAdic(m.infAdic) +
  gerarInfRespTec(m.infRespTec);
