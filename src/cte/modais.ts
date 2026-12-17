// infModal do CT-e modelo 57: o XML do modal dentro de `<infModal versaoModal="4.00">`. 
import type { InfModal, Ide, Rodo, Aereo, Aquav, Ferrov, Duto, Multimodal } from './model.ts';
import { grupo, tag } from '../comum/xml.ts';
import { ErroDFe } from '../comum/erros.ts';
import { alfanum, digitos, ie, OB, OB2, V2 } from './grupos.ts';

const CHAVE_DO_MODAL = { rodo: '01', aereo: '02', aquav: '03', ferrov: '04', duto: '05', multimodal: '06' } as const;

export const gerarRodo = (r: Rodo) => grupo('rodo', [
  tag('RNTRC', r.RNTRC.trim() === 'ISENTO' ? 'ISENTO' : digitos(r.RNTRC), OB),
  ...(r.occ ?? []).map((o) => grupo('occ', [
    tag('serie', o.serie), tag('nOcc', o.nOcc, OB), tag('dEmi', o.dEmi, OB),
    grupo('emiOcc', [
      tag('CNPJ', alfanum(o.emiOcc.CNPJ), OB), tag('cInt', o.emiOcc.cInt), ie(o.emiOcc.IE), tag('UF', o.emiOcc.UF, OB), tag('fone', digitos(o.emiOcc.fone)),
    ]),
  ])),
]);

export const gerarAereo = (a: Aereo) => {
  if (!a.natCarga.xDime && !a.natCarga.cInfManu?.length) throw new ErroDFe('validacao', 'aereo/natCarga: informe xDime ou cInfManu');
  return grupo('aereo', [
    tag('nMinu', digitos(a.nMinu)), tag('nOCA', digitos(a.nOCA)), tag('dPrevAereo', a.dPrevAereo, OB),
    grupo('natCarga', [tag('xDime', a.natCarga.xDime), ...(a.natCarga.cInfManu ?? []).map((c) => tag('cInfManu', c))]),
    grupo('tarifa', [tag('CL', a.tarifa.CL, OB), tag('cTar', a.tarifa.cTar), tag('vTar', a.tarifa.vTar, OB2)]),
    ...(a.peri ?? []).map((p) => grupo('peri', [
      tag('nONU', p.nONU, OB), tag('qTotEmb', p.qTotEmb, OB),
      grupo('infTotAP', [tag('qTotProd', p.infTotAP.qTotProd, OB), tag('uniAP', p.infTotAP.uniAP, OB)]),
    ])),
  ]);
};

export const gerarAquav = (a: Aquav) => grupo('aquav', [
  tag('vPrest', a.vPrest, OB2), tag('vAFRMM', a.vAFRMM, OB2), tag('xNavio', a.xNavio, OB),
  ...(a.balsa ?? []).map((b) => grupo('balsa', [tag('xBalsa', b.xBalsa, OB)])),
  tag('nViag', a.nViag), tag('direc', a.direc, OB), tag('irin', a.irin, OB),
  ...(a.detCont ?? []).map((d) => {
    const i = d.infDoc;
    if (i && 'infNF' in i && 'infNFe' in i) throw new ErroDFe('validacao', 'aquav/detCont/infDoc: infNF e infNFe juntos; use um detCont por lista');
    return grupo('detCont', [
      tag('nCont', d.nCont, OB),
      ...(d.lacre ?? []).map((l) => grupo('lacre', [tag('nLacre', l, OB)])),
      i && grupo('infDoc', [
        ...('infNF' in i ? i.infNF.map((n) => grupo('infNF', [tag('serie', n.serie, OB), tag('nDoc', n.nDoc, OB), tag('unidRat', n.unidRat, V2)])) : []),
        ...('infNFe' in i ? i.infNFe.map((n) => grupo('infNFe', [tag('chave', n.chave, OB), tag('unidRat', n.unidRat, V2)])) : []),
      ]),
    ]);
  }),
  tag('tpNav', a.tpNav),
]);

export const gerarFerrov = (f: Ferrov) => {
  if (f.tpTraf === '1' && !f.trafMut) throw new ErroDFe('validacao', 'ferrov: tpTraf 1 (mútuo) exige trafMut');
  if (f.tpTraf !== '1' && f.trafMut) throw new ErroDFe('validacao', 'ferrov: trafMut só com tpTraf 1 (mútuo)');
  const t = f.trafMut;
  return grupo('ferrov', [
    tag('tpTraf', f.tpTraf, OB),
    t && grupo('trafMut', [
      tag('respFat', t.respFat, OB), tag('ferrEmi', t.ferrEmi, OB), tag('vFrete', t.vFrete, OB2), tag('chCTeFerroOrigem', t.chCTeFerroOrigem),
      ...(t.ferroEnv ?? []).map((e) => grupo('ferroEnv', [
        tag('CNPJ', alfanum(e.CNPJ), OB), tag('cInt', e.cInt), ie(e.IE), tag('xNome', e.xNome, OB),
        grupo('enderFerro', [
          tag('xLgr', e.enderFerro.xLgr, OB), tag('nro', e.enderFerro.nro), tag('xCpl', e.enderFerro.xCpl), tag('xBairro', e.enderFerro.xBairro),
          tag('cMun', e.enderFerro.cMun, OB), tag('xMun', e.enderFerro.xMun, OB), tag('CEP', digitos(e.enderFerro.CEP), OB), tag('UF', e.enderFerro.UF, OB),
        ]),
      ])),
    ]),
    tag('fluxo', f.fluxo, OB),
  ]);
};

export const gerarDuto = (d: Duto) => grupo('duto', [
  tag('vTar', d.vTar, { casas: 6 }), tag('dIni', d.dIni, OB), tag('dFim', d.dFim, OB), tag('dRefPgto', d.dRefPgto),
  tag('classDuto', d.classDuto), tag('tpContratacao', d.tpContratacao), tag('codPontoEntrada', d.codPontoEntrada),
  tag('codPontoSaida', d.codPontoSaida), tag('nContrato', d.nContrato),
]);

export const gerarMultimodal = (m: Multimodal) => grupo('multimodal', [
  tag('COTM', m.COTM, OB), tag('indNegociavel', m.indNegociavel, OB),
  m.seg && grupo('seg', [
    // O XSD exige o CNPJ (TCnpjOpc aceita vazio); tag() não emite vazio, então a tag vazia é constante aqui.
    grupo('infSeg', [tag('xSeg', m.seg.infSeg.xSeg, OB), alfanum(m.seg.infSeg.CNPJ) ? tag('CNPJ', alfanum(m.seg.infSeg.CNPJ)) : '<CNPJ/>']),
    tag('nApol', m.seg.nApol, OB), tag('nAver', m.seg.nAver, OB),
  ]),
]);

export function gerarInfModal(m: InfModal, modal: Ide['modal']): string {
  const nomes = Object.keys(m);
  if (nomes.length !== 1) throw new ErroDFe('validacao', `infModal aceita um só modal, recebeu: ${nomes.join(', ') || 'nenhum'}`);
  const nome = nomes[0] as keyof typeof CHAVE_DO_MODAL;
  if (CHAVE_DO_MODAL[nome] !== modal) throw new ErroDFe('validacao', `infModal ${nome} não confere com ide.modal ${modal}`);
  const corpo = 'rodo' in m ? gerarRodo(m.rodo) : 'aereo' in m ? gerarAereo(m.aereo) : 'aquav' in m ? gerarAquav(m.aquav)
    : 'ferrov' in m ? gerarFerrov(m.ferrov) : 'duto' in m ? gerarDuto(m.duto) : gerarMultimodal(m.multimodal);
  return grupo('infModal', [corpo], { versaoModal: '4.00' });
}
