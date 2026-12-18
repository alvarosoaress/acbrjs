// infDoc do MDF-e: documentos por município de descarga (ACBrMDFe.XmlWriter.pas:1554-2423).
import { ErroDFe } from '../comum/erros.ts';
import { grupo, tag } from '../comum/xml.ts';
import { limite, OB, OB4, V3 } from './grupos.ts';
import type { Ide, InfCTe, InfDoc, InfMDFeTransp, InfNFe, Peri, UnidCarga, UnidTransp } from './model.ts';

const lacres = (nome: string, l: string[] | undefined) => (l ?? []).map((n) => grupo(nome, [tag('nLacre', n, OB)]));

function gerarUnidCarga(u: UnidCarga[] | undefined): string[] {
  return (u ?? []).map((c) => grupo('infUnidCarga', [
    tag('tpUnidCarga', c.tpUnidCarga, OB),
    tag('idUnidCarga', c.idUnidCarga, OB),
    ...lacres('lacUnidCarga', c.lacUnidCarga),
    tag('qtdRat', c.qtdRat, V3),
  ]));
}

export function gerarUnidTransp(u: UnidTransp[] | undefined): string {
  return (u ?? []).map((t) => grupo('infUnidTransp', [
    tag('tpUnidTransp', t.tpUnidTransp, OB),
    tag('idUnidTransp', t.idUnidTransp, OB),
    ...lacres('lacUnidTransp', t.lacUnidTransp),
    ...gerarUnidCarga(t.infUnidCarga),
    tag('qtdRat', t.qtdRat, V3),
  ])).join('');
}

export function gerarPeri(p: Peri[] | undefined): string {
  return (p ?? []).map((x) => grupo('peri', [
    tag('nONU', x.nONU, OB),
    tag('xNomeAE', x.xNomeAE),
    tag('xClaRisco', x.xClaRisco),
    tag('grEmb', x.grEmb),
    tag('qTotProd', x.qTotProd, OB),
    tag('qVolTipo', x.qVolTipo),
  ])).join('');
}

function gerarInfCTe(c: InfCTe, modal: Ide['modal']): string {
  const parcial = c.indPrestacaoParcial === '1';
  const chaves = c.infNFePrestParcial ?? [];
  if (parcial !== chaves.length > 0) {
    throw new ErroDFe('validacao', 'indPrestacaoParcial e infNFePrestParcial andam juntos: informe os dois ou nenhum');
  }
  const e = c.infEntregaParcial;
  return grupo('infCTe', [
    tag('chCTe', c.chCTe, OB),
    tag('SegCodBarra', c.SegCodBarra),
    c.indReentrega === '1' && tag('indReentrega', '1'),
    gerarUnidTransp(c.infUnidTransp),
    gerarPeri(c.peri),
    modal === '2' && !!e && (e.qtdTotal !== 0 || e.qtdParcial !== 0) && grupo('infEntregaParcial', [tag('qtdTotal', e.qtdTotal, OB4), tag('qtdParcial', e.qtdParcial, OB4)]),
    parcial && tag('indPrestacaoParcial', '1'),
    ...chaves.map((k) => grupo('infNFePrestParcial', [tag('chNFe', k, OB)])),
  ]);
}

const gerarInfNFe = (n: InfNFe) => grupo('infNFe', [
  tag('chNFe', n.chNFe, OB),
  tag('SegCodBarra', n.SegCodBarra),
  n.indReentrega === '1' && tag('indReentrega', '1'),
  gerarUnidTransp(n.infUnidTransp),
  gerarPeri(n.peri),
]);

const gerarInfMDFeTransp = (t: InfMDFeTransp) => grupo('infMDFeTransp', [
  tag('chMDFe', t.chMDFe, OB),
  t.indReentrega === '1' && tag('indReentrega', '1'),
  gerarUnidTransp(t.infUnidTransp),
  gerarPeri(t.peri),
]);

/**
 * `infCTe` só com `tpEmit` 1, `infNFe` só com 2 e 3, e só sem `indCarregaPosterior`; `infMDFeTransp` só no modal 3.
 * A lista que não cabe é descartada em silêncio, como o ACBr.
 */
export function gerarInfDoc(d: InfDoc, ide: Pick<Ide, 'tpEmit' | 'modal' | 'indCarregaPosterior'>): string {
  limite('infMunDescarga', d.infMunDescarga, 1, 1000);
  const comDocs = ide.indCarregaPosterior !== '1';
  return grupo('infDoc', d.infMunDescarga.map((m) => {
    const cte = comDocs && ide.tpEmit === '1' ? m.infCTe : undefined;
    const nfe = comDocs && ide.tpEmit !== '1' ? m.infNFe : undefined;
    const transp = ide.modal === '3' ? m.infMDFeTransp : undefined;
    limite('infCTe', cte, 0, 20000);
    limite('infNFe', nfe, 0, 20000);
    limite('infMDFeTransp', transp, 0, 20000);
    return grupo('infMunDescarga', [
      tag('cMunDescarga', m.cMunDescarga, OB),
      tag('xMunDescarga', m.xMunDescarga, OB),
      ...(cte ?? []).map((c) => gerarInfCTe(c, ide.modal)),
      ...(nfe ?? []).map(gerarInfNFe),
      ...(transp ?? []).map(gerarInfMDFeTransp),
    ]);
  }));
}
