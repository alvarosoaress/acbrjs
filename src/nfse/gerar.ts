// Gera a DPS 1.01 sem assinatura, na ordem do XSD e de PadraoNacional.GravarXml.pas.
import type { DPS, Endereco, IBSCBS, Identificacao, Pessoa, TotTrib, Valores } from './model.ts';
import { grupo, tag } from '../comum/xml.ts';
import { dataHoraUF, ufDoCodigo } from '../comum/util.ts';
import { ErroDFe } from '../comum/erros.ts';

const NS = 'http://www.sped.fazenda.gov.br/nfse';
const V2 = { casas: 2 };
const OB = { obrigatorio: true };
const OB2 = { obrigatorio: true, casas: 2 };

const digitos = (s: string | undefined) => s?.replace(/\D/g, '');
const alfanum = (s: string | undefined) => s?.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
// O Padrão Nacional marca a quebra de linha com o texto `\n` (QuebradeLinha do provedor no ACBr).
const quebras = (s: string | undefined) => s?.replace(/\r?\n/g, '\\n');

/**
 * Id da DPS (45): `DPS` + cLocEmi (7) + tipo de inscrição (1 CPF, 2 CNPJ) + CNPJ/CPF (14)
 * + série (5) + nDPS (15). Como `GerarChaveDPS` do ACBr.
 */
export function idDPS(dps: DPS): string {
  const cpf = !dps.prest.CNPJ && dps.prest.CPF;
  const inscricao = (cpf ? digitos(dps.prest.CPF) : alfanum(dps.prest.CNPJ)) ?? '';
  const id = 'DPS' + dps.cLocEmi.padStart(7, '0') + (cpf ? '1' : '2') + inscricao.padStart(14, '0') +
    String(dps.serie).padStart(5, '0') + String(dps.nDPS).padStart(15, '0');
  if (id.length !== 45) throw new ErroDFe('validacao', `Id da DPS com tamanho inválido: ${id}`);
  return id;
}

function identificacao(p: Identificacao): string {
  if (p.CNPJ) return tag('CNPJ', alfanum(p.CNPJ), OB);
  if (p.CPF) return tag('CPF', digitos(p.CPF), OB);
  if (p.NIF) return tag('NIF', p.NIF, OB);
  return tag('cNaoNIF', p.cNaoNIF, OB);
}

const endereco = (e: Endereco | undefined) => e && grupo('end', [
  e.endNac
    ? grupo('endNac', [tag('cMun', e.endNac.cMun, OB), tag('CEP', digitos(e.endNac.CEP), OB)])
    : grupo('endExt', [
      tag('cPais', e.endExt?.cPais, OB), tag('cEndPost', e.endExt?.cEndPost, OB),
      tag('xCidade', e.endExt?.xCidade, OB), tag('xEstProvReg', e.endExt?.xEstProvReg, OB),
    ]),
  tag('xLgr', e.xLgr, OB),
  tag('nro', e.nro, OB),
  tag('xCpl', e.xCpl),
  tag('xBairro', e.xBairro, OB),
]);

const pessoa = (nome: string, p: Pessoa | undefined) => p && grupo(nome, [
  identificacao(p),
  tag('IM', p.IM),
  tag('xNome', p.xNome, OB),
  endereco(p.end),
  tag('fone', digitos(p.fone)),
  tag('email', p.email),
]);

function gerarPrest(p: DPS['prest']): string {
  return grupo('prest', [
    identificacao(p),
    tag('IM', p.IM),
    tag('fone', digitos(p.fone)),
    tag('email', p.email),
    grupo('regTrib', [
      tag('opSimpNac', p.regTrib.opSimpNac, OB),
      p.regTrib.opSimpNac === '3' && tag('regApTribSN', p.regTrib.regApTribSN),
      tag('regEspTrib', p.regTrib.regEspTrib, OB),
    ]),
  ]);
}

function gerarServ(s: DPS['serv'], nt009: boolean): string {
  const xDescServ = tag('xDescServ', quebras(s.cServ.xDescServ), OB);
  return grupo('serv', [
    grupo('locPrest', [
      s.locPrest.cLocPrestacao
        ? tag('cLocPrestacao', s.locPrest.cLocPrestacao, OB)
        : tag('cPaisPrestacao', s.locPrest.cPaisPrestacao, OB),
    ]),
    grupo('cServ', [
      tag('cTribNac', s.cServ.cTribNac, OB),
      tag('cTribMun', s.cServ.cTribMun),
      !nt009 && xDescServ,
      tag('cNBS', s.cServ.cNBS),
      tag('cIntContrib', s.cServ.cIntContrib),
      nt009 && xDescServ,
    ]),
    s.infoCompl && grupo('infoCompl', [
      tag('idDocTec', s.infoCompl.idDocTec),
      tag('docRef', s.infoCompl.docRef),
      tag('xPed', s.infoCompl.xPed),
      tag('xInfComp', quebras(s.infoCompl.xInfComp)),
    ]),
  ]);
}

function gerarTotTrib(t: TotTrib, opSimpNac: string): string {
  let filho: string;
  if (opSimpNac === '2' && t.indTotTrib) filho = tag('indTotTrib', t.indTotTrib, OB);
  else if (opSimpNac === '3' && t.pTotTribSN) filho = tag('pTotTribSN', t.pTotTribSN, OB2);
  else if (t.pTotTrib) {
    filho = grupo('pTotTrib', [
      tag('pTotTribFed', t.pTotTrib.pTotTribFed, OB2),
      tag('pTotTribEst', t.pTotTrib.pTotTribEst, OB2),
      tag('pTotTribMun', t.pTotTrib.pTotTribMun, OB2),
    ]);
  } else {
    filho = grupo('vTotTrib', [
      tag('vTotTribFed', t.vTotTrib?.vTotTribFed ?? 0, OB2),
      tag('vTotTribEst', t.vTotTrib?.vTotTribEst ?? 0, OB2),
      tag('vTotTribMun', t.vTotTrib?.vTotTribMun ?? 0, OB2),
    ]);
  }
  return grupo('totTrib', [filho]);
}

function gerarValores(v: Valores, opSimpNac: string): string {
  const { tribMun, tribFed, totTrib } = v.trib;
  const pc = tribFed?.piscofins;
  // Como no ACBr: com CST 00, 08 e 09 a base, as alíquotas e os valores não saem.
  const pcValores = pc && !['00', '08', '09'].includes(pc.CST);
  return grupo('valores', [
    grupo('vServPrest', [tag('vReceb', v.vServPrest.vReceb, V2), tag('vServ', v.vServPrest.vServ, OB2)]),
    v.vDescCondIncond && grupo('vDescCondIncond', [
      tag('vDescIncond', v.vDescCondIncond.vDescIncond, V2),
      tag('vDescCond', v.vDescCondIncond.vDescCond, V2),
    ]),
    grupo('trib', [
      grupo('tribMun', [
        tag('tribISSQN', tribMun.tribISSQN, OB),
        tag('cPaisResult', tribMun.cPaisResult),
        tribMun.tribISSQN === '2' && tag('tpImunidade', tribMun.tpImunidade),
        tag('tpRetISSQN', tribMun.tpRetISSQN, OB),
        tag('pAliq', tribMun.pAliq, V2),
      ]),
      // Como no ACBr: MEI não leva tributação federal.
      opSimpNac !== '2' && tribFed && grupo('tribFed', [
        pc && grupo('piscofins', [
          tag('CST', pc.CST, OB),
          pcValores && tag('vBCPisCofins', pc.vBCPisCofins ?? 0, OB2),
          pcValores && tag('pAliqPis', pc.pAliqPis ?? 0, OB2),
          pcValores && tag('pAliqCofins', pc.pAliqCofins ?? 0, OB2),
          pcValores && tag('vPis', pc.vPis, V2),
          pcValores && tag('vCofins', pc.vCofins, V2),
          tag('tpRetPisCofins', pc.tpRetPisCofins),
        ]),
        tag('vRetCP', tribFed.vRetCP, V2),
        tag('vRetIRRF', tribFed.vRetIRRF, V2),
        tag('vRetCSLL', tribFed.vRetCSLL, V2),
      ]),
      gerarTotTrib(totTrib, opSimpNac),
    ]),
  ]);
}

// Como no ACBr (NT 009): sem detalhe, esses CST levam o gIBSCBS vazio.
const CST_GIBSCBS_VAZIO = ['000', '010', '011', '200', '221', '515', '550'];

function gerarIBSCBS(i: IBSCBS, nt009: boolean, dest: string): string {
  const detalhe = [
    tag('cCredPres', i.cCredPres),
    i.gTribRegular && grupo('gTribRegular', [
      tag('CSTReg', i.gTribRegular.CSTReg, OB),
      tag('cClassTribReg', i.gTribRegular.cClassTribReg, OB),
    ]),
    i.gDif && grupo('gDif', [
      tag('pDifUF', i.gDif.pDifUF, OB2),
      tag('pDifMun', i.gDif.pDifMun, OB2),
      tag('pDifCBS', i.gDif.pDifCBS, OB2),
    ]),
  ];
  const cst = [tag('CST', i.CST, OB), tag('cClassTrib', i.cClassTrib, OB)];
  const gIBSCBS = grupo('gIBSCBS', detalhe) || (CST_GIBSCBS_VAZIO.includes(i.CST) ? '<gIBSCBS></gIBSCBS>' : '');
  return grupo('IBSCBS', [
    !nt009 && tag('finNFSe', '0', OB),
    tag('indFinal', i.indFinal, OB),
    tag('cIndOp', i.cIndOp, nt009 ? {} : OB),
    tag('tpOper', i.tpOper),
    tag('tpEnteGov', i.tpEnteGov),
    !nt009 && dest,
    grupo('valores', [grupo('trib', nt009 ? [...cst, gIBSCBS] : [grupo('gIBSCBS', [...cst, ...detalhe])])]),
  ]);
}

/**
 * Gera a DPS sem assinatura. O Id é sempre recalculado (`idDPS`).
 *
 * O leiaute segue o `tpAmb`, como o `VersaoNT` do `.ini` do ACBr: produção restrita (2) usa a NT 009
 * (`finNFSe`, `indDest` e `dest` em `infDPS`, `xDescServ` no fim de `cServ`, `CST` direto em `trib`);
 * produção (1), o leiaute anterior.
 */
export function gerarDPS(dps: DPS): string {
  // ponytail: NT 009 só em produção restrita, como `ProVersaoNT=0` no .ini do ACBr; quando a produção adotar, vira `true`.
  const nt009 = dps.tpAmb === '2';
  const opSimpNac = dps.prest.regTrib.opSimpNac;
  const indDest = [tag('indDest', dps.dest ? '1' : '0', OB), pessoa('dest', dps.dest)].join('');
  if (!nt009 && dps.dest && !dps.IBSCBS) {
    throw new ErroDFe('validacao', 'dest exige IBSCBS no leiaute de produção');
  }

  const infDPS = grupo('infDPS', [
    tag('tpAmb', dps.tpAmb, OB),
    tag('dhEmi', dataHoraUF(dps.dhEmi, ufDoCodigo(Number(dps.cLocEmi.slice(0, 2)))), OB),
    tag('verAplic', dps.verAplic, OB),
    tag('serie', dps.serie, OB),
    tag('nDPS', dps.nDPS, OB),
    tag('dCompet', dps.dCompet, OB),
    tag('tpEmit', '1', OB),
    nt009 && tag('finNFSe', '0', OB),
    tag('cLocEmi', dps.cLocEmi, OB),
    dps.subst?.chSubstda && grupo('subst', [
      tag('chSubstda', dps.subst.chSubstda, OB),
      tag('cMotivo', dps.subst.cMotivo, OB),
      tag('xMotivo', dps.subst.xMotivo),
    ]),
    gerarPrest(dps.prest),
    pessoa('toma', dps.toma),
    nt009 && indDest,
    gerarServ(dps.serv, nt009),
    gerarValores(dps.valores, opSimpNac),
    dps.IBSCBS && gerarIBSCBS(dps.IBSCBS, nt009, indDest),
  ], { Id: idDPS(dps) });

  return `<DPS xmlns="${NS}" versao="${nt009 ? '1.02' : '1.01'}">${infDPS}</DPS>`;
}
