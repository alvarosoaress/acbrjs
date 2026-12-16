// Gera o XML do CT-e OS 4.00 sem assinatura, na ordem de ACBrCTe.XmlWriter.pas.
import type { CTeOS, Documento, Endereco, GIBSCBS, IBSCBS, ICMS, Ide, Imp, InfCTeNorm, RodoOS, Toma, TribSN } from './model.ts';
import { contingencia, grupo, tag } from '../comum/xml.ts';
import { dataHoraUF, gerarChave, gerarCodigo, regrasSN, ufDoCodigo } from '../comum/util.ts';
import type { RegrasSN } from '../comum/util.ts';
import { ErroDFe } from '../comum/erros.ts';

const NS = 'http://www.portalfiscal.inf.br/cte';
const MODELO = 67;
const V2 = { casas: 2 };
const OB = { obrigatorio: true };
const OB2 = { obrigatorio: true, casas: 2 };
const OB4 = { obrigatorio: true, casas: 4 };

const digitos = (s: string | undefined) => s?.replace(/\D/g, '');
const alfanum = (s: string | undefined) => s?.replace(/[^0-9A-Za-z]/g, '').toUpperCase();

function doc(d: Documento): string {
  if (d.CNPJ) return tag('CNPJ', alfanum(d.CNPJ), OB);
  return tag('CPF', digitos(d.CPF), OB);
}

/** IE do tomador e do proprietário: "ISENTO" passa como está, o resto fica só com dígitos. */
const ie = (v: string | undefined) => tag('IE', v?.trim() === 'ISENTO' ? 'ISENTO' : digitos(v));

function endereco(e: Endereco): string[] {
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

function gerarIde(ide: Ide, cCT: number, cDV: string): string {
  const uf = ufDoCodigo(ide.cUF);
  return grupo('ide', [
    tag('cUF', ide.cUF, OB),
    tag('cCT', String(cCT).padStart(8, '0'), OB),
    tag('CFOP', ide.CFOP, OB),
    tag('natOp', ide.natOp, OB),
    tag('mod', MODELO, OB),
    tag('serie', ide.serie, OB),
    tag('nCT', ide.nCT, OB),
    tag('dhEmi', dataHoraUF(ide.dhEmi, uf), OB),
    tag('tpImp', ide.tpImp, OB),
    tag('tpEmis', ide.tpEmis, OB),
    tag('cDV', cDV, OB),
    tag('tpAmb', ide.tpAmb, OB),
    tag('tpCTe', ide.tpCTe, OB),
    tag('procEmi', ide.procEmi, OB),
    tag('verProc', ide.verProc, OB),
    tag('cMunEnv', ide.cMunEnv, OB),
    tag('xMunEnv', ide.xMunEnv, OB),
    tag('UFEnv', ide.UFEnv, OB),
    tag('modal', ide.modal, OB),
    tag('tpServ', ide.tpServ, OB),
    tag('indIEToma', ide.indIEToma, OB),
    tag('cMunIni', ide.cMunIni),
    tag('xMunIni', ide.xMunIni),
    tag('UFIni', ide.UFIni),
    tag('cMunFim', ide.cMunFim),
    tag('xMunFim', ide.xMunFim),
    tag('UFFim', ide.UFFim),
    ...(ide.infPercurso ?? []).map((u) => grupo('infPercurso', [tag('UFPer', u, OB)])),
    // Só no offline: no SVC, a SEFAZ rejeita com 586.
    contingencia(ide, uf, ide.tpEmis === '2'),
    ide.gCompraGov && grupo('gCompraGov', [
      tag('tpEnteGov', ide.gCompraGov.tpEnteGov, OB),
      tag('pRedutor', ide.gCompraGov.pRedutor, OB4),
      tag('tpOperGov', ide.gCompraGov.tpOperGov, OB),
      ...(ide.gCompraGov.refDFeAnt ?? []).map((ch) => tag('refDFeAnt', ch, OB)),
    ]),
    tag('tpPagAnt', ide.tpPagAnt),
    grupo('gPagAntecipado', (ide.gPagAntecipado ?? []).map((ch) => tag('chDFePagAnt', ch, OB))),
    grupo('gMultaJuros', [tag('chCTeRef', ide.gMultaJuros?.chCTeRef)]),
  ]);
}

function gerarToma(t: Toma): string {
  return grupo('toma', [
    doc(t),
    ie(t.IE),
    tag('xNome', t.xNome, OB),
    tag('xFant', t.xFant),
    tag('fone', digitos(t.fone)),
    grupo('enderToma', [...endereco(t.enderToma), tag('cPais', t.enderToma.cPais), tag('xPais', t.enderToma.xPais)]),
    tag('email', t.email),
  ]);
}

function gerarICMS(i: ICMS): string {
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

function gerarImp(imp: Imp, cte: CTeOS): string {
  const { ide, toma } = cte;
  // Prestação interestadual para não contribuinte exige o grupo, mesmo zerado.
  const zeros = { vBCUFFim: 0, pFCPUFFim: 0, pICMSUFFim: 0, pICMSInter: 0, vFCPUFFim: 0, vICMSUFFim: 0, vICMSUFIni: 0 };
  const uffim = imp.ICMSUFFim ?? (ide.UFIni !== ide.UFFim && ide.indIEToma === '9' ? zeros : undefined);
  // INSS obrigatório para tomador pessoa jurídica ou estrangeiro em transporte de pessoas ou excesso de bagagem.
  const exigeINSS =
    !!toma && (!!toma.CNPJ || (!!toma.enderToma.cPais && toma.enderToma.cPais !== '1058')) && ide.tpServ !== '7';
  const fed = imp.infTribFed ?? {};
  return grupo('imp', [
    grupo('ICMS', [gerarICMS(imp.ICMS)]),
    tag('vTotTrib', imp.vTotTrib, V2),
    tag('infAdFisco', imp.infAdFisco),
    uffim && grupo('ICMSUFFim', [
      tag('vBCUFFim', uffim.vBCUFFim, OB2),
      tag('pFCPUFFim', uffim.pFCPUFFim, OB2),
      tag('pICMSUFFim', uffim.pICMSUFFim, OB2),
      tag('pICMSInter', uffim.pICMSInter, OB2),
      tag('vFCPUFFim', uffim.vFCPUFFim, OB2),
      tag('vICMSUFFim', uffim.vICMSUFFim, OB2),
      tag('vICMSUFIni', uffim.vICMSUFIni, OB2),
    ]),
    grupo('infTribFed', [
      tag('vPIS', fed.vPIS, V2),
      tag('vCOFINS', fed.vCOFINS, V2),
      tag('vIR', fed.vIR, V2),
      tag('vINSS', exigeINSS ? (fed.vINSS ?? 0) : fed.vINSS, { obrigatorio: exigeINSS, casas: 2 }),
      tag('vCSLL', fed.vCSLL, V2),
    ]),
    imp.IBSCBS && gerarIBSCBS(imp.IBSCBS, regrasSN(cte.emit.CRT, cte.emit.tpRegimeIBSCBS, cte.emit.regrasNT2026005)),
    tag('vTotDFe', imp.vTotDFe, { obrigatorio: !!imp.IBSCBS, casas: 2 }),
  ]);
}

type Ajustes = Pick<GIBSCBS['gCBS'], 'gDif' | 'gDevTrib' | 'gRed'>;

const ajustes = (a: Ajustes) => [
  a.gDif && grupo('gDif', [tag('pDif', a.gDif.pDif, OB4), tag('vDif', a.gDif.vDif, OB2)]),
  a.gDevTrib && grupo('gDevTrib', [tag('pDevTrib', a.gDevTrib.pDevTrib, { casas: 4 }), tag('vDevTrib', a.gDevTrib.vDevTrib, OB2)]),
  a.gRed && grupo('gRed', [tag('pRedAliq', a.gRed.pRedAliq, OB4), tag('pAliqEfet', a.gRed.pAliqEfet, OB4)]),
];

// Como no ACBr: cada subgrupo sai pelas regras da NT 2026/005, mesmo zerado; o informado fora delas é descartado.
const gerarTribSN = (t: TribSN | undefined, sn: RegrasSN) => (sn.gIBSSN || sn.gCBSSN) && grupo('gTribSN', [
  sn.gIBSSN && grupo('gIBSSN', [tag('pIBSSN', t?.gIBSSN?.pIBSSN ?? 0, OB4), tag('vIBSSN', t?.gIBSSN?.vIBSSN ?? 0, OB2)]),
  sn.gCBSSN && grupo('gCBSSN', [tag('pCBSSN', t?.gCBSSN?.pCBSSN ?? 0, OB4), tag('vCBSSN', t?.gCBSSN?.vCBSSN ?? 0, OB2)]),
]);

function gerarIBSCBS(i: IBSCBS, sn: RegrasSN): string {
  // Como no ACBr: no OS, gIBSCBS só sai com CST 000, 200 ou 222; nos outros é descartado.
  const g = sn.gIBSCBS && ['000', '200', '222'].includes(i.CST) ? i.gIBSCBS : undefined;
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

const registroANTT = (r: { TAF?: string; NroRegEstadual?: string }) =>
  r.TAF ? tag('TAF', r.TAF, OB) : tag('NroRegEstadual', r.NroRegEstadual, OB);

function gerarRodoOS(r: RodoOS, ide: Ide): string {
  const { veic, infFretamento: fret } = r;
  const prop = veic?.prop;
  return grupo('rodoOS', [
    registroANTT(r),
    veic?.placa && grupo('veic', [
      tag('placa', veic.placa, OB),
      tag('RENAVAM', veic.RENAVAM),
      prop && grupo('prop', [doc(prop), registroANTT(prop), tag('xNome', prop.xNome, OB), ie(prop.IE), tag('UF', prop.UF), tag('tpProp', prop.tpProp, OB)]),
      tag('UF', veic.UF),
    ]),
    ide.tpServ === '6' && fret && grupo('infFretamento', [
      tag('tpFretamento', fret.tpFretamento, OB),
      fret.tpFretamento === '1' && fret.dhViagem && tag('dhViagem', dataHoraUF(fret.dhViagem, ufDoCodigo(ide.cUF))),
    ]),
  ]);
}

function gerarInfCTeNorm(n: InfCTeNorm, ide: Ide): string {
  const comModal = ide.modal === '01' && ide.tpServ !== '7';
  if (comModal && !n.rodoOS) throw new ErroDFe('validacao', 'rodoOS é obrigatório no modal rodoviário, exceto em transporte de valores');
  return grupo('infCTeNorm', [
    grupo('infServico', [
      tag('xDescServ', n.infServico.xDescServ, OB),
      !!n.infServico.qCarga && grupo('infQ', [tag('qCarga', n.infServico.qCarga, { obrigatorio: true, casas: 4 })]),
    ]),
    ...(n.infDocRef ?? []).map((d) =>
      grupo('infDocRef', 'chBPe' in d
        ? [tag('chBPe', d.chBPe, OB)]
        : [tag('nDoc', digitos(d.nDoc), OB), tag('serie', d.serie), tag('subserie', d.subserie), tag('dEmi', d.dEmi, OB), tag('vDoc', d.vDoc, V2)]),
    ),
    ...(n.seg ?? []).map((s) => grupo('seg', [tag('respSeg', s.respSeg, OB), tag('xSeg', s.xSeg), tag('nApol', s.nApol)])),
    comModal && grupo('infModal', [gerarRodoOS(n.rodoOS!, ide)], { versaoModal: '4.00' }),
    ide.tpCTe === '3' && grupo('infCteSub', [tag('chCte', n.infCteSub?.chCte, OB)]),
    ide.tpServ === '7' && tag('refCTeCanc', n.refCTeCanc),
    n.cobr && grupo('cobr', [
      n.cobr.fat && grupo('fat', [tag('nFat', n.cobr.fat.nFat), tag('vOrig', n.cobr.fat.vOrig, V2), tag('vDesc', n.cobr.fat.vDesc, V2), tag('vLiq', n.cobr.fat.vLiq, V2)]),
      ...(n.cobr.dup ?? []).map((d) => grupo('dup', [tag('nDup', d.nDup), tag('dVenc', d.dVenc), tag('vDup', d.vDup, V2)])),
    ]),
    ...(n.infGTVe ?? []).map((g) =>
      grupo('infGTVe', [
        tag('chCTe', g.chCTe, OB),
        ...g.Comp.filter((c) => c.vComp !== 0).map((c) =>
          grupo('Comp', [tag('tpComp', c.tpComp, OB), tag('vComp', c.vComp, OB2), tag('xComp', c.xComp)]),
        ),
      ]),
    ),
  ]);
}

/** Gera o XML sem assinatura. A chave, o Id e o cDV são sempre recalculados; cCT ausente ou 0 é sorteado. */
export function gerarCTeOS(cte: CTeOS): string {
  const { ide, compl, emit, vPrest, infRespTec } = cte;
  const cCT = ide.cCT || gerarCodigo(ide.nCT);
  const chave = gerarChave({
    cUF: ide.cUF, dhEmi: ide.dhEmi, cnpj: emit.CNPJ, modelo: MODELO,
    serie: ide.serie, numero: ide.nCT, tpEmis: ide.tpEmis, codigo: cCT,
  });
  const normal = ide.tpCTe === '0' || ide.tpCTe === '3';
  if (normal && !cte.infCTeNorm) throw new ErroDFe('validacao', 'infCTeNorm é obrigatório quando tpCTe é 0 ou 3');

  const obs = (nome: 'ObsCont' | 'ObsFisco') =>
    (compl?.[nome] ?? []).map((o) => grupo(nome, [tag('xTexto', o.xTexto, OB)], { xCampo: o.xCampo }));

  const infCte = grupo('infCte', [
    gerarIde(ide, cCT, chave.slice(-1)),
    compl && grupo('compl', [
      tag('xCaracAd', compl.xCaracAd),
      tag('xCaracSer', compl.xCaracSer),
      tag('xEmi', compl.xEmi),
      tag('xObs', compl.xObs),
      ...obs('ObsCont'),
      ...obs('ObsFisco'),
    ]),
    grupo('emit', [
      tag('CNPJ', alfanum(emit.CNPJ), OB),
      tag('IE', digitos(emit.IE), OB),
      tag('IEST', digitos(emit.IEST)),
      tag('xNome', emit.xNome, OB),
      tag('xFant', emit.xFant),
      grupo('enderEmit', [...endereco(emit.enderEmit), tag('fone', digitos(emit.enderEmit.fone))]),
      tag('CRT', emit.CRT, OB),
      tag('ISUFEmit', emit.ISUFEmit),
      tag('tpRegimeIBSCBS', emit.tpRegimeIBSCBS),
    ]),
    cte.toma && gerarToma(cte.toma),
    grupo('vPrest', [
      tag('vTPrest', vPrest.vTPrest, OB2),
      tag('vTPrestLiq', vPrest.vTPrestLiq, V2),
      tag('vRec', vPrest.vRec, OB2),
      ...(vPrest.Comp ?? [])
        .filter((c) => c.xNome.trim() && c.vComp !== 0)
        .map((c) => grupo('Comp', [tag('xNome', c.xNome, OB), tag('vComp', c.vComp, OB2)])),
    ]),
    gerarImp(cte.imp, cte),
    grupo('pgtoVinc', (cte.pgtoVinc ?? []).map((p) =>
      grupo('pgto', [
        tag('tpMeioPgto', p.tpMeioPgto, OB),
        tag('CNPJReceb', alfanum(p.CNPJReceb), OB),
        tag('CNPJBasePSP', alfanum(p.CNPJBasePSP), OB),
      ], { nPag: String(p.nPag), idTransacao: p.idTransacao }),
    )),
    normal && gerarInfCTeNorm(cte.infCTeNorm!, ide),
    ...(ide.tpCTe === '1' ? cte.infCteComp ?? [] : []).map((ch) => grupo('infCteComp', [tag('chCTe', ch, OB)])),
    ...(cte.autXML ?? []).map((a) => grupo('autXML', [doc(a)])),
    infRespTec && grupo('infRespTec', [
      tag('CNPJ', alfanum(infRespTec.CNPJ), OB),
      tag('xContato', infRespTec.xContato, OB),
      tag('email', infRespTec.email, OB),
      tag('fone', digitos(infRespTec.fone), OB),
    ]),
  ], { versao: '4.00', Id: `CTe${chave}` });

  return `<CTeOS xmlns="${NS}" versao="4.00">${infCte}</CTeOS>`;
}
