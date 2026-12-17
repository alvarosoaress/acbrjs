// Grupos do XML comuns aos dois modelos da família CT-e, na ordem de ACBrCTe.XmlWriter.pas.
import type { Documento, Emit, Endereco, GIBSCBS, IBSCBS, ICMS, InfRespTec, TribSN, VPrest } from './tipos.ts';
import { grupo, tag } from '../comum/xml.ts';
import type { RegrasSN } from '../comum/util.ts';

export const V2 = { casas: 2 };
export const OB = { obrigatorio: true };
export const OB2 = { obrigatorio: true, casas: 2 };
export const OB4 = { obrigatorio: true, casas: 4 };

export const digitos = (s: string | undefined) => s?.replace(/\D/g, '');
export const alfanum = (s: string | undefined) => s?.replace(/[^0-9A-Za-z]/g, '').toUpperCase();

export function doc(d: Documento): string {
  if (d.CNPJ) return tag('CNPJ', alfanum(d.CNPJ), OB);
  return tag('CPF', digitos(d.CPF), OB);
}

/** IE do tomador e do proprietário: "ISENTO" passa como está, o resto fica só com dígitos. */
export const ie = (v: string | undefined) => tag('IE', v?.trim() === 'ISENTO' ? 'ISENTO' : digitos(v));

export function endereco(e: Endereco): string[] {
  return [
    tag('xLgr', e.xLgr, OB),
    tag('nro', e.nro, OB),
    tag('xCpl', e.xCpl),
    tag('xBairro', e.xBairro, OB),
    tag('cMun', e.cMun, OB),
    tag('xMun', e.xMun, OB),
    tag('CEP', digitos(e.CEP)),
    tag('UF', e.UF, OB),
  ];
}

export function gerarICMS(i: ICMS): string {
  const deson = (d: { vICMSDeson?: number; cBenef?: string }) =>
    d.vICMSDeson ? [tag('vICMSDeson', d.vICMSDeson, OB2), tag('cBenef', d.cBenef, OB)] : [];
  switch (i.tipo) {
    case 'ICMS00':
      return grupo(i.tipo, [tag('CST', i.CST, OB), tag('vBC', i.vBC, OB2), tag('pICMS', i.pICMS, OB2), tag('vICMS', i.vICMS, OB2)]);
    case 'ICMS20':
      return grupo(i.tipo, [
        tag('CST', i.CST, OB), tag('pRedBC', i.pRedBC, OB2), tag('vBC', i.vBC, OB2),
        tag('pICMS', i.pICMS, OB2), tag('vICMS', i.vICMS, OB2), ...deson(i),
      ]);
    case 'ICMS45':
      return grupo(i.tipo, [tag('CST', i.CST, OB), ...deson(i)]);
    case 'ICMS90':
      return grupo(i.tipo, [
        tag('CST', i.CST, OB), tag('pRedBC', i.pRedBC, V2), tag('vBC', i.vBC, OB2),
        tag('pICMS', i.pICMS, OB2), tag('vICMS', i.vICMS, OB2), tag('vCred', i.vCred, V2), ...deson(i),
      ]);
    case 'ICMSOutraUF':
      return grupo(i.tipo, [
        tag('CST', i.CST, OB), tag('pRedBCOutraUF', i.pRedBCOutraUF, V2), tag('vBCOutraUF', i.vBCOutraUF, OB2),
        tag('pICMSOutraUF', i.pICMSOutraUF, OB2), tag('vICMSOutraUF', i.vICMSOutraUF, OB2), ...deson(i),
      ]);
    case 'ICMSSN':
      return grupo(i.tipo, [tag('CST', i.CST, OB), tag('indSN', i.indSN, OB)]);
    case 'gICMSPrevistoPagtoAntecip':
      return grupo(i.tipo, [tag('vICMSPrevisto', i.vICMSPrevisto, OB2)]);
  }
}

type Ajustes = Pick<GIBSCBS['gCBS'], 'gDif' | 'gDevTrib' | 'gRed'>;

const ajustes = (a: Ajustes) => [
  a.gDif && grupo('gDif', [tag('pDif', a.gDif.pDif, OB4), tag('vDif', a.gDif.vDif, OB2)]),
  a.gDevTrib && grupo('gDevTrib', [tag('pDevTrib', a.gDevTrib.pDevTrib, { casas: 4 }), tag('vDevTrib', a.gDevTrib.vDevTrib, OB2)]),
  a.gRed && grupo('gRed', [tag('pRedAliq', a.gRed.pRedAliq, OB4), tag('pAliqEfet', a.gRed.pAliqEfet, OB4)]),
];

// Como no ACBr: cada subgrupo sai pelas regras da NT 2026/005, mesmo zerado; o informado fora delas é descartado.
export const gerarTribSN = (t: TribSN | undefined, sn: RegrasSN) => (sn.gIBSSN || sn.gCBSSN) && grupo('gTribSN', [
  sn.gIBSSN && grupo('gIBSSN', [tag('pIBSSN', t?.gIBSSN?.pIBSSN ?? 0, OB4), tag('vIBSSN', t?.gIBSSN?.vIBSSN ?? 0, OB2)]),
  sn.gCBSSN && grupo('gCBSSN', [tag('pCBSSN', t?.gCBSSN?.pCBSSN ?? 0, OB4), tag('vCBSSN', t?.gCBSSN?.vCBSSN ?? 0, OB2)]),
]);

export function gerarIBSCBS(i: IBSCBS, sn: RegrasSN, csts: readonly string[]): string {
  // Como no ACBr: gIBSCBS só sai com os CST de `csts` (OS: 000, 200, 222; modelo 57: 000, 200); nos outros é descartado.
  const g = sn.gIBSCBS && csts.includes(i.CST) ? i.gIBSCBS : undefined;
  const reg = g?.gTribRegular;
  const gov = g?.gTribCompraGov;
  const zfm = g?.gCBS.gALCZFMCBS;
  return grupo('IBSCBS', [
    tag('CST', i.CST, OB),
    tag('cClassTrib', i.cClassTrib, OB),
    tag('indDoacao', i.indDoacao ? '1' : undefined),
    g && grupo('gIBSCBS', [
      tag('vBC', g.vBC, OB2),
      grupo('gIBSUF', [tag('pIBSUF', g.gIBSUF.pIBSUF, OB4), ...ajustes(g.gIBSUF), tag('vIBSUF', g.gIBSUF.vIBSUF, OB2)]),
      grupo('gIBSMun', [tag('pIBSMun', g.gIBSMun.pIBSMun, OB4), ...ajustes(g.gIBSMun), tag('vIBSMun', g.gIBSMun.vIBSMun, OB2)]),
      tag('vIBS', g.vIBS, OB2),
      grupo('gCBS', [
        tag('pCBS', g.gCBS.pCBS, OB4),
        ...ajustes(g.gCBS),
        zfm && grupo('gALCZFMCBS', [tag('pAliqEfetRegCBS', zfm.pAliqEfetRegCBS, OB4), tag('vTribRegCBS', zfm.vTribRegCBS, OB2)]),
        tag('vCBS', g.gCBS.vCBS, OB2),
      ]),
      reg && grupo('gTribRegular', [
        tag('CSTReg', reg.CSTReg, OB),
        tag('cClassTribReg', reg.cClassTribReg, OB),
        tag('pAliqEfetRegIBSUF', reg.pAliqEfetRegIBSUF, OB4),
        tag('vTribRegIBSUF', reg.vTribRegIBSUF, OB2),
        tag('pAliqEfetRegIBSMun', reg.pAliqEfetRegIBSMun, OB4),
        tag('vTribRegIBSMun', reg.vTribRegIBSMun, OB2),
        tag('pAliqEfetRegCBS', reg.pAliqEfetRegCBS, OB4),
        tag('vTribRegCBS', reg.vTribRegCBS, OB2),
      ]),
      gov && grupo('gTribCompraGov', [
        tag('pAliqIBSUF', gov.pAliqIBSUF, OB4),
        tag('vTribIBSUF', gov.vTribIBSUF, OB2),
        tag('pAliqIBSMun', gov.pAliqIBSMun, OB4),
        tag('vTribIBSMun', gov.vTribIBSMun, OB2),
        tag('pAliqCBS', gov.pAliqCBS, OB4),
        tag('vTribCBS', gov.vTribCBS, OB2),
      ]),
    ]),
    gerarTribSN(i.gTribSN, sn),
    i.gEstornoCred && grupo('gEstornoCred', [
      tag('vIBSEstCred', i.gEstornoCred.vIBSEstCred, OB2),
      tag('vCBSEstCred', i.gEstornoCred.vCBSEstCred, OB2),
    ]),
  ]);
}

export function gerarEmit(emit: Emit): string {
  return grupo('emit', [
    tag('CNPJ', alfanum(emit.CNPJ), OB),
    tag('IE', digitos(emit.IE), OB),
    tag('IEST', digitos(emit.IEST)),
    tag('xNome', emit.xNome, OB),
    tag('xFant', emit.xFant),
    grupo('enderEmit', [...endereco(emit.enderEmit), tag('fone', digitos(emit.enderEmit.fone))]),
    tag('CRT', emit.CRT, OB),
    tag('ISUFEmit', emit.ISUFEmit),
    tag('tpRegimeIBSCBS', emit.tpRegimeIBSCBS),
  ]);
}

export function gerarVPrest(v: VPrest): string {
  return grupo('vPrest', [
    tag('vTPrest', v.vTPrest, OB2),
    tag('vTPrestLiq', v.vTPrestLiq, V2),
    tag('vRec', v.vRec, OB2),
    ...(v.Comp ?? [])
      .filter((c) => c.xNome.trim() && c.vComp !== 0)
      .map((c) => grupo('Comp', [tag('xNome', c.xNome, OB), tag('vComp', c.vComp, OB2)])),
  ]);
}

export function gerarAutXML(lista: Documento[] | undefined): string {
  return (lista ?? []).map((a) => grupo('autXML', [doc(a)])).join('');
}

export function gerarInfRespTec(r: InfRespTec | undefined): string {
  return r ? grupo('infRespTec', [
    tag('CNPJ', alfanum(r.CNPJ), OB),
    tag('xContato', r.xContato, OB),
    tag('email', r.email, OB),
    tag('fone', digitos(r.fone), OB),
  ]) : '';
}
