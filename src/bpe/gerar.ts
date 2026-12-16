// Gera o XML do BP-e TM 1.00 sem assinatura, na ordem de ACBrBPeXmlWriter.pas e do XSD.
import type { BPeTM, Det, DetBPeTM, Documento, GIBSCBS, IBSCBS, IBSCBSTot, ICMS, Ide, TribSN } from './model.ts';
import { contingencia, grupo, tag } from '../comum/xml.ts';
import { dataHoraUF, gerarChave, gerarCodigo, regrasSN, ufDoCodigo } from '../comum/util.ts';
import type { RegrasSN } from '../comum/util.ts';
import { ErroDFe } from '../comum/erros.ts';

const NS = 'http://www.portalfiscal.inf.br/bpe';
const MODELO = 63;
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

function gerarIde(ide: Ide, cBP: number, cDV: string): string {
  return grupo('ide', [
    tag('cUF', ide.cUF, OB),
    tag('tpAmb', ide.tpAmb, OB),
    tag('mod', MODELO, OB),
    tag('serie', ide.serie, OB),
    tag('nBP', ide.nBP, OB),
    tag('cBP', String(cBP).padStart(8, '0'), OB),
    tag('cDV', cDV, OB),
    tag('modal', ide.modal, OB),
    tag('dhEmi', dataHoraUF(ide.dhEmi, ufDoCodigo(ide.cUF)), OB),
    tag('dCompet', ide.dCompet, OB),
    tag('tpEmis', ide.tpEmis, OB),
    tag('verProc', ide.verProc, OB),
    tag('tpBPe', '4', OB),
    tag('CFOP', ide.CFOP, OB),
    contingencia(ide, ufDoCodigo(ide.cUF)),
  ]);
}

function gerarEmit(e: BPeTM['emit']): string {
  const end = e.enderEmit;
  return grupo('emit', [
    tag('CNPJ', alfanum(e.CNPJ), OB),
    tag('IE', e.IE.trim() === 'ISENTO' ? 'ISENTO' : digitos(e.IE), OB),
    tag('IEST', digitos(e.IEST)),
    tag('xNome', e.xNome, OB),
    tag('xFant', e.xFant),
    // O ACBr sempre gera IM e CNAE; o XSD aceita o par ausente.
    ...(e.IM || e.CNAE ? [tag('IM', e.IM, OB), tag('CNAE', digitos(e.CNAE), OB)] : []),
    tag('CRT', e.CRT, OB),
    grupo('enderEmit', [
      tag('xLgr', end.xLgr, OB),
      tag('nro', end.nro, OB),
      tag('xCpl', end.xCpl),
      tag('xBairro', end.xBairro, OB),
      tag('cMun', end.cMun, OB),
      tag('xMun', end.xMun, OB),
      tag('CEP', digitos(end.CEP)),
      tag('UF', end.UF, OB),
      tag('fone', digitos(end.fone)),
      tag('email', end.email),
    ]),
    tag('TAR', e.TAR),
    tag('ISUFEmit', e.ISUFEmit),
    tag('tpRegimeIBSCBS', e.tpRegimeIBSCBS),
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
      // No TM o ACBr gera vCred sempre, mesmo zerado.
      return grupo(i.tipo, [
        tag('CST', i.CST, OB), tag('pRedBC', i.pRedBC, V2), tag('vBC', i.vBC, OB2),
        tag('pICMS', i.pICMS, OB2), tag('vICMS', i.vICMS, OB2), tag('vCred', i.vCred ?? 0, OB2), ...deson(i),
      ]);
    case 'ICMSSN':
      return grupo(i.tipo, [tag('CST', i.CST, OB), tag('indSN', i.indSN, OB)]);
  }
}

type Ajustes = Pick<GIBSCBS['gCBS'], 'gDif' | 'gDevTrib' | 'gRed'>;

const ajustes = (a: Ajustes) => [
  a.gDif && grupo('gDif', [tag('pDif', a.gDif.pDif, OB4), tag('vDif', a.gDif.vDif, OB2)]),
  a.gDevTrib && grupo('gDevTrib', [tag('pDevTrib', a.gDevTrib.pDevTrib, { casas: 4 }), tag('vDevTrib', a.gDevTrib.vDevTrib, OB2)]),
  a.gRed && grupo('gRed', [tag('pRedAliq', a.gRed.pRedAliq, OB4), tag('pAliqEfet', a.gRed.pAliqEfet, OB4)]),
];

const estorno = (e: { vIBSEstCred: number; vCBSEstCred: number } | undefined) =>
  e && grupo('gEstornoCred', [tag('vIBSEstCred', e.vIBSEstCred, OB2), tag('vCBSEstCred', e.vCBSEstCred, OB2)]);

// Como no ACBr: cada subgrupo sai pelas regras da NT 2026/005, mesmo zerado; o informado fora delas é descartado.
const gerarTribSN = (t: TribSN | undefined, sn: RegrasSN) => (sn.gIBSSN || sn.gCBSSN) && grupo('gTribSN', [
  sn.gIBSSN && grupo('gIBSSN', [tag('pIBSSN', t?.gIBSSN?.pIBSSN ?? 0, OB4), tag('vIBSSN', t?.gIBSSN?.vIBSSN ?? 0, OB2)]),
  sn.gCBSSN && grupo('gCBSSN', [tag('pCBSSN', t?.gCBSSN?.pCBSSN ?? 0, OB4), tag('vCBSSN', t?.gCBSSN?.vCBSSN ?? 0, OB2)]),
]);

function gerarIBSCBS(i: IBSCBS, sn: RegrasSN): string {
  // Como no ACBr: no TM, gIBSCBS só sai com CST 200; nos outros é descartado.
  const g = sn.gIBSCBS && i.CST === '200' ? i.gIBSCBS : undefined;
  const reg = g?.gTribRegular;
  return grupo('IBSCBS', [
    tag('CST', i.CST, OB),
    tag('cClassTrib', i.cClassTrib, OB),
    tag('indDoacao', i.indDoacao ? '1' : undefined),
    g && grupo('gIBSCBS', [
      tag('vBC', g.vBC, OB2),
      grupo('gIBSUF', [tag('pIBSUF', g.gIBSUF.pIBSUF, OB4), ...ajustes(g.gIBSUF), tag('vIBSUF', g.gIBSUF.vIBSUF, OB2)]),
      grupo('gIBSMun', [tag('pIBSMun', g.gIBSMun.pIBSMun, OB4), ...ajustes(g.gIBSMun), tag('vIBSMun', g.gIBSMun.vIBSMun, OB2)]),
      tag('vIBS', g.vIBS, OB2),
      grupo('gCBS', [tag('pCBS', g.gCBS.pCBS, OB4), ...ajustes(g.gCBS), tag('vCBS', g.gCBS.vCBS, OB2)]),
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
    ]),
    gerarTribSN(i.gTribSN, sn),
    estorno(i.gEstornoCred),
  ]);
}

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
    (sn.gIBSSN || sn.gCBSSN) &&
      grupo('gTribSN', [tag('vIBSSN', t.gTribSN?.vIBSSN ?? 0, OB2), tag('vCBSSN', t.gTribSN?.vCBSSN ?? 0, OB2)]),
    estorno(t.gEstornoCred),
  ]);
}

function gerarDet(d: Det, sn: RegrasSN): string {
  const contador = d.nContInicio || d.nContFim;
  return grupo('det', [
    tag('cMunIni', d.cMunIni, OB),
    tag('cMunFim', d.cMunFim),
    contador && tag('nContInicio', d.nContInicio, OB),
    contador && tag('nContFim', d.nContFim, OB),
    tag('qPass', d.qPass, OB),
    tag('vBP', d.vBP, OB2),
    tag('vBPLiq', d.vBPLiq, V2),
    // O XSD põe infAdFisco ao lado de ICMS; o ACBr o põe dentro de ICMS.
    grupo('imp', [grupo('ICMS', [gerarICMS(d.imp.ICMS)]), tag('infAdFisco', d.imp.infAdFisco), d.imp.IBSCBS && gerarIBSCBS(d.imp.IBSCBS, sn)]),
    ...d.Comp.map((c) => grupo('Comp', [tag('xNome', c.xNome, OB), tag('qComp', String(c.qComp).padStart(5, '0'), OB)])),
  ], { nViagem: String(d.nViagem) });
}

const gerarDetBPeTM = (e: DetBPeTM, sn: RegrasSN) =>
  grupo('detBPeTM', [
    tag('UFIniViagem', e.UFIniViagem, OB),
    tag('UFFimViagem', e.UFFimViagem),
    tag('placa', e.placa),
    tag('prefixo', e.prefixo),
    ...e.det.map((d) => gerarDet(d, sn)),
  ], { idEqpCont: String(e.idEqpCont) });

/** Gera o XML sem assinatura. A chave, o Id e o cDV são sempre recalculados; cBP ausente ou 0 é sorteado. */
export function gerarBPeTM(bpe: BPeTM): string {
  const { ide, emit, total, infAdic, infRespTec } = bpe;
  const cBP = ide.cBP || gerarCodigo(ide.nBP);
  const chave = gerarChave({
    cUF: ide.cUF, dhEmi: ide.dhEmi, cnpj: emit.CNPJ, modelo: MODELO,
    serie: ide.serie, numero: ide.nBP, tpEmis: ide.tpEmis, codigo: cBP,
  });
  const temIBSCBS = bpe.detBPeTM.some((e) => e.det.some((d) => d.imp.IBSCBS));
  const sn = regrasSN(emit.CRT, emit.tpRegimeIBSCBS, emit.regrasNT2026005);

  const infBPe = grupo('infBPe', [
    gerarIde(ide, cBP, chave.slice(-1)),
    gerarEmit(emit),
    ...bpe.detBPeTM.map((e) => gerarDetBPeTM(e, sn)),
    grupo('total', [
      tag('qPass', total.qPass, OB),
      tag('vBP', total.vBP, OB2),
      tag('vBPLiq', total.vBPLiq, V2),
      grupo('ICMSTot', [tag('vBC', total.ICMSTot.vBC, OB2), tag('vICMS', total.ICMSTot.vICMS, OB2)]),
      // Como no ACBr: IBSCBSTot só sai se algum item tiver IBSCBS.
      temIBSCBS && gerarIBSCBSTot(total.IBSCBSTot, sn),
      // ACBR-10278: com IBSCBSTot, vTotDFe sai mesmo zerado (gratuidade).
      tag('vTotDFe', total.vTotDFe, { obrigatorio: temIBSCBS, casas: 2 }),
    ]),
    ...(bpe.autXML ?? []).map((a) => grupo('autXML', [doc(a)])),
    infAdic && grupo('infAdic', [tag('infAdFisco', infAdic.infAdFisco), tag('infCpl', infAdic.infCpl)]),
    infRespTec && grupo('infRespTec', [
      tag('CNPJ', alfanum(infRespTec.CNPJ), OB),
      tag('xContato', infRespTec.xContato, OB),
      tag('email', infRespTec.email, OB),
      tag('fone', digitos(infRespTec.fone), OB),
    ]),
  ], { Id: `BPe${chave}`, versao: '1.00' });

  return `<BPeTM xmlns="${NS}">${infBPe}</BPeTM>`;
}

/** Chave de acesso tirada do `Id` de `infBPe`. */
export function chaveDoXML(xml: string): string {
  const m = xml.match(/Id="BPe([0-9A-Z]{44})"/);
  if (!m) throw new ErroDFe('validacao', 'Id="BPe…" não encontrado no XML');
  return m[1]!;
}
