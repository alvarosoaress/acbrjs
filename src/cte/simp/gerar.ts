// Gera o XML do CT-e Simplificado (<CTeSimp>, modelo 57, tpCTe 5 e 6) sem assinatura,
// na ordem do XSD (TCTeSimp) e de ACBrCTe.XmlWriter.pas (ramo moCTeSimp de Gerar_InfCTe).
import type { CTeSimp, DetSimp, IBSCBSTot, IdeSimp, TomaSimp } from './model.ts';
import { contingencia, grupo, tag } from '../../comum/xml.ts';
import { dataHoraUF, gerarChave, gerarCodigo, regrasSN, ufDoCodigo, type RegrasSN } from '../../comum/util.ts';
import { ErroDFe } from '../../comum/erros.ts';
import { digitos, gerarAutXML, gerarIBSCBS, gerarInfRespTec, ie, OB, OB2, V2 } from '../grupos.ts';
import {
  docParticipante, gerarCompl, gerarEmitCTe, gerarEnderecoPais, gerarICMSCTe, gerarICMSUFFim, gerarIdeReforma, gerarPgtoVinc,
  XNOME_HOMOLOGACAO,
} from '../cabecalho.ts';
import { gerarCobr, gerarInfCarga, gerarInfCteSub, gerarInfUnidCarga, gerarInfUnidTransp } from '../carga.ts';
import { gerarInfModal } from '../modais.ts';

const NS = 'http://www.portalfiscal.inf.br/cte';
const MODELO = 57;
/** CST do IBS/CBS que liberam o gIBSCBS no 57. */
const CSTS_GIBSCBS = ['000', '200'];

function gerarIdeSimp(ide: IdeSimp, cCT: number, cDV: string): string {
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
    tag('UFIni', ide.UFIni, OB),
    tag('UFFim', ide.UFFim, OB),
    tag('retira', ide.retira, OB),
    tag('xDetRetira', ide.xDetRetira),
    // Só no offline (o ACBr também gera no 5, FS-DA, que o Simplificado não aceita).
    contingencia(ide, uf, ide.tpEmis === '2'),
    gerarIdeReforma(ide),
  ]);
}

function gerarTomaSimp(t: TomaSimp, tpAmb: '1' | '2'): string {
  return grupo('toma', [
    tag('toma', t.toma, OB),
    tag('indIEToma', t.indIEToma, OB),
    docParticipante(t, t.enderToma),
    ie(t.IE),
    tag('xNome', tpAmb === '2' ? XNOME_HOMOLOGACAO : t.xNome, OB),
    tag('fone', digitos(t.fone)),
    gerarEnderecoPais('enderToma', t.enderToma),
    tag('email', t.email),
  ]);
}

function gerarDocs(docs: DetSimp['docs']): string[] {
  if ('infNFe' in docs && 'infDocAnt' in docs) throw new ErroDFe('validacao', 'det: informe infNFe ou infDocAnt, não os dois');
  if ('infNFe' in docs) {
    return docs.infNFe.map((n) => {
      if (n.infUnidCarga?.length && n.infUnidTransp?.length) {
        throw new ErroDFe('validacao', 'det/infNFe: informe infUnidCarga ou infUnidTransp, não os dois');
      }
      return grupo('infNFe', [
        tag('chNFe', n.chNFe, OB), tag('PIN', n.PIN), tag('dPrev', n.dPrev),
        gerarInfUnidCarga(n.infUnidCarga), gerarInfUnidTransp(n.infUnidTransp),
      ]);
    });
  }
  return docs.infDocAnt.map((d) => grupo('infDocAnt', [
    tag('chCTe', d.chCTe, OB),
    tag('tpPrest', d.tpPrest, OB),
    ...(d.infNFeTranspParcial ?? []).map((ch) => grupo('infNFeTranspParcial', [tag('chNFe', ch, OB)])),
  ]));
}

const gerarDet = (d: DetSimp, i: number, sn: RegrasSN) => grupo('det', [
  tag('cMunIni', d.cMunIni, OB),
  tag('xMunIni', d.xMunIni, OB),
  tag('cMunFim', d.cMunFim, OB),
  tag('xMunFim', d.xMunFim, OB),
  tag('vPrest', d.vPrest, OB2),
  tag('vPrestLiq', d.vPrestLiq, V2),
  tag('vRec', d.vRec, OB2),
  ...(d.Comp ?? []).filter((c) => c.xNome.trim() && c.vComp !== 0)
    .map((c) => grupo('Comp', [tag('xNome', c.xNome, OB), tag('vComp', c.vComp, OB2)])),
  d.IBSCBS && gerarIBSCBS(d.IBSCBS, sn, CSTS_GIBSCBS),
  ...gerarDocs(d.docs),
], { nItem: String(i + 1) });

const estorno = (e: { vIBSEstCred: number; vCBSEstCred: number } | undefined) =>
  e && grupo('gEstornoCred', [tag('vIBSEstCred', e.vIBSEstCred, OB2), tag('vCBSEstCred', e.vCBSEstCred, OB2)]);

/** Como no BP-e TM: obrigatório quando algum det tem IBSCBS. */
function gerarIBSCBSTot(t: IBSCBSTot | undefined, sn: RegrasSN): string {
  if (!t) throw new ErroDFe('validacao', 'total.IBSCBSTot é obrigatório quando algum det tem IBSCBS');
  return grupo('IBSCBSTot', [
    tag('vBCIBSCBS', t.vBCIBSCBS, OB2),
    grupo('gIBS', [
      grupo('gIBSUF', [tag('vDif', t.gIBS.gIBSUF.vDif, OB2), tag('vDevTrib', t.gIBS.gIBSUF.vDevTrib, OB2), tag('vIBSUF', t.gIBS.gIBSUF.vIBSUF, OB2)]),
      grupo('gIBSMun', [tag('vDif', t.gIBS.gIBSMun.vDif, OB2), tag('vDevTrib', t.gIBS.gIBSMun.vDevTrib, OB2), tag('vIBSMun', t.gIBS.gIBSMun.vIBSMun, OB2)]),
      tag('vIBS', t.gIBS.vIBS, OB2),
    ]),
    grupo('gCBS', [tag('vDif', t.gCBS.vDif, OB2), tag('vDevTrib', t.gCBS.vDevTrib, OB2), tag('vCBS', t.gCBS.vCBS, OB2)]),
    (sn.gIBSSN || sn.gCBSSN) && grupo('gTribSN', [tag('vIBSSN', t.gTribSN?.vIBSSN ?? 0, OB2), tag('vCBSSN', t.gTribSN?.vCBSSN ?? 0, OB2)]),
    estorno(t.gEstornoCred),
  ]);
}

/** Gera o XML sem assinatura. A chave, o Id e o cDV são sempre recalculados; cCT ausente ou 0 é sorteado. */
export function gerarCTeSimp(cte: CTeSimp): string {
  const { ide, emit, imp, total } = cte;
  if (!['1', '2', '4', '7', '8'].includes(ide.tpEmis)) throw new ErroDFe('validacao', `tpEmis ${ide.tpEmis} não é aceito no CT-e Simplificado`);
  if (!['01', '02', '03'].includes(ide.modal)) throw new ErroDFe('validacao', `modal ${ide.modal} não é aceito no CT-e Simplificado (só 01, 02 e 03)`);
  if (ide.tpCTe !== '5' && ide.tpCTe !== '6') throw new ErroDFe('validacao', `tpCTe ${ide.tpCTe} não é de CT-e Simplificado (5 ou 6)`);
  if (ide.tpCTe === '6' && !cte.infCteSub) throw new ErroDFe('validacao', 'infCteSub é obrigatório quando tpCTe é 6');
  if (ide.tpCTe === '5' && cte.infCteSub) throw new ErroDFe('validacao', 'infCteSub só com tpCTe 6');
  if (!cte.det.length || cte.det.length > 999) throw new ErroDFe('validacao', 'det deve ter de 1 a 999 itens');

  const cCT = ide.cCT || gerarCodigo(ide.nCT);
  const chave = gerarChave({
    cUF: ide.cUF, dhEmi: ide.dhEmi, cnpj: emit.CNPJ ?? emit.CPF ?? '', modelo: MODELO,
    serie: ide.serie, numero: ide.nCT, tpEmis: ide.tpEmis, codigo: cCT,
  });
  const sn = regrasSN(emit.CRT, emit.tpRegimeIBSCBS, emit.regrasNT2026005);
  const temIBSCBS = cte.det.some((d) => d.IBSCBS);

  const infCte = grupo('infCte', [
    gerarIdeSimp(ide, cCT, chave.slice(-1)),
    gerarCompl(cte.compl),
    gerarEmitCTe(emit),
    gerarTomaSimp(cte.toma, ide.tpAmb),
    gerarInfCarga(cte.infCarga),
    ...cte.det.map((d, i) => gerarDet(d, i, sn)),
    gerarInfModal(cte.infModal, ide.modal),
    gerarCobr(cte.cobr),
    // gerarInfCteSub só gera com o tpCTe do substituto normal (3); o 6 é o substituto do Simplificado.
    ide.tpCTe === '6' && gerarInfCteSub(cte.infCteSub, '3'),
    // Sem IBSCBS nem vTotDFe: no Simplificado eles vão em det e em total.
    grupo('imp', [
      grupo('ICMS', [gerarICMSCTe(imp.ICMS)]),
      tag('vTotTrib', imp.vTotTrib, V2),
      tag('infAdFisco', imp.infAdFisco),
      gerarICMSUFFim(imp.ICMSUFFim, { UFIni: ide.UFIni, UFFim: ide.UFFim, indIEToma: cte.toma.indIEToma }),
    ]),
    gerarPgtoVinc(cte.pgtoVinc),
    grupo('total', [
      tag('vTPrest', total.vTPrest, OB2),
      tag('vTPrestLiq', total.vTPrestLiq, V2),
      tag('vTRec', total.vTRec, OB2),
      temIBSCBS && gerarIBSCBSTot(total.IBSCBSTot, sn),
      tag('vTotDFe', total.vTotDFe, { obrigatorio: temIBSCBS, casas: 2 }),
    ]),
    gerarAutXML(cte.autXML),
    gerarInfRespTec(cte.infRespTec),
  ], { versao: '4.00', Id: `CTe${chave}` });
  return `<CTeSimp xmlns="${NS}">${infCte}</CTeSimp>`;
}
