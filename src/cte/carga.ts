// infCTeNorm do CT-e modelo 57: carga, documentos, documentos anteriores, cobrança e CT-e substituto.
// Ordem de ACBrCTe.XmlWriter.pas (Gerar_InfCTeNorm :1729) e do XSD (infCTeNorm, cteTiposBasico_v4.00.xsd:4239).
import type {
  CTe, DocAnt, InfCarga, InfCteSub, InfCTeNorm, InfDoc, UnidCarga, UnidTransp, VeicNovo,
} from './model.ts';
import type { Cobr } from './tipos.ts';
import { grupo, tag } from '../comum/xml.ts';
import { ErroDFe } from '../comum/erros.ts';
import { doc, ie, OB, OB2, V2 } from './grupos.ts';
import { gerarInfModal } from './modais.ts';

const Q3 = { casas: 3 };
const lacres = (nome: string, l: string[] | undefined) => (l ?? []).map((n) => grupo(nome, [tag('nLacre', n, OB)]));

export function gerarInfCarga(c: InfCarga): string {
  return grupo('infCarga', [
    // O ACBr exige vCarga; o XSD o aceita ausente. Informado, sai mesmo com 0.
    tag('vCarga', c.vCarga, { casas: 2, obrigatorio: c.vCarga !== undefined }),
    tag('proPred', c.proPred, OB),
    tag('xOutCat', c.xOutCat),
    ...c.infQ.map((q) => grupo('infQ', [tag('cUnid', q.cUnid, OB), tag('tpMed', q.tpMed, OB), tag('qCarga', q.qCarga, { obrigatorio: true, casas: 4 })])),
    tag('vCargaAverb', c.vCargaAverb, V2),
  ]);
}

const unidCarga = (u: UnidCarga) => grupo('infUnidCarga', [
  tag('tpUnidCarga', u.tpUnidCarga, OB), tag('idUnidCarga', u.idUnidCarga, OB), ...lacres('lacUnidCarga', u.lacUnidCarga), tag('qtdRat', u.qtdRat, Q3),
]);

export const gerarInfUnidCarga = (l: UnidCarga[] | undefined) => (l ?? []).map(unidCarga).join('');

export const gerarInfUnidTransp = (l: UnidTransp[] | undefined) => (l ?? []).map((u) => grupo('infUnidTransp', [
  tag('tpUnidTransp', u.tpUnidTransp, OB), tag('idUnidTransp', u.idUnidTransp, OB), ...lacres('lacUnidTransp', u.lacUnidTransp),
  gerarInfUnidCarga(u.infUnidCarga), tag('qtdRat', u.qtdRat, Q3),
])).join('');

/** O XSD aceita infUnidCarga ou infUnidTransp em cada documento; o ACBr gera os dois. */
function unidades(u: { infUnidCarga?: UnidCarga[]; infUnidTransp?: UnidTransp[] }): string[] {
  if (u.infUnidCarga?.length && u.infUnidTransp?.length) {
    throw new ErroDFe('validacao', 'infDoc: informe infUnidCarga ou infUnidTransp, não os dois no mesmo documento');
  }
  return [gerarInfUnidCarga(u.infUnidCarga), gerarInfUnidTransp(u.infUnidTransp)];
}

export function gerarInfDoc(d: InfDoc | undefined): string {
  if (!d) return '';
  if ([d.infNF, d.infNFe, d.infOutros, d.infDCe].filter((l) => l?.length).length > 1) {
    throw new ErroDFe('validacao', 'infDoc aceita só uma das listas: infNF, infNFe, infOutros ou infDCe');
  }
  return grupo('infDoc', [
    ...(d.infNF ?? []).map((n) => grupo('infNF', [
      tag('nRoma', n.nRoma), tag('nPed', n.nPed), tag('mod', n.mod, OB), tag('serie', n.serie, OB), tag('nDoc', n.nDoc, OB), tag('dEmi', n.dEmi, OB),
      tag('vBC', n.vBC, OB2), tag('vICMS', n.vICMS, OB2), tag('vBCST', n.vBCST, OB2), tag('vST', n.vST, OB2), tag('vProd', n.vProd, OB2), tag('vNF', n.vNF, OB2),
      tag('nCFOP', n.nCFOP, OB), tag('nPeso', n.nPeso, Q3), tag('PIN', n.PIN), tag('dPrev', n.dPrev), ...unidades(n),
    ])),
    ...(d.infNFe ?? []).map((n) => grupo('infNFe', [tag('chave', n.chave, OB), tag('PIN', n.PIN), tag('dPrev', n.dPrev), ...unidades(n)])),
    ...(d.infOutros ?? []).map((n) => grupo('infOutros', [
      tag('tpDoc', n.tpDoc, OB), tag('descOutros', n.descOutros), tag('nDoc', n.nDoc), tag('dEmi', n.dEmi), tag('vDocFisc', n.vDocFisc, V2),
      tag('dPrev', n.dPrev), ...unidades(n),
    ])),
    ...(d.infDCe ?? []).map((ch) => grupo('infDCe', [tag('chave', ch, OB)])),
  ]);
}

export const gerarDocAnt = (l: DocAnt[] | undefined) => grupo('docAnt', (l ?? []).map((d) => {
  // O XSD pede IE e UF juntas ou nenhuma; o ACBr sempre gera a UF e omite a IE vazia.
  if (!!d.IE !== !!d.UF) throw new ErroDFe('validacao', 'docAnt: IE e UF devem vir juntas');
  if (d.idDocAnt.length > 2) throw new ErroDFe('validacao', 'docAnt: idDocAnt aceita no máximo 2');
  return grupo('emiDocAnt', [
    doc(d), d.IE && ie(d.IE), tag('UF', d.UF), tag('xNome', d.xNome, OB),
    ...d.idDocAnt.map((i) => {
      // O XSD aceita idDocAntPap ou idDocAntEle; o ACBr gera os dois.
      if (i.idDocAntPap?.length && i.idDocAntEle?.length) throw new ErroDFe('validacao', 'idDocAnt: informe idDocAntPap ou idDocAntEle, não os dois');
      return grupo('idDocAnt', [
        ...(i.idDocAntPap ?? []).map((p) => grupo('idDocAntPap', [
          tag('tpDoc', p.tpDoc, OB), tag('serie', p.serie, OB), tag('subser', p.subser), tag('nDoc', p.nDoc, OB), tag('dEmi', p.dEmi, OB),
        ])),
        ...(i.idDocAntEle ?? []).map((ch) => grupo('idDocAntEle', [tag('chCTe', ch, OB)])),
      ]);
    }),
  ]);
}));

export const gerarVeicNovos = (l: VeicNovo[] | undefined) => (l ?? []).map((v) => grupo('veicNovos', [
  tag('chassi', v.chassi, OB), tag('cCor', v.cCor, OB), tag('xCor', v.xCor, OB), tag('cMod', v.cMod, OB), tag('vUnit', v.vUnit, OB2), tag('vFrete', v.vFrete, OB2),
])).join('');

export const gerarCobr = (c: Cobr | undefined) => c ? grupo('cobr', [
  c.fat && grupo('fat', [tag('nFat', c.fat.nFat), tag('vOrig', c.fat.vOrig, V2), tag('vDesc', c.fat.vDesc, V2), tag('vLiq', c.fat.vLiq, V2)]),
  ...(c.dup ?? []).map((d) => grupo('dup', [tag('nDup', d.nDup), tag('dVenc', d.dVenc), tag('vDup', d.vDup, V2)])),
]) : '';

/** Só com tpCTe 3; nos outros é ignorado. */
export const gerarInfCteSub = (s: InfCteSub | undefined, tpCTe: string) => tpCTe === '3'
  ? grupo('infCteSub', [tag('chCte', s?.chCte, OB), tag('indAlteraToma', s?.indAlteraToma)])
  : '';

export function gerarInfCTeNorm(n: InfCTeNorm, cte: Pick<CTe, 'ide'>): string {
  const { ide } = cte;
  return grupo('infCTeNorm', [
    gerarInfCarga(n.infCarga),
    // tpServ 3 (redespacho intermediário) e 4 (vinculado a multimodal) não levam infDoc.
    ide.tpServ !== '3' && ide.tpServ !== '4' && gerarInfDoc(n.infDoc),
    gerarDocAnt(n.docAnt),
    gerarInfModal(n.infModal, ide.modal),
    gerarVeicNovos(n.veicNovos),
    gerarCobr(n.cobr),
    gerarInfCteSub(n.infCteSub, ide.tpCTe),
    n.infGlobalizado && grupo('infGlobalizado', [tag('xObs', n.infGlobalizado.xObs)]),
    n.infServVinc && grupo('infServVinc', n.infServVinc.map((ch) => grupo('infCTeMultimodal', [tag('chCTeMultimodal', ch, OB)]))),
  ]);
}
