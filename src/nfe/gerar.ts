// Gera o XML da NF-e 4.00 sem assinatura, na ordem de ACBrNFe.XmlWriter.pas.
import type {
  Cobr, Deson, Dest, Det, DetPag, Dif, Efet, Emit, Endereco, FCP, FCPDif, FCPST, FCPSTRet, GCredPres, GIBSCBS, IBSCBS,
  IBSCBSTot, ICMS, ICMSUFDest, Ide, Imposto, InfAdic, IPI, IS, LocalRetiradaEntrega, NFe, NFref, Obs, PISCOFINS, PISCOFINSST,
  Prod, ST, STDeson, Total, Transp, Veiculo,
} from './model.ts';
import { ErroDFe } from '../comum/erros.ts';
import { contingencia, grupo, tag } from '../comum/xml.ts';
import { dataHoraUF, gerarChave, gerarCodigo, regrasSN, ufDoCodigo } from '../comum/util.ts';
import type { RegrasSN } from '../comum/util.ts';

const NS = 'http://www.portalfiscal.inf.br/nfe';
const MODELO = 55;
const OB = { obrigatorio: true };
const V2 = { casas: 2 };
const V3 = { casas: 3 };
const V4 = { casas: 4 };
const OB2 = { obrigatorio: true, casas: 2 };
const OB4 = { obrigatorio: true, casas: 4 };
const OB10 = { obrigatorio: true, casas: 10 };
const SEM_GTIN = 'SEM GTIN';
const HOM_NOME_DEST = 'NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';

const digitos = (s: string | undefined) => s?.replace(/\D/g, '');
const alfanum = (s: string | undefined) => s?.replace(/[^0-9A-Za-z]/g, '').toUpperCase();

/** Até 11 caracteres é CPF; o resto é CNPJ. `zeros` completa à esquerda, como o ACBr. */
function doc(v: string | undefined, zeros = true): string {
  const d = alfanum(v?.trim()) ?? '';
  const cpf = d.length > 0 && d.length <= 11;
  return tag(cpf ? 'CPF' : 'CNPJ', zeros && d ? d.padStart(cpf ? 11 : 14, '0') : d, OB);
}

/** "ISENTO" passa como está, o resto fica só com dígitos. */
const ie = (v: string | undefined, op = {}) => tag('IE', v === 'ISENTO' ? v : digitos(v), op);

const exterior = (e: Endereco) => !!e.cPais && e.cPais !== '1058';

/** De xLgr a UF. Endereço no exterior troca município e UF pelos códigos fixos. */
function logradouro(e: Endereco): string[] {
  const fora = exterior(e);
  return [
    tag('xLgr', e.xLgr, OB),
    tag('nro', e.nro, OB),
    tag('xCpl', e.xCpl),
    tag('xBairro', e.xBairro, OB),
    tag('cMun', fora ? '9999999' : e.cMun, OB),
    tag('xMun', fora ? 'EXTERIOR' : e.xMun, OB),
    tag('UF', fora ? 'EX' : e.UF, OB),
  ];
}

const cep = (v: string | undefined, op = {}) => tag('CEP', digitos(v)?.padStart(8, '0'), op);

function gerarNFref(r: NFref): string {
  if ('refNFe' in r) return grupo('NFref', [tag('refNFe', r.refNFe, OB)]);
  if ('refNFeSig' in r) return grupo('NFref', [tag('refNFeSig', r.refNFeSig, OB)]);
  if ('refCTe' in r) return grupo('NFref', [tag('refCTe', r.refCTe, OB)]);
  if ('refNF' in r) {
    const n = r.refNF;
    return grupo('NFref', [grupo('refNF', [
      tag('cUF', n.cUF, OB), tag('AAMM', n.AAMM, OB), tag('CNPJ', alfanum(n.CNPJ), OB),
      tag('mod', n.mod, OB), tag('serie', n.serie, OB), tag('nNF', n.nNF, OB),
    ])]);
  }
  if ('refNFP' in r) {
    const n = r.refNFP;
    return grupo('NFref', [grupo('refNFP', [
      tag('cUF', n.cUF, OB), tag('AAMM', n.AAMM, OB), doc(n.CNPJCPF), tag('IE', n.IE, OB),
      tag('mod', n.mod, OB), tag('serie', n.serie, OB), tag('nNF', n.nNF, OB),
    ])]);
  }
  const e = r.refECF;
  return grupo('NFref', [grupo('refECF', [
    tag('mod', e.mod, OB),
    tag('nECF', digitos(e.nECF)?.padStart(3, '0'), OB),
    tag('nCOO', digitos(e.nCOO)?.padStart(6, '0'), OB),
  ])]);
}

function gerarIde(ide: Ide, cNF: number, cDV: string): string {
  const uf = ufDoCodigo(ide.cUF);
  return grupo('ide', [
    tag('cUF', ide.cUF, OB),
    tag('cNF', String(cNF).padStart(8, '0'), OB),
    tag('natOp', ide.natOp, OB),
    tag('mod', MODELO, OB),
    tag('serie', ide.serie, OB),
    tag('nNF', ide.nNF, OB),
    tag('dhEmi', dataHoraUF(ide.dhEmi, uf), OB),
    ide.dhSaiEnt && tag('dhSaiEnt', dataHoraUF(ide.dhSaiEnt, uf)),
    tag('dPrevEntrega', ide.dPrevEntrega),
    tag('tpNF', ide.tpNF, OB),
    tag('idDest', ide.idDest, OB),
    tag('cMunFG', ide.cMunFG, OB),
    tag('cMunFGIBS', ide.cMunFGIBS),
    tag('tpImp', ide.tpImp, OB),
    tag('tpEmis', ide.tpEmis, OB),
    tag('cDV', cDV, OB),
    tag('tpAmb', ide.tpAmb, OB),
    tag('finNFe', ide.finNFe, OB),
    ide.finNFe === '6' && tag('tpNFDebito', ide.tpNFDebito),
    ide.finNFe === '5' && tag('tpNFCredito', ide.tpNFCredito),
    tag('indFinal', ide.indFinal, OB),
    tag('indPres', ide.indPres, OB),
    tag('indIntermed', ide.indIntermed),
    tag('cIndOp', ide.cIndOp),
    tag('procEmi', ide.procEmi, OB),
    tag('verProc', ide.verProc, OB),
    contingencia(ide, uf),
    ...(ide.NFref ?? []).map(gerarNFref),
    redutor(ide) > 0 && grupo('gCompraGov', [
      tag('tpEnteGov', ide.gCompraGov!.tpEnteGov, OB), tag('pRedutor', ide.gCompraGov!.pRedutor, OB4),
      tag('tpOperGov', ide.gCompraGov!.tpOperGov, OB), ...(ide.gCompraGov!.refDFeAnt ?? []).map((c) => tag('refDFeAnt', c, OB)),
    ]),
    // ide/gPagAntecipado não sai mais (regra BC01-10): foi para o item.
  ]);
}

const redutor = (ide: Ide) => ide.gCompraGov?.pRedutor ?? 0;

/** CPF ou CNPJ adicional, pelo tamanho. */
function identificacaoAdicional(v: string | undefined): string {
  const d = alfanum(v?.trim());
  if (!d) return '';
  return grupo('gIdentificacaoAdicional', [tag(d.length <= 11 ? 'CPFAdicional' : 'CNPJAdicional', d, OB)]);
}

function gerarEmit(emit: Emit): string {
  const e = emit.enderEmit;
  return grupo('emit', [
    doc(emit.CNPJCPF),
    tag('xNome', emit.xNome, OB),
    tag('xFant', emit.xFant),
    // O emitente é sempre do Brasil: cPais fixo e sem troca de município.
    grupo('enderEmit', [
      ...logradouro({ ...e, cPais: undefined }),
      cep(e.CEP, OB), tag('cPais', '1058'), tag('xPais', e.xPais), tag('fone', digitos(e.fone)),
    ]),
    // Sem IE (contribuinte só do IBS/CBS) a tag não sai; o ACBr a gera vazia, o que reprova no XSD.
    ie(emit.IE?.trim()),
    tag('IEST', emit.IEST),
    tag('IM', emit.IM),
    emit.IM && tag('CNAE', emit.CNAE),
    tag('CRT', emit.CRT, OB),
    tag('tpRegimeIBSCBS', emit.tpRegimeIBSCBS),
    tag('ISUFEmit', emit.ISUFEmit),
    identificacaoAdicional(emit.gIdentificacaoAdicional),
    grupo('gContranotaPR', [tag('cIndOpCN', emit.cIndOpCN)]),
  ]);
}

function gerarDest(dest: Dest, tpAmb: Ide['tpAmb']): string {
  const e = dest.enderDest;
  return grupo('dest', [
    // Estrangeiro sem documento leva a tag vazia, que o XSD aceita e tag() não gera.
    dest.idEstrangeiro || exterior(e)
      ? tag('idEstrangeiro', dest.idEstrangeiro) || '<idEstrangeiro></idEstrangeiro>'
      : doc(dest.CNPJCPF),
    tag('xNome', tpAmb === '2' ? HOM_NOME_DEST : dest.xNome, OB),
    grupo('enderDest', [
      ...logradouro(e), cep(e.CEP), tag('cPais', e.cPais), tag('xPais', e.xPais), tag('fone', digitos(e.fone)),
    ]),
    tag('indIEDest', dest.indIEDest, OB),
    dest.indIEDest !== '2' && ie(dest.IE),
    tag('ISUF', dest.ISUF),
    tag('IM', dest.IM),
    tag('email', dest.email),
    tag('cCIBObra', dest.cCIBObra),
    identificacaoAdicional(dest.gIdentificacaoAdicional),
  ]);
}

function gerarLocal(nome: 'retirada' | 'entrega', l: LocalRetiradaEntrega | undefined): string {
  if (!l?.xLgr?.trim()) return '';
  return grupo(nome, [
    doc(l.CNPJCPF, false),
    tag('xNome', l.xNome),
    ...logradouro(l),
    cep(l.CEP),
    tag('cPais', l.cPais),
    tag('xPais', l.xPais),
    tag('fone', digitos(l.fone)),
    tag('email', l.email),
    tag('IE', digitos(l.IE)),
  ]);
}

function gerarProd(p: Prod): string {
  const cest = digitos(p.CEST);
  if ((p.gCred?.length ?? 0) > 4) throw new ErroDFe('validacao', 'gCred: no máximo 4 por item');
  return grupo('prod', [
    tag('cProd', p.cProd, OB),
    tag('cEAN', p.cEAN?.trim() || SEM_GTIN, OB),
    tag('cBarra', p.cBarra),
    tag('xProd', p.xProd, OB),
    tag('NCM', p.NCM, OB),
    ...(cest ? [tag('CEST', cest), tag('indEscala', p.indEscala), tag('CNPJFab', p.CNPJFab)] : []),
    tag('cBenef', p.cBenef),
    ...(p.gCred ?? []).map((g) => grupo('gCred', [
      tag('cCredPresumido', g.cCredPresumido, OB), tag('pCredPresumido', g.pCredPresumido, OB4), tag('vCredPresumido', g.vCredPresumido, OB2),
    ])),
    tag('EXTIPI', p.EXTIPI),
    tag('nDPI', p.nDPI),
    tag('CFOP', digitos(p.CFOP), OB),
    tag('uCom', p.uCom, OB),
    tag('qCom', p.qCom, OB4),
    tag('vUnCom', p.vUnCom, OB10),
    tag('vProd', p.vProd, OB2),
    tag('vUnComLiq', p.vUnComLiq, { casas: 10 }),
    tag('vProdLiq', p.vProdLiq, V2),
    tag('cEANTrib', p.cEANTrib?.trim() || SEM_GTIN, OB),
    tag('cBarraTrib', p.cBarraTrib),
    tag('uTrib', p.uTrib, OB),
    tag('qTrib', p.qTrib, OB4),
    tag('vUnTrib', p.vUnTrib, OB10),
    tag('vFrete', p.vFrete, V2),
    tag('vSeg', p.vSeg, V2),
    tag('vDesc', p.vDesc, V2),
    tag('vOutro', p.vOutro, V2),
    tag('indTot', p.indTot, OB),
    tag('indBemMovelUsado', p.indBemMovelUsado),
    tag('cAtivSN', p.cAtivSN),
    tag('xPed', p.xPed),
    tag('nItemPed', digitos(p.nItemPed)),
    tag('nFCI', p.nFCI),
    !!p.identProd && grupo('identProd', [
      tag('tpIdentProd', p.identProd.tpIdentProd), tag('cIdentProd', p.identProd.cIdentProd),
      tag('indAutomotor', p.identProd.indAutomotor),
    ]),
  ]);
}

// Blocos do ICMS: saem inteiros quando um dos valores é maior que zero.
// Dentro do bloco os três valores do FCP são obrigatórios no XSD: zero sai 0.00.
const algum = (...v: (number | undefined)[]) => v.some((x) => (x ?? 0) > 0);
const op = (obrigatorio: boolean, casas: number) => ({ obrigatorio, casas });

/** modBC, pRedBC (CST 20 e 70), vBC, pICMS, vICMS. */
const proprio = (i: { modBC?: string; pRedBC?: number; vBC?: number; pICMS?: number; vICMS?: number }) => [
  tag('modBC', i.modBC, OB), i.pRedBC !== undefined && tag('pRedBC', i.pRedBC, OB4),
  tag('vBC', i.vBC, OB2), tag('pICMS', i.pICMS, OB4), tag('vICMS', i.vICMS, OB2),
];

const fcp = (i: FCP) => algum(i.vBCFCP, i.pFCP, i.vFCP)
  ? [tag('vBCFCP', i.vBCFCP ?? 0, OB2), tag('pFCP', i.pFCP ?? 0, OB4), tag('vFCP', i.vFCP ?? 0, OB2)] : [];

const fcpST = (i: FCPST) => algum(i.vBCFCPST, i.pFCPST, i.vFCPST)
  ? [tag('vBCFCPST', i.vBCFCPST ?? 0, OB2), tag('pFCPST', i.pFCPST ?? 0, OB4), tag('vFCPST', i.vFCPST ?? 0, OB2)] : [];

const fcpDif = (i: FCPDif) => algum(i.pFCPDif, i.vFCPDif, i.vFCPEfet)
  ? [tag('pFCPDif', i.pFCPDif ?? 0, OB4), tag('vFCPDif', i.vFCPDif ?? 0, OB2), tag('vFCPEfet', i.vFCPEfet, V2)] : [];

const fcpSTRet = (i: FCPSTRet) => algum(i.vBCFCPSTRet, i.pFCPSTRet, i.vFCPSTRet)
  ? [tag('vBCFCPSTRet', i.vBCFCPSTRet ?? 0, OB2), tag('pFCPSTRet', i.pFCPSTRet ?? 0, OB4), tag('vFCPSTRet', i.vFCPSTRet ?? 0, OB2)] : [];

const efet = (i: Efet) => algum(i.pRedBCEfet, i.vBCEfet, i.pICMSEfet, i.vICMSEfet)
  ? [tag('pRedBCEfet', i.pRedBCEfet ?? 0, OB4), tag('vBCEfet', i.vBCEfet ?? 0, OB2), tag('pICMSEfet', i.pICMSEfet ?? 0, OB4), tag('vICMSEfet', i.vICMSEfet ?? 0, OB2)] : [];

const deson = (i: Deson) => algum(i.vICMSDeson)
  ? [tag('vICMSDeson', i.vICMSDeson, OB2), tag('motDesICMS', i.motDesICMS, OB), tag('indDeduzDeson', i.indDeduzDeson)] : [];

const stDeson = (i: STDeson) => algum(i.vICMSSTDeson)
  ? [tag('vICMSSTDeson', i.vICMSSTDeson, OB2), tag('motDesICMSST', i.motDesICMSST, OB)] : [];

const dif = (i: Dif) => algum(i.vICMSOp, i.pDif, i.vICMSDif)
  ? [tag('vICMSOp', i.vICMSOp ?? 0, OB2), tag('pDif', i.pDif ?? 0, OB4), tag('vICMSDif', i.vICMSDif ?? 0, OB2)] : [];

/** `casasMVA` 2 é o CST 90, como no ACBr. */
const st = (i: Partial<ST>, casasMVA = 4) => [
  tag('modBCST', i.modBCST, OB), tag('pMVAST', i.pMVAST, { casas: casasMVA }), tag('pRedBCST', i.pRedBCST, V4),
  tag('vBCST', i.vBCST ?? 0, OB2), tag('pICMSST', i.pICMSST ?? 0, OB4), tag('vICMSST', i.vICMSST ?? 0, OB2),
];

function camposICMS(i: Exclude<ICMS, { tipo: 'PrevistoPagtoAntecip' }>, cUF: number): (string | false)[] {
  switch (i.tipo) {
    case '00': return [...proprio(i), ...fcp(i).slice(1)]; // sem vBCFCP
    case '10': return [...proprio(i), ...fcp(i), ...st(i), ...fcpST(i), ...stDeson(i)];
    case '20': return [...proprio(i), ...fcp(i), ...deson(i)];
    case '30': return [...st(i), ...fcpST(i), ...deson(i)];
    case '40': return deson(i);
    case '51': {
      // RJ, SP e PR exigem os valores mesmo zerados.
      const ob = [33, 35, 41].includes(cUF);
      return [
        tag('modBC', i.modBC), tag('pRedBC', i.pRedBC ?? 0, op(ob, 4)), tag('cBenefRBC', i.cBenefRBC),
        tag('vBC', i.vBC ?? 0, op(ob, 2)), tag('pICMS', i.pICMS ?? 0, op(ob, 4)), tag('vICMSOp', i.vICMSOp ?? 0, op(ob, 2)),
        tag('pDif', i.pDif ?? 0, op(ob, 4)), tag('vICMSDif', i.vICMSDif ?? 0, op(ob, 2)), tag('vICMS', i.vICMS ?? 0, op(ob, 2)),
        ...fcp(i), ...fcpDif(i),
      ];
    }
    case '60': case 'SN500': return [
      ...(algum(i.vBCSTRet, i.pST, i.vICMSSubstituto, i.vICMSSTRet) ? [
        tag('vBCSTRet', i.vBCSTRet ?? 0, OB2), tag('pST', i.pST ?? 0, OB4),
        tag('vICMSSubstituto', i.vICMSSubstituto, V2), tag('vICMSSTRet', i.vICMSSTRet ?? 0, OB2),
      ] : []),
      ...fcpSTRet(i), ...efet(i),
    ];
    case '70': return [...proprio(i), ...fcp(i), ...st(i), ...fcpST(i), ...deson(i), ...stDeson(i)];
    case '90': return [
      ...(algum(i.vBC, i.vICMS) ? [
        tag('modBC', i.modBC, OB), tag('vBC', i.vBC ?? 0, OB2), tag('pRedBC', i.pRedBC, V4), tag('cBenefRBC', i.cBenefRBC),
        tag('pICMS', i.pICMS ?? 0, OB4), ...dif(i), tag('vICMS', i.vICMS ?? 0, OB2),
      ] : []),
      ...fcp(i), ...fcpDif(i),
      ...(algum(i.vBCST, i.vICMSST, i.pICMSST) ? st(i, 2) : []),
      ...fcpST(i), ...deson(i), ...stDeson(i),
    ];
    case 'Part': {
      // Na partilha do CST 10 o ICMS próprio e o ST saem sempre; na do 90, só com valor.
      const p10 = i.CST === '10';
      return [
        ...(p10 || algum(i.vBC, i.vICMS) ? [
          tag('modBC', i.modBC, OB), tag('vBC', i.vBC ?? 0, OB2), tag('pRedBC', i.pRedBC, p10 ? V2 : V4),
          tag('pICMS', i.pICMS ?? 0, OB4), tag('vICMS', i.vICMS ?? 0, OB2),
        ] : []),
        ...(p10 || algum(i.vBCST, i.vICMSST, i.pICMSST) ? st(i, p10 ? 4 : 2) : []),
        ...fcpST(i), tag('pBCOp', i.pBCOp, OB4), tag('UFST', i.UFST, OB), ...deson(i),
      ];
    }
    case 'ST': return [
      tag('vBCSTRet', i.vBCSTRet, OB2), tag('pST', i.pST, V4), tag('vICMSSubstituto', i.vICMSSubstituto, V2),
      tag('vICMSSTRet', i.vICMSSTRet, OB2), ...fcpSTRet(i),
      tag('vBCSTDest', i.vBCSTDest, OB2), tag('vICMSSTDest', i.vICMSSTDest, OB2), ...efet(i),
    ];
    case '02': return [tag('qBCMono', i.qBCMono, OB4), tag('adRemICMS', i.adRemICMS, OB4), tag('vICMSMono', i.vICMSMono, OB2)];
    case '15': return [
      tag('qBCMono', i.qBCMono, OB4), tag('adRemICMS', i.adRemICMS, OB4), tag('vICMSMono', i.vICMSMono, OB2),
      tag('qBCMonoReten', i.qBCMonoReten, OB4), tag('adRemICMSReten', i.adRemICMSReten, OB4), tag('vICMSMonoReten', i.vICMSMonoReten, OB2),
      ...(algum(i.pRedAdRem) ? [tag('pRedAdRem', i.pRedAdRem, OB2), tag('motRedAdRem', i.motRedAdRem, OB)] : []),
    ];
    case '53': return [
      tag('qBCMono', i.qBCMono, OB4), tag('adRemICMS', i.adRemICMS, V4), tag('vICMSMonoOp', i.vICMSMonoOp, V2),
      tag('pDif', i.pDif, i.pDif === 100 ? V2 : V4), // 100 sai com 2 casas, como no ACBr
      tag('vICMSMonoDif', i.vICMSMonoDif, V2), tag('vICMSMono', i.vICMSMono, V2),
      tag('qBCMonoDif', i.qBCMonoDif, V4), tag('adRemICMSDif', i.adRemICMSDif, V4),
    ];
    case '61': return [tag('qBCMonoRet', i.qBCMonoRet, OB4), tag('adRemICMSRet', i.adRemICMSRet, OB4), tag('vICMSMonoRet', i.vICMSMonoRet, OB2)];
    case 'SN101': return credSN(i);
    case 'SN102': return [];
    case 'SN201': return [...st(i), ...fcpST(i), ...credSN(i)];
    case 'SN202': return [...st(i), ...fcpST(i)];
    case 'SN900': return [
      ...(algum(i.vBC, i.vICMS) ? [
        tag('modBC', i.modBC, OB), tag('vBC', i.vBC ?? 0, OB2), tag('pRedBC', i.pRedBC, V4),
        tag('pICMS', i.pICMS ?? 0, OB4), tag('vICMS', i.vICMS ?? 0, OB2),
      ] : []),
      ...(algum(i.vBCST, i.vICMSST) ? st(i) : []),
      ...fcpST(i),
      ...(algum(i.pCredSN) ? credSN(i) : []),
    ];
  }
}

const credSN = (i: { pCredSN?: number; vCredICMSSN?: number }) =>
  [tag('pCredSN', i.pCredSN ?? 0, OB4), tag('vCredICMSSN', i.vCredICMSSN ?? 0, OB2)];

function gerarICMS(i: ICMS, cUF: number): string {
  if (i.tipo === 'PrevistoPagtoAntecip') {
    return grupo('ICMS', [grupo('ICMSPrevistoPagtoAntecip', [tag('vICMSPrevisto', i.vICMSPrevisto, OB2)])]);
  }
  const sn = i.tipo.startsWith('SN');
  const codigo = 'CSOSN' in i ? i.CSOSN : 'CST' in i ? i.CST : i.tipo.replace('SN', '');
  return grupo('ICMS', [grupo(`ICMS${i.tipo}`, [tag('orig', i.orig, OB), tag(sn ? 'CSOSN' : 'CST', codigo, OB), ...camposICMS(i, cUF)])]);
}

/** Sai sempre que informado (no ACBr, `GerarTagIPIparaNaoTributado` ligada, que é o padrão). */
function gerarIPI(i: IPI): string {
  const corpo = !['00', '49', '50', '99'].includes(i.CST)
    ? grupo('IPINT', [tag('CST', i.CST, OB)])
    : grupo('IPITrib', [
      tag('CST', i.CST, OB),
      ...(algum((i.qUnid ?? 0) + (i.vUnid ?? 0))
        ? [tag('qUnid', i.qUnid ?? 0, OB4), tag('vUnid', i.vUnid ?? 0, OB4)]
        : [tag('vBC', i.vBC ?? 0, OB2), tag('pIPI', i.pIPI ?? 0, OB4)]),
      tag('vIPI', i.vIPI ?? 0, OB2),
    ]);
  return grupo('IPI', [
    tag('CNPJProd', i.CNPJProd), tag('cSelo', i.cSelo), tag('qSelo', i.qSelo), tag('cEnq', i.cEnq?.trim() || '999', OB), corpo,
  ]);
}

type Calculo = Omit<PISCOFINS, 'CST'>;

/** Base e alíquota, ou quantidade e valor por unidade, e depois o valor do tributo. */
const calculo = (n: 'PIS' | 'COFINS', i: Calculo, qtde: boolean) => [
  ...(qtde
    ? [tag('qBCProd', i.qBCProd ?? 0, OB4), tag('vAliqProd', i.vAliqProd ?? 0, OB4)]
    : [tag('vBC', i.vBC ?? 0, OB2), tag(`p${n}`, i.aliq ?? 0, OB4)]),
  tag(`v${n}`, i.valor ?? 0, OB2),
];

const porQtde = (i: Calculo) => algum((i.qBCProd ?? 0) + (i.vAliqProd ?? 0));

function gerarPISCOFINS(n: 'PIS' | 'COFINS', i: PISCOFINS): string {
  const cst = tag('CST', i.CST, OB);
  if (['01', '02'].includes(i.CST)) return grupo(n, [grupo(`${n}Aliq`, [cst, ...calculo(n, i, false)])]);
  if (i.CST === '03') return grupo(n, [grupo(`${n}Qtde`, [cst, ...calculo(n, i, true)])]);
  if (/^0[4-9]$/.test(i.CST)) return grupo(n, [grupo(`${n}NT`, [cst])]);
  return grupo(n, [grupo(`${n}Outr`, [cst, ...calculo(n, i, porQtde(i))])]);
}

function gerarPISCOFINSST(n: 'PIS' | 'COFINS', i: PISCOFINSST | undefined): string {
  if (!i) return '';
  const qtde = porQtde(i);
  if (!qtde && !algum((i.vBC ?? 0) + (i.aliq ?? 0))) return '';
  return grupo(`${n}ST`, [...calculo(n, i, qtde), tag(`indSoma${n}ST`, i.indSoma)]);
}

function gerarICMSUFDest(i: ICMSUFDest | undefined): string {
  if (!i || !algum(i.pICMSInterPart)) return '';
  return grupo('ICMSUFDest', [
    tag('vBCUFDest', i.vBCUFDest, OB2), tag('vBCFCPUFDest', i.vBCFCPUFDest ?? 0, OB2), tag('pFCPUFDest', i.pFCPUFDest ?? 0, OB4),
    tag('pICMSUFDest', i.pICMSUFDest, OB4), tag('pICMSInter', i.pICMSInter, OB2), tag('pICMSInterPart', i.pICMSInterPart, OB4),
    tag('vFCPUFDest', i.vFCPUFDest ?? 0, OB2), tag('vICMSUFDest', i.vICMSUFDest, OB2), tag('vICMSUFRemet', i.vICMSUFRemet, OB2),
  ]);
}

function gerarIS(i: IS | undefined): string {
  if (!i?.CSTIS || !algum(i.vBCIS)) return '';
  return grupo('IS', [
    tag('CSTIS', i.CSTIS, OB), tag('cClassTribIS', i.cClassTribIS, OB),
    tag('vBCIS', i.vBCIS, OB2), tag('pIS', i.pIS, OB4), tag('adRemIS', i.adRemIS, V4),
    ...(i.uTrib || algum(i.qTrib) ? [tag('uTrib', i.uTrib, OB), tag('qTrib', i.qTrib, V4)] : []),
    tag('vIS', i.vIS, OB2),
  ]);
}

/** gIBSUF, gIBSMun ou gCBS: `[nome, valor]` da alíquota e do tributo. Com compra governamental, `gRed` sai sempre. */
const aliquota = (nome: string, [p, pv]: [string, number], [v, vv]: [string, number], a: Pick<GIBSCBS['gCBS'], 'gDif' | 'gDevTrib' | 'gRed' | 'indTransicao408'>, gov: boolean) => grupo(nome, [
  tag(p, pv, OB4),
  a.indTransicao408 && tag('indTransicao408', '1'),
  !!a.gDif && algum(a.gDif.pDif) && grupo('gDif', [tag('pDif', a.gDif.pDif, OB4), tag('vDif', a.gDif.vDif, OB2)]),
  !!a.gDevTrib && algum(a.gDevTrib.vDevTrib) && grupo('gDevTrib', [tag('pDevTrib', a.gDevTrib.pDevTrib, { casas: 4 }), tag('vDevTrib', a.gDevTrib.vDevTrib, OB2)]),
  (gov || algum(a.gRed?.pRedAliq, a.gRed?.pAliqEfet)) && grupo('gRed', [tag('pRedAliq', a.gRed?.pRedAliq, OB4), tag('pAliqEfet', a.gRed?.pAliqEfet, OB4)]),
  tag(v, vv, OB2),
]);

const credPres = (nome: string, c: GCredPres | undefined) => !!c && algum(c.pCredPres) && grupo(nome, [
  tag('pCredPres', c.pCredPres, OB4),
  algum(c.vCredPresCondSus) ? tag('vCredPresCondSus', c.vCredPresCondSus, OB2) : tag('vCredPres', c.vCredPres, OB2),
]);

const CST_GIBSCBS = ['000', '200', '510', '515', '550', '830'];

/** Texto sem acento do XSD (`xDecPag`), o padrão do ACBr. */
const XDECPAG = 'Declaro, para fins de apropriacao do credito presumido solicitado, relativo a operacao registrada no ' +
  'documento fiscal eletronico: I - ja ter efetuado o pagamento integral do valor da operacao ao fornecedor, nos termos ' +
  'do art. 126, paragrafo 5o, II, da Lei Complementar no 214, de 16 de janeiro de 2025; II - estar ciente de que a ' +
  'prestacao de declaracao falsa sujeita-me as penalidades administrativas e sancoes penais previstas na legislacao, ' +
  'sem prejuizo do estorno do credito indevidamente apropriado com os acrescimos legais.';

function gerarIBSCBS(i: IBSCBS | undefined, ide: Ide, rsn: RegrasSN): string {
  if (!i) return '';
  const g = rsn.gIBSCBS && CST_GIBSCBS.includes(i.CST) ? i.gIBSCBS : undefined;
  const gov = redutor(ide) > 0;
  const reg = g?.gTribRegular;
  const est = i.gEstornoCred;
  const sn = i.gTribSN;
  const cp = i.gCredPresOper;
  return grupo('IBSCBS', [
    tag('CST', i.CST, OB),
    tag('cClassTrib', i.cClassTrib, OB),
    i.indDoacao && tag('indDoacao', '1'),
    !!g && grupo('gIBSCBS', [
      tag('vBC', g.vBC, OB2),
      !!g.gRedBC && algum(g.gRedBC.vRedBCIBS, g.gRedBC.vRedBCCBS) && grupo('gRedBC', [
        tag('vRedBCIBS', g.gRedBC.vRedBCIBS, V2), tag('vRedBCCBS', g.gRedBC.vRedBCCBS, V2),
      ]),
      aliquota('gIBSUF', ['pIBSUF', g.gIBSUF.pIBSUF], ['vIBSUF', g.gIBSUF.vIBSUF], g.gIBSUF, gov),
      aliquota('gIBSMun', ['pIBSMun', g.gIBSMun.pIBSMun], ['vIBSMun', g.gIBSMun.vIBSMun], g.gIBSMun, gov),
      tag('vIBS', g.vIBS, OB2),
      aliquota('gCBS', ['pCBS', g.gCBS.pCBS], ['vCBS', g.gCBS.vCBS], g.gCBS, gov),
      !!reg && grupo('gTribRegular', [
        tag('CSTReg', reg.CSTReg, OB), tag('cClassTribReg', reg.cClassTribReg, OB),
        tag('pAliqEfetRegIBSUF', reg.pAliqEfetRegIBSUF, OB4), tag('vTribRegIBSUF', reg.vTribRegIBSUF, OB2),
        tag('pAliqEfetRegIBSMun', reg.pAliqEfetRegIBSMun, OB4), tag('vTribRegIBSMun', reg.vTribRegIBSMun, OB2),
        tag('pAliqEfetRegCBS', reg.pAliqEfetRegCBS, OB4), tag('vTribRegCBS', reg.vTribRegCBS, OB2),
      ]),
      gov && grupo('gTribCompraGov', [
        tag('pAliqIBSUF', g.gTribCompraGov?.pAliqIBSUF, OB4), tag('vTribIBSUF', g.gTribCompraGov?.vTribIBSUF, OB2),
        tag('pAliqIBSMun', g.gTribCompraGov?.pAliqIBSMun, OB4), tag('vTribIBSMun', g.gTribCompraGov?.vTribIBSMun, OB2),
        tag('pAliqCBS', g.gTribCompraGov?.pAliqCBS, OB4), tag('vTribCBS', g.gTribCompraGov?.vTribCBS, OB2),
      ]),
    ]),
    i.CST === '800' && !!i.gTransfCred && grupo('gTransfCred', [
      tag('competApur', i.gTransfCred.competApur, OB), tag('vIBS', i.gTransfCred.vIBS, OB2), tag('vCBS', i.gTransfCred.vCBS, OB2),
    ]),
    i.CST === '811' && !!i.gAjusteCompet && grupo('gAjusteCompet', [
      tag('competApur', i.gAjusteCompet.competApur, OB), tag('vIBS', i.gAjusteCompet.vIBS, OB2), tag('vCBS', i.gAjusteCompet.vCBS, OB2),
    ]),
    // Como no ACBr: pelas regras da NT 2026/005, mesmo zerado; o informado fora delas é descartado.
    (rsn.gIBSSN || rsn.gCBSSN) && grupo('gTribSN', [
      rsn.gIBSSN && grupo('gIBSSN', [tag('pIBSSN', sn?.gIBSSN?.pIBSSN ?? 0, OB4), tag('vIBSSN', sn?.gIBSSN?.vIBSSN ?? 0, OB2)]),
      rsn.gCBSSN && grupo('gCBSSN', [tag('pCBSSN', sn?.gCBSSN?.pCBSSN ?? 0, OB4), tag('vCBSSN', sn?.gCBSSN?.vCBSSN ?? 0, OB2)]),
    ]),
    (algum(est?.vIBSEstCred, est?.vCBSEstCred) || ide.tpNFDebito === '07') && grupo('gEstornoCred', [
      tag('vIBSEstCred', est?.vIBSEstCred ?? 0, OB2), tag('vCBSEstCred', est?.vCBSEstCred ?? 0, OB2), tag('dPerda', est?.dPerda),
    ]),
    !!cp?.cCredPres && grupo('gCredPresOper', [
      tag('vBCCredPres', cp.vBCCredPres, OB2), tag('cCredPres', cp.cCredPres, OB),
      ['01', '02', '03', '04'].includes(cp.cCredPres) && tag('xDecPag', cp.xDecPag || XDECPAG),
      credPres('gIBSCredPres', cp.gIBSCredPres), credPres('gCBSCredPres', cp.gCBSCredPres),
    ]),
  ]);
}

function gerarImposto(imp: Imposto, ide: Ide, semICMS: boolean, sn: RegrasSN): string {
  // NT 2025.002 (rejeição 1001): nota de crédito, de débito ou recebimento de compra governamental só leva IBS/CBS,
  // salvo as exceções de tpNFCredito e tpNFDebito. Desde a NT 2026.008, o débito 06 também leva ICMS e IPI.
  const soIBSCBS = ['5', '6'].includes(ide.finNFe) || ide.gCompraGov?.tpOperGov === '2';
  const excecao = ['03', '04', '06'].includes(ide.tpNFCredito ?? '') || ['06', '07', '09'].includes(ide.tpNFDebito ?? '');
  const antigos = !soIBSCBS || excecao;
  // No débito 06, só o ICMS previsto (NT 2025.002 v1.51).
  const icms = imp.ICMS && (ide.finNFe !== '6' || ide.tpNFDebito !== '06' || imp.ICMS.tipo === 'PrevistoPagtoAntecip');
  return grupo('imposto', [
    tag('vTotTrib', imp.vTotTrib, V2),
    antigos && !semICMS && icms && gerarICMS(imp.ICMS!, ide.cUF),
    antigos && imp.IPI && gerarIPI(imp.IPI),
    ...(antigos ? [
      imp.PIS && gerarPISCOFINS('PIS', imp.PIS),
      gerarPISCOFINSST('PIS', imp.PISST),
      imp.COFINS && gerarPISCOFINS('COFINS', imp.COFINS),
      gerarPISCOFINSST('COFINS', imp.COFINSST),
      !semICMS && gerarICMSUFDest(imp.ICMSUFDest),
    ] : []),
    gerarIS(imp.IS),
    gerarIBSCBS(imp.IBSCBS, ide, sn),
  ]);
}

const obs = (nome: string, o: Obs | undefined) =>
  !!o?.xTexto && grupo(nome, [tag('xTexto', o.xTexto, OB)], { xCampo: o.xCampo });

function gerarDet(d: Det, nItem: number, ide: Ide, semICMS: boolean, sn: RegrasSN): string {
  const dev = d.impostoDevol;
  return grupo('det', [
    gerarProd(d.prod),
    gerarImposto(d.imposto, ide, semICMS, sn),
    !!dev && algum(dev.pDevol) && grupo('impostoDevol', [
      tag('pDevol', dev.pDevol, OB2), grupo('IPI', [tag('vIPIDevol', dev.vIPIDevol, OB2)]),
    ]),
    tag('infAdProd', d.infAdProd),
    grupo('obsItem', [obs('obsCont', d.obsItem?.obsCont), obs('obsFisco', d.obsItem?.obsFisco)]),
    tag('vItem', d.vItem, V2),
    ...(d.DFeReferenciado ?? []).map((r) => grupo('DFeReferenciado', [
      tag('chaveAcesso', r.chaveAcesso, OB), tag('nItem', r.nItem), tag('indRefPerda', r.indRefPerda),
    ])),
    grupo('gPagAntecipado', (d.gPagAntecipado ?? []).map((c) => grupo('gRefNFe', [tag('refNFe', c, OB)]))),
  ], { nItem: String(nItem) });
}

// Ordem do XSD. `?` marca os opcionais; os outros saem 0.00 quando ausentes.
const ICMSTOT = (
  'vBC vICMS vICMSDeson vFCPUFDest? vICMSUFDest? vICMSUFRemet? vFCP vBCST vST vFCPST vFCPSTRet ' +
  'qBCMono? vICMSMono? qBCMonoReten? vICMSMonoReten? qBCMonoRet? vICMSMonoRet? ' +
  'vProd vFrete vSeg vDesc vII vIPI vIPIDevol vPIS vCOFINS vOutro vNF vTotTrib?'
).split(' ');
const RETTRIB = ['vRetPIS', 'vRetCOFINS', 'vRetCSLL', 'vBCIRRF', 'vIRRF', 'vBCRetPrev', 'vRetPrev'];

/** Os campos em ordem; ausente sai 0.00. */
const zeros = (v: object, campos: string[]) => campos.map((c) => tag(c, (v as Record<string, number | undefined>)[c] ?? 0, OB2));

/** Sai inteiro, com zeros, quando um dos campos é maior que zero. */
const totais = (nome: string, v: object | undefined, campos: string[]) =>
  v && algum(...campos.map((c) => (v as Record<string, number | undefined>)[c])) ? grupo(nome, zeros(v, campos)) : '';

function gerarIBSCBSTot(t: IBSCBSTot = {}, sn: RegrasSN): string {
  const i = t.gIBS ?? {};
  const uf = i.gIBSUF ?? {};
  const mun = i.gIBSMun ?? {};
  return grupo('IBSCBSTot', [
    tag('vBCIBSCBS', t.vBCIBSCBS ?? 0, OB2),
    // Como no ACBr, vIBSUF e vIBSMun sozinhos não fazem o gIBS sair.
    algum(i.vIBS, uf.vDif, mun.vDif, uf.vDevTrib, mun.vDevTrib, i.vCredPres, i.vCredPresCondSus) && grupo('gIBS', [
      grupo('gIBSUF', zeros(uf, ['vDif', 'vDevTrib', 'vIBSUF'])),
      grupo('gIBSMun', zeros(mun, ['vDif', 'vDevTrib', 'vIBSMun'])),
      ...zeros(i, ['vIBS', 'vCredPres', 'vCredPresCondSus']),
    ]),
    totais('gCBS', t.gCBS, ['vDif', 'vDevTrib', 'vCBS', 'vCredPres', 'vCredPresCondSus']),
    totais('gMono', t.gMono, ['vIBSMono', 'vCBSMono', 'vIBSMonoReten', 'vCBSMonoReten', 'vIBSMonoRet', 'vCBSMonoRet']),
    totais('gEstornoCred', t.gEstornoCred, ['vIBSEstCred', 'vCBSEstCred']),
    // Na NF-e, depois de gEstornoCred; nos outros DF-e, antes de gMono.
    (sn.gIBSSN || sn.gCBSSN) && grupo('gTribSN', zeros(t.gTribSN ?? {}, ['vIBSSN', 'vCBSSN'])),
  ]);
}

/** O gerador não soma os itens: usa os totais informados. `IBSCBSTot` sai quando algum item tem IBS/CBS. */
function gerarTotal(t: Total, comIBSCBS: boolean, sn: RegrasSN): string {
  const icms = t.ICMSTot as unknown as Record<string, number | undefined>;
  const ret = (t.retTrib ?? {}) as Record<string, number | undefined>;
  return grupo('total', [
    tag('vProdLiqTot', t.vProdLiqTot, V2),
    grupo('ICMSTot', ICMSTOT.map((c) => c.endsWith('?') ? tag(c.slice(0, -1), icms[c.slice(0, -1)], V2) : tag(c, icms[c] ?? 0, OB2))),
    grupo('retTrib', RETTRIB.map((c) => tag(c, ret[c], V2))),
    grupo('ISTot', [tag('vIS', t.ISTot?.vIS, V2)]),
    comIBSCBS && gerarIBSCBSTot(t.IBSCBSTot, sn),
    tag('vNFTot', t.vNFTot, V2),
  ]);
}

const veiculo = (nome: string, v: Veiculo) => grupo(nome, [tag('placa', v.placa, OB), tag('UF', v.UF), tag('RNTC', v.RNTC)]);

function gerarTransp(t: Transp): string {
  const ta = t.transporta;
  const r = t.retTransp;
  return grupo('transp', [
    tag('modFrete', t.modFrete, OB),
    !!ta && grupo('transporta', [
      !!ta.CNPJCPF?.trim() && doc(ta.CNPJCPF), tag('xNome', ta.xNome), ie(ta.IE),
      tag('xEnder', ta.xEnder), tag('xMun', ta.xMun), tag('UF', ta.UF),
    ]),
    !!r && grupo('retTransp', [
      tag('vServ', r.vServ, OB2), tag('vBCRet', r.vBCRet, OB2), tag('pICMSRet', r.pICMSRet, OB2), tag('vICMSRet', r.vICMSRet, OB2),
      tag('CFOP', digitos(r.CFOP), OB), tag('cMunFG', r.cMunFG, OB),
    ]),
    !!t.veicTransp && veiculo('veicTransp', t.veicTransp),
    ...(t.reboque ?? []).map((v) => veiculo('reboque', v)),
    tag('vagao', t.vagao),
    tag('balsa', t.balsa),
    ...(t.vol ?? []).map((v) => grupo('vol', [
      tag('qVol', v.qVol ?? 0, OB), tag('esp', v.esp), tag('marca', v.marca), tag('nVol', v.nVol),
      tag('pesoL', v.pesoL, V3), tag('pesoB', v.pesoB, V3),
      ...(v.lacres ?? []).map((l) => grupo('lacres', [tag('nLacre', l, OB)])),
    ])),
  ]);
}

/** Sem fatura e sem duplicata, some. */
function gerarCobr(c: Cobr | undefined): string {
  if (!c) return '';
  const f = c.fat;
  return grupo('cobr', [
    !!f && grupo('fat', [tag('nFat', f.nFat, OB), tag('vOrig', f.vOrig, OB2), tag('vDesc', f.vDesc ?? 0, OB2), tag('vLiq', f.vLiq, OB2)]),
    ...(c.dup ?? []).map((d) => grupo('dup', [tag('nDup', d.nDup, OB), tag('dVenc', d.dVenc, OB), tag('vDup', d.vDup, OB2)])),
  ]);
}

function gerarDetPag(d: DetPag): string {
  const c = d.card;
  return grupo('detPag', [
    tag('indPag', d.indPag),
    tag('tPag', d.tPag, OB),
    tag('xPag', d.xPag),
    tag('vPag', d.vPag, OB2),
    tag('dPag', d.dPag),
    ...(d.CNPJPag || d.UFPag ? [tag('CNPJPag', alfanum(d.CNPJPag), OB), tag('UFPag', d.UFPag, OB)] : []),
    !!c && grupo('card', [
      tag('tpIntegra', c.tpIntegra, OB), tag('CNPJ', alfanum(c.CNPJ)), tag('tBand', c.tBand), tag('cAut', c.cAut),
      tag('CNPJReceb', alfanum(c.CNPJReceb)), tag('idTermPag', c.idTermPag),
    ]),
  ]);
}

function gerarInfAdic(a: InfAdic | undefined): string {
  if (!a) return '';
  return grupo('infAdic', [
    tag('infAdFisco', a.infAdFisco),
    tag('infCpl', a.infCpl),
    ...(a.obsCont ?? []).map((o) => obs('obsCont', o)),
    ...(a.obsFisco ?? []).map((o) => obs('obsFisco', o)),
    ...(a.procRef ?? []).map((p) => grupo('procRef', [tag('nProc', p.nProc, OB), tag('indProc', p.indProc, OB), tag('tpAto', p.tpAto)])),
  ]);
}

/**
 * Emitente sem IE (nem `ISENTO`) é contribuinte só do IBS/CBS: ICMS e ICMSUFDest não saem (ACBR-10244),
 * salvo na devolução e no crédito por retorno (`tpNFCredito` 03).
 */
const semICMS = ({ emit, ide }: NFe) => !digitos(emit.IE)?.trim() && emit.IE?.trim() !== 'ISENTO'
  && ide.finNFe !== '4' && ide.tpNFCredito !== '03';

/** Chave de acesso (44 dígitos) tirada do `Id` de `infNFe`. */
export function chaveDoXML(xml: string): string {
  const m = xml.match(/Id="NFe(\d{44})"/);
  if (!m) throw new ErroDFe('validacao', 'Id="NFe…" não encontrado no XML');
  return m[1]!;
}

/** Gera o XML sem assinatura. A chave, o Id e o cDV são sempre recalculados; cNF ausente ou 0 é sorteado. */
export function gerarNFe(nfe: NFe): string {
  const { ide, emit } = nfe;
  const cNF = ide.cNF || gerarCodigo(ide.nNF);
  const chave = gerarChave({
    cUF: ide.cUF, dhEmi: ide.dhEmi, cnpj: emit.CNPJCPF, modelo: MODELO,
    serie: ide.serie, numero: ide.nNF, tpEmis: ide.tpEmis, codigo: cNF,
  });

  const sn = regrasSN(emit.CRT, emit.tpRegimeIBSCBS, emit.regrasNT2026005);
  const infNFe = grupo('infNFe', [
    gerarIde(ide, cNF, chave.slice(-1)),
    gerarEmit(emit),
    gerarDest(nfe.dest, ide.tpAmb),
    gerarLocal('retirada', nfe.retirada),
    gerarLocal('entrega', nfe.entrega),
    ...(nfe.autXML ?? []).map((a) => grupo('autXML', [doc(a.CNPJCPF)])),
    ...nfe.det.map((d, n) => gerarDet(d, n + 1, ide, semICMS(nfe), sn)),
    gerarTotal(nfe.total, nfe.det.some((d) => d.imposto.IBSCBS), sn),
    gerarTransp(nfe.transp),
    gerarCobr(nfe.cobr),
    grupo('pag', [...nfe.pag.detPag.map(gerarDetPag), tag('vTroco', nfe.pag.vTroco, V2)]),
    !!nfe.infIntermed && grupo('infIntermed', [
      tag('CNPJ', alfanum(nfe.infIntermed.CNPJ), OB), tag('idCadIntTran', nfe.infIntermed.idCadIntTran, OB),
    ]),
    grupo('gPgtoVinc', (nfe.gPgto ?? []).map((p) => grupo('gPgto', [
      tag('tpMeioPgto', p.tpMeioPgto, OB), tag('CNPJReceb', alfanum(p.CNPJReceb), OB), tag('CNPJBasePSP', alfanum(p.CNPJBasePSP), OB),
    ], { nPag: String(p.nPag), idTransacao: p.idTransacao }))),
    gerarInfAdic(nfe.infAdic),
    !!nfe.compra && grupo('compra', [tag('xNEmp', nfe.compra.xNEmp), tag('xPed', nfe.compra.xPed), tag('xCont', nfe.compra.xCont)]),
    // CSRT (idCSRT/hashCSRT) não é gerado: mesma pendência do CT-e.
    !!nfe.infRespTec && grupo('infRespTec', [
      tag('CNPJ', alfanum(nfe.infRespTec.CNPJ), OB), tag('xContato', nfe.infRespTec.xContato, OB),
      tag('email', nfe.infRespTec.email, OB), tag('fone', digitos(nfe.infRespTec.fone), OB),
    ]),
  ], { Id: `NFe${chave}`, versao: '4.00' });

  return `<NFe xmlns="${NS}">${infNFe}</NFe>`;
}
