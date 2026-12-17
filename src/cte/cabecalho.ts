// Cabeçalho do CT-e modelo 57 (ide até pgtoVinc), na ordem do XSD e de ACBrCTe.XmlWriter.pas.
import type { CTe, EmitCTe, EnderecoPais, Fluxo, Ide, ComplCTe, Imp, ICMS60, Participante, Toma } from './model.ts';
import type { ICMS, ICMSUFFim, Pgto } from './tipos.ts';
import { contingencia, grupo, tag } from '../comum/xml.ts';
import { dataHoraUF, regrasSN, ufDoCodigo } from '../comum/util.ts';
import {
  alfanum, digitos, doc, endereco, gerarAutXML, gerarIBSCBS, gerarICMS, gerarVPrest, ie, OB, OB2, OB4, V2,
} from './grupos.ts';

export const XNOME_HOMOLOGACAO = 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';
const MODELO = 57;
/** CST do IBS/CBS que liberam o gIBSCBS no 57. */
const CSTS_GIBSCBS = ['000', '200'];

const exterior = (e: EnderecoPais) => !!e.cPais && e.cPais !== '1058';

/** Endereço com país. No exterior, município e UF viram os códigos do exterior (`AjustarMunicipioUF` do ACBr). */
export function gerarEnderecoPais(nome: string, e: EnderecoPais): string {
  const ex = exterior(e);
  const a = ex ? { ...e, cMun: '9999999', xMun: 'EXTERIOR', UF: 'EX' as const } : e;
  return grupo(nome, [...endereco(a), tag('cPais', e.cPais || '1058'), tag('xPais', e.xPais)]);
}

/** CNPJ ou CPF; no exterior, ou sem nenhum dos dois, 14 zeros (como o ACBr). */
const docParticipante = (d: { CNPJ?: string; CPF?: string }, e: EnderecoPais) =>
  exterior(e) || (!d.CNPJ && !d.CPF) ? tag('CNPJ', '00000000000000', OB) : doc(d);

export function gerarIdeReforma(ide: Pick<Ide, 'gCompraGov' | 'tpPagAnt' | 'gPagAntecipado' | 'gMultaJuros'>): string {
  return [
    ide.gCompraGov && grupo('gCompraGov', [
      tag('tpEnteGov', ide.gCompraGov.tpEnteGov, OB),
      tag('pRedutor', ide.gCompraGov.pRedutor, OB4),
      tag('tpOperGov', ide.gCompraGov.tpOperGov, OB),
      ...(ide.gCompraGov.refDFeAnt ?? []).map((ch) => tag('refDFeAnt', ch, OB)),
    ]),
    tag('tpPagAnt', ide.tpPagAnt),
    grupo('gPagAntecipado', (ide.gPagAntecipado ?? []).map((ch) => tag('chDFePagAnt', ch, OB))),
    grupo('gMultaJuros', [tag('chCTeRef', ide.gMultaJuros?.chCTeRef)]),
  ].join('');
}

export function gerarToma(t: Toma): string {
  if (t.toma !== '4') return grupo('toma3', [tag('toma', t.toma, OB)]);
  return grupo('toma4', [
    tag('toma', '4', OB),
    docParticipante(t, t.enderToma),
    ie(t.IE),
    tag('xNome', t.xNome, OB),
    tag('xFant', t.xFant),
    tag('fone', digitos(t.fone)),
    gerarEnderecoPais('enderToma', t.enderToma),
    tag('email', t.email),
  ]);
}

export function gerarIde(ide: Ide, cCT: number, cDV: string): string {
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
    tag('indGlobalizado', ide.indGlobalizado),
    tag('cMunEnv', ide.cMunEnv, OB),
    tag('xMunEnv', ide.xMunEnv, OB),
    tag('UFEnv', ide.UFEnv, OB),
    tag('modal', ide.modal, OB),
    tag('tpServ', ide.tpServ, OB),
    tag('cMunIni', ide.cMunIni, OB),
    tag('xMunIni', ide.xMunIni, OB),
    tag('UFIni', ide.UFIni, OB),
    tag('cMunFim', ide.cMunFim, OB),
    tag('xMunFim', ide.xMunFim, OB),
    tag('UFFim', ide.UFFim, OB),
    tag('retira', ide.retira, OB),
    tag('xDetRetira', ide.xDetRetira),
    tag('indIEToma', ide.indIEToma, OB),
    gerarToma(ide.toma),
    // Só no offline: no SVC, a SEFAZ rejeita com 586.
    contingencia(ide, uf, ide.tpEmis === '2'),
    gerarIdeReforma(ide),
  ]);
}

export function gerarFluxo(f: Fluxo | undefined): string {
  return f ? grupo('fluxo', [
    tag('xOrig', f.xOrig),
    ...(f.pass ?? []).map((p) => grupo('pass', [tag('xPass', p, OB)])),
    tag('xDest', f.xDest),
    tag('xRota', f.xRota),
  ]) : '';
}

export function gerarCompl(c: ComplCTe | undefined): string {
  if (!c) return '';
  const obs = (nome: 'ObsCont' | 'ObsFisco') =>
    (c[nome] ?? []).map((o) => grupo(nome, [tag('xTexto', o.xTexto, OB)], { xCampo: o.xCampo }));
  const e = c.Entrega;
  return grupo('compl', [
    tag('xCaracAd', c.xCaracAd),
    tag('xCaracSer', c.xCaracSer),
    tag('xEmi', c.xEmi),
    gerarFluxo(c.fluxo),
    e && grupo('Entrega', [
      e.data.tpPer === '0' ? grupo('semData', [tag('tpPer', '0', OB)])
        : e.data.tpPer === '4' ? grupo('noPeriodo', [tag('tpPer', '4', OB), tag('dIni', e.data.dIni, OB), tag('dFim', e.data.dFim, OB)])
          : grupo('comData', [tag('tpPer', e.data.tpPer, OB), tag('dProg', e.data.dProg, OB)]),
      e.hora.tpHor === '0' ? grupo('semHora', [tag('tpHor', '0', OB)])
        : e.hora.tpHor === '4' ? grupo('noInter', [tag('tpHor', '4', OB), tag('hIni', e.hora.hIni, OB), tag('hFim', e.hora.hFim, OB)])
          : grupo('comHora', [tag('tpHor', e.hora.tpHor, OB), tag('hProg', e.hora.hProg, OB)]),
    ]),
    tag('origCalc', c.origCalc),
    tag('destCalc', c.destCalc),
    tag('xObs', c.xObs),
    ...obs('ObsCont'),
    ...obs('ObsFisco'),
  ]);
}

/** Emitente com CNPJ ou CPF e IE opcional (o `gerarEmit` da família exige CNPJ e IE: é do OS). */
export function gerarEmitCTe(e: EmitCTe): string {
  return grupo('emit', [
    doc(e),
    ie(e.IE),
    tag('IEST', digitos(e.IEST)),
    tag('xNome', e.xNome, OB),
    tag('xFant', e.xFant),
    grupo('enderEmit', [...endereco(e.enderEmit), tag('fone', digitos(e.enderEmit.fone))]),
    tag('CRT', e.CRT, OB),
    tag('ISUFEmit', e.ISUFEmit),
    tag('tpRegimeIBSCBS', e.tpRegimeIBSCBS),
  ]);
}

const ENDER = { rem: 'enderReme', exped: 'enderExped', receb: 'enderReceb', dest: 'enderDest' } as const;

export function gerarParticipante(nome: 'rem' | 'exped' | 'receb' | 'dest', p: Participante | undefined, tpAmb: '1' | '2'): string {
  return p ? grupo(nome, [
    docParticipante(p, p.ender),
    ie(p.IE),
    tag('xNome', tpAmb === '2' ? XNOME_HOMOLOGACAO : p.xNome, OB),
    nome === 'rem' && tag('xFant', p.xFant),
    tag('fone', digitos(p.fone)),
    nome === 'dest' && tag('ISUF', p.ISUF),
    gerarEnderecoPais(ENDER[nome], p.ender),
    tag('email', p.email),
  ]) : '';
}

export function gerarICMSCTe(i: ICMS | ICMS60): string {
  if (i.tipo !== 'ICMS60') return gerarICMS(i);
  return grupo('ICMS60', [
    tag('CST', i.CST, OB),
    tag('vBCSTRet', i.vBCSTRet, OB2),
    tag('vICMSSTRet', i.vICMSSTRet, OB2),
    tag('pICMSSTRet', i.pICMSSTRet, OB2),
    tag('vCred', i.vCred, V2),
    ...(i.vICMSDeson ? [tag('vICMSDeson', i.vICMSDeson, OB2), tag('cBenef', i.cBenef, OB)] : []),
  ]);
}

export function gerarICMSUFFim(u: ICMSUFFim | undefined, ctx: { UFIni: string; UFFim: string; indIEToma: string }): string {
  // Prestação interestadual para não contribuinte exige o grupo, mesmo zerado.
  const zeros = { vBCUFFim: 0, pFCPUFFim: 0, pICMSUFFim: 0, pICMSInter: 0, vFCPUFFim: 0, vICMSUFFim: 0, vICMSUFIni: 0 };
  const g = u ?? (ctx.UFIni !== ctx.UFFim && ctx.indIEToma === '9' ? zeros : undefined);
  return g ? grupo('ICMSUFFim', [
    tag('vBCUFFim', g.vBCUFFim, OB2),
    tag('pFCPUFFim', g.pFCPUFFim, OB2),
    tag('pICMSUFFim', g.pICMSUFFim, OB2),
    tag('pICMSInter', g.pICMSInter, OB2),
    tag('vFCPUFFim', g.vFCPUFFim, OB2),
    tag('vICMSUFFim', g.vICMSUFFim, OB2),
    tag('vICMSUFIni', g.vICMSUFIni, OB2),
  ]) : '';
}

export function gerarImp(imp: Imp, cte: Pick<CTe, 'ide' | 'emit'>): string {
  const { emit } = cte;
  return grupo('imp', [
    grupo('ICMS', [gerarICMSCTe(imp.ICMS)]),
    tag('vTotTrib', imp.vTotTrib, V2),
    tag('infAdFisco', imp.infAdFisco),
    gerarICMSUFFim(imp.ICMSUFFim, cte.ide),
    imp.IBSCBS && gerarIBSCBS(imp.IBSCBS, regrasSN(emit.CRT, emit.tpRegimeIBSCBS, emit.regrasNT2026005), CSTS_GIBSCBS),
    tag('vTotDFe', imp.vTotDFe, { obrigatorio: !!imp.IBSCBS, casas: 2 }),
  ]);
}

export function gerarPgtoVinc(p: Pgto[] | undefined): string {
  return grupo('pgtoVinc', (p ?? []).map((x) =>
    grupo('pgto', [
      tag('tpMeioPgto', x.tpMeioPgto, OB),
      tag('CNPJReceb', alfanum(x.CNPJReceb), OB),
      tag('CNPJBasePSP', alfanum(x.CNPJBasePSP), OB),
    ], { nPag: String(x.nPag), idTransacao: x.idTransacao }),
  ));
}

export function gerarInfCteComp(chaves: string[] | undefined): string {
  return (chaves ?? []).map((ch) => grupo('infCteComp', [tag('chCTe', ch, OB)])).join('');
}

/** De `<ide>` até `</pgtoVinc>`, sem `infCTeNorm`. */
export function gerarCabecalho(cte: CTe, cCT: number, cDV: string): string {
  const { ide } = cte;
  return [
    gerarIde(ide, cCT, cDV),
    gerarCompl(cte.compl),
    gerarEmitCTe(cte.emit),
    gerarParticipante('rem', cte.rem, ide.tpAmb),
    gerarParticipante('exped', cte.exped, ide.tpAmb),
    gerarParticipante('receb', cte.receb, ide.tpAmb),
    gerarParticipante('dest', cte.dest, ide.tpAmb),
    gerarVPrest(cte.vPrest),
    gerarImp(cte.imp, cte),
    gerarPgtoVinc(cte.pgtoVinc),
  ].join('');
}
