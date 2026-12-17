// Gera o XML do CT-e OS 4.00 sem assinatura, na ordem de ACBrCTe.XmlWriter.pas.
import type { CTeOS, Ide, Imp, InfCTeNorm, RodoOS, Toma } from './model.ts';
import { contingencia, grupo, tag } from '../../comum/xml.ts';
import { dataHoraUF, gerarChave, gerarCodigo, regrasSN, ufDoCodigo } from '../../comum/util.ts';
import { ErroDFe } from '../../comum/erros.ts';
import {
  alfanum, digitos, doc, endereco, gerarAutXML, gerarEmit, gerarIBSCBS, gerarICMS, gerarInfRespTec, gerarVPrest, ie,
  OB, OB2, OB4, V2,
} from '../grupos.ts';

const NS = 'http://www.portalfiscal.inf.br/cte';
const MODELO = 67;
/** CST do IBS/CBS que liberam o gIBSCBS no OS. */
const CSTS_GIBSCBS = ['000', '200', '222'];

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
    imp.IBSCBS && gerarIBSCBS(imp.IBSCBS, regrasSN(cte.emit.CRT, cte.emit.tpRegimeIBSCBS, cte.emit.regrasNT2026005), CSTS_GIBSCBS),
    tag('vTotDFe', imp.vTotDFe, { obrigatorio: !!imp.IBSCBS, casas: 2 }),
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
    gerarEmit(emit),
    cte.toma && gerarToma(cte.toma),
    gerarVPrest(vPrest),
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
    gerarAutXML(cte.autXML),
    gerarInfRespTec(infRespTec),
  ], { versao: '4.00', Id: `CTe${chave}` });

  return `<CTeOS xmlns="${NS}" versao="4.00">${infCte}</CTeOS>`;
}
