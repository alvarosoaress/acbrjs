// infModal do MDF-e (ACBrMDFe.XmlWriter.pas:628-1245).
import { ErroDFe } from '../comum/erros.ts';
import { grupo, tag } from '../comum/xml.ts';
import { dataHoraUF, type UF } from '../comum/util.ts';
import { digitos, doc, limite, OB, OB2, V2, V3 } from './grupos.ts';
import type { Aereo, Aquav, Ferrov, InfANTT, InfContratante, InfModal, InfPag, PropVeic, Rodo, VeicReboque, VeicTracao } from './modelModais.ts';

/** O `IE` do proprietário é a única tag fora de `tag()`: vazio sai `<IE/>` (o XSD aceita). */
const ieProp = (v: string | undefined) => v?.trim() === 'ISENTO' ? tag('IE', 'ISENTO') : v ? tag('IE', digitos(v), OB) : '<IE/>';

const docOuEstrangeiro = (d: { CNPJ?: string; CPF?: string; idEstrangeiro?: string }) =>
  d.idEstrangeiro ? tag('idEstrangeiro', d.idEstrangeiro) : doc(d);

function prop(p: PropVeic | undefined): string {
  if (!p || !(p.CNPJ || p.CPF || p.RNTRC || p.xNome)) return '';
  const rntrc = tag('RNTRC', digitos(p.RNTRC), OB); // antes do documento: é o erro mais útil
  return grupo('prop', [
    doc(p), // o XSD exige CNPJ ou CPF (o ACBr omite e o XSD recusa)
    rntrc,
    tag('xNome', p.xNome, OB),
    ieProp(p.IE),
    tag('UF', p.UF, OB),
    tag('tpProp', p.tpProp, OB),
  ]);
}

const comum = (v: VeicTracao | VeicReboque) => [
  tag('cInt', v.cInt),
  tag('placa', v.placa, OB),
  tag('RENAVAM', v.RENAVAM),
  tag('tara', v.tara, OB),
];

function veicTracao(v: VeicTracao): string {
  limite('condutor', v.condutor, 1, 10);
  return grupo('veicTracao', [
    ...comum(v),
    tag('capKG', v.capKG),
    tag('capM3', v.capM3),
    prop(v.prop),
    ...(v.condutor ?? []).map((c) => grupo('condutor', [tag('xNome', c.xNome, OB), tag('CPF', digitos(c.CPF), OB)])),
    tag('tpRod', v.tpRod, OB),
    tag('tpCar', v.tpCar, OB),
    tag('UF', v.UF),
  ]);
}

const veicReboque = (v: VeicReboque) => grupo('veicReboque', [
  ...comum(v),
  tag('capKG', v.capKG, OB),
  tag('capM3', v.capM3),
  prop(v.prop),
  tag('tpCar', v.tpCar, OB),
  tag('UF', v.UF),
]);

function infBanc(b: InfPag['infBanc']): string {
  if (b.PIX) return grupo('infBanc', [tag('PIX', b.PIX)]);
  if (b.CNPJIPEF) return grupo('infBanc', [tag('CNPJIPEF', b.CNPJIPEF)]);
  return grupo('infBanc', [tag('codBanco', b.codBanco, OB), tag('codAgencia', b.codAgencia, OB)]);
}

/** Só os `<infPag>`: serve ao `rodo` e aos eventos 110116 e 110118. */
export const gerarInfPag = (lista: InfPag[]): string => lista.map((p) => (limite('Comp', p.Comp, 1, Infinity), p)).map((p) => grupo('infPag', [
  tag('xNome', p.xNome),
  docOuEstrangeiro(p),
  ...p.Comp.map((c) => grupo('Comp', [tag('tpComp', c.tpComp, OB), tag('vComp', c.vComp, OB2), tag('xComp', c.xComp)])),
  tag('vContrato', p.vContrato, OB2),
  p.indAltoDesemp === '1' && tag('indAltoDesemp', '1'),
  tag('indPag', p.indPag, OB),
  tag('vAdiant', p.vAdiant, V2),
  p.indAntecipaAdiant === '1' && tag('indAntecipaAdiant', '1'),
  ...(p.indPag === '1' ? (p.infPrazo ?? []).map((x) => grupo('infPrazo', [
    tag('nParcela', String(x.nParcela).padStart(3, '0'), OB),
    tag('dVenc', x.dVenc, OB),
    tag('vParcela', x.vParcela, OB2),
  ])) : []),
  tag('tpAntecip', p.tpAntecip),
  infBanc(p.infBanc),
])).join('');

function valePed(v: NonNullable<InfANTT['valePed']>): string {
  return grupo('valePed', [
    ...v.disp.map((d) => {
      const pg = digitos(d.CNPJPg || d.CPFPg);
      return grupo('disp', [
        tag('CNPJForn', digitos(d.CNPJForn), OB),
        pg && tag(pg.length === 14 ? 'CNPJPg' : 'CPFPg', pg),
        tag('nCompra', d.nCompra),
        tag('vValePed', d.vValePed, OB2),
        tag('tpValePed', d.tpValePed),
      ]);
    }),
    tag('categCombVeic', v.categCombVeic),
  ]);
}

const contratante = (c: InfContratante) => grupo('infContratante', [
  tag('xNome', c.xNome),
  docOuEstrangeiro(c),
  c.infContrato?.NroContrato && c.infContrato.vContratoGlobal !== 0 &&
    grupo('infContrato', [tag('NroContrato', c.infContrato.NroContrato, OB), tag('vContratoGlobal', c.infContrato.vContratoGlobal, OB2)]),
]);

function infANTT(a: InfANTT | undefined): string {
  if (!a || !(a.RNTRC || a.infCIOT?.length || a.valePed?.disp.length || a.infContratante?.length || a.infPag?.length)) return '';
  // O ACBr gera `valePed` sem `disp` aqui e o XSD recusa: lançamos.
  if (a.valePed?.categCombVeic && !a.valePed.disp.length) throw new ErroDFe('validacao', 'valePed: categCombVeic exige ao menos um disp');
  return grupo('infANTT', [
    tag('RNTRC', digitos(a.RNTRC)),
    ...(a.infCIOT ?? []).map((c) => grupo('infCIOT', [tag('CIOT', c.CIOT), doc(c)])),
    a.valePed && (a.valePed.disp.length > 0 || a.valePed.categCombVeic) && valePed(a.valePed),
    ...(a.infContratante ?? []).map(contratante),
    gerarInfPag(a.infPag ?? []),
  ]);
}

function rodo(r: Rodo): string {
  limite('veicReboque', r.veicReboque, 0, 3);
  return grupo('rodo', [
    infANTT(r.infANTT),
    veicTracao(r.veicTracao),
    ...(r.veicReboque ?? []).map(veicReboque),
    tag('codAgPorto', r.codAgPorto),
    ...(r.lacRodo ?? []).map((n) => grupo('lacRodo', [tag('nLacre', n, OB)])),
  ]);
}

/** Os cinco campos e `dVoo` são obrigatórios: o ACBr trata `dVoo` como opcional e o XSD o exige. */
const aereo = (a: Aereo) => grupo('aereo', [
  tag('nac', a.nac, OB), tag('matr', a.matr, OB), tag('nVoo', a.nVoo, OB),
  tag('cAerEmb', a.cAerEmb, OB), tag('cAerDes', a.cAerDes, OB), tag('dVoo', a.dVoo, OB),
]);

function aquav(a: Aquav): string {
  limite('infTermCarreg', a.infTermCarreg, 0, 5);
  limite('infTermDescarreg', a.infTermDescarreg, 0, 5);
  limite('infEmbComb', a.infEmbComb, 0, 30);
  return grupo('aquav', [
    tag('irin', a.irin, OB), tag('tpEmb', a.tpEmb, OB), tag('cEmbar', a.cEmbar, OB), tag('xEmbar', a.xEmbar, OB),
    tag('nViag', a.nViag, OB), tag('cPrtEmb', a.cPrtEmb, OB), tag('cPrtDest', a.cPrtDest, OB),
    tag('prtTrans', a.prtTrans), tag('tpNav', a.tpNav),
    ...(a.infTermCarreg ?? []).map((t) => grupo('infTermCarreg', [tag('cTermCarreg', t.cTermCarreg, OB), tag('xTermCarreg', t.xTermCarreg, OB)])),
    ...(a.infTermDescarreg ?? []).map((t) => grupo('infTermDescarreg', [tag('cTermDescarreg', t.cTermDescarreg, OB), tag('xTermDescarreg', t.xTermDescarreg, OB)])),
    ...(a.infEmbComb ?? []).map((e) => grupo('infEmbComb', [tag('cEmbComb', e.cEmbComb, OB), tag('xBalsa', e.xBalsa, OB)])),
    ...(a.infUnidCargaVazia ?? []).map((u) => grupo('infUnidCargaVazia', [tag('idUnidCargaVazia', u.idUnidCargaVazia, OB), tag('tpUnidCargaVazia', u.tpUnidCargaVazia, OB)])),
    ...(a.infUnidTranspVazia ?? []).map((u) => grupo('infUnidTranspVazia', [tag('idUnidTranspVazia', u.idUnidTranspVazia, OB), tag('tpUnidTranspVazia', u.tpUnidTranspVazia, OB)])),
    tag('MMSI', a.MMSI),
  ]);
}

function ferrov(f: Ferrov, uf: UF | undefined): string {
  limite('vag', f.vag, 1, Infinity); // o ACBr gera só o `trem`; o XSD exige um `vag`
  if (f.trem.dhTrem && !uf) throw new ErroDFe('validacao', 'dhTrem exige a UF (fuso): passe-a a gerarInfModal');
  return grupo('ferrov', [
    grupo('trem', [
      tag('xPref', f.trem.xPref, OB),
      tag('dhTrem', f.trem.dhTrem && dataHoraUF(f.trem.dhTrem, uf!)),
      tag('xOri', f.trem.xOri, OB), tag('xDest', f.trem.xDest, OB), tag('qVag', f.trem.qVag, OB),
    ]),
    ...f.vag.map((v) => grupo('vag', [
      tag('pesoBC', v.pesoBC, { ...V3, obrigatorio: true }), tag('pesoR', v.pesoR, { ...V3, obrigatorio: true }),
      tag('tpVag', v.tpVag), tag('serie', v.serie, OB), tag('nVag', v.nVag, OB), tag('nSeq', v.nSeq),
      tag('TU', v.TU, { ...V3, obrigatorio: true }),
    ])),
  ]);
}

/** `<infModal versaoModal="3.00">` com o modal informado (só um). `uf` (a de `ide.cUF`) só serve ao `dhTrem` do ferroviário. */
export function gerarInfModal(m: InfModal, uf?: UF): string {
  const chaves = Object.keys(m);
  if (chaves.length !== 1) throw new ErroDFe('validacao', `infModal: informe um só modal; tem ${chaves.join(', ') || 'nenhum'}`);
  const corpo = 'rodo' in m ? rodo(m.rodo) : 'aereo' in m ? aereo(m.aereo) : 'aquav' in m ? aquav(m.aquav) : ferrov(m.ferrov, uf);
  return grupo('infModal', [corpo], { versaoModal: '3.00' });
}
