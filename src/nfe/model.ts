// Tipos da NF-e 4.00 (modelo 55). Números são number; códigos são string, para manter zeros à esquerda.

export interface RefNF {
  cUF: number;
  /** Ano e mês da emissão, `AAMM`. */
  AAMM: string;
  CNPJ: string;
  mod: '01' | '02';
  serie: number;
  nNF: number;
}

export interface RefNFP {
  cUF: number;
  AAMM: string;
  /** Até 11 caracteres é CPF; acima disso, CNPJ. */
  CNPJCPF: string;
  IE: string;
  mod: '01' | '04';
  serie: number;
  nNF: number;
}

export interface RefECF {
  mod: '2B' | '2C' | '2D';
  nECF: string;
  nCOO: string;
}

/** Um documento referenciado por grupo. */
export type NFref =
  | { refNFe: string }
  | { refNFeSig: string }
  | { refNF: RefNF }
  | { refNFP: RefNFP }
  | { refCTe: string }
  | { refECF: RefECF };

export interface Ide {
  cUF: number;
  /** Código numérico da chave. Ausente ou 0: sorteado a cada geração. */
  cNF?: number;
  natOp: string;
  serie: number;
  nNF: number;
  dhEmi: Date;
  dhSaiEnt?: Date;
  /** `AAAA-MM-DD`. */
  dPrevEntrega?: string;
  /** 0 entrada, 1 saída. */
  tpNF: '0' | '1';
  /** 1 interna, 2 interestadual, 3 exterior. */
  idDest: '1' | '2' | '3';
  cMunFG: string;
  /** Município do fato gerador do IBS/CBS. */
  cMunFGIBS?: string;
  tpImp: '0' | '1' | '2' | '3' | '4' | '5';
  /** 1 normal, 2 FS-IA, 4 EPEC, 5 FS-DA, 6 SVC-AN, 7 SVC-RS. */
  tpEmis: '1' | '2' | '4' | '5' | '6' | '7';
  /** 1 produção, 2 homologação. */
  tpAmb: '1' | '2';
  /** 1 normal, 2 complementar, 3 ajuste, 4 devolução, 5 crédito, 6 débito. */
  finNFe: '1' | '2' | '3' | '4' | '5' | '6';
  /** Só sai com `finNFe` 6. `06` pagamento antecipado, `07` perda em estoque, `09` retorno por recusa parcial… */
  tpNFDebito?: '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09';
  /** Só sai com `finNFe` 5. `03` retorno por recusa, `04` redução de valores, `06` recusa parcial… */
  tpNFCredito?: '01' | '02' | '03' | '04' | '05' | '06';
  indFinal: '0' | '1';
  indPres: '0' | '1' | '2' | '3' | '4' | '5' | '9';
  indIntermed?: '0' | '1';
  cIndOp?: string;
  procEmi: '0' | '1' | '2' | '3';
  verProc: string;
  /** Entrada em contingência. Obrigatório com tpEmis diferente de 1, proibido com 1. */
  dhCont?: Date;
  /** Motivo da contingência, de 15 a 256 caracteres. Mesma regra do `dhCont`. */
  xJust?: string;
  NFref?: NFref[];
  gCompraGov?: GCompraGov;
}

/** Compra governamental. Só sai com `pRedutor` maior que zero; aí cada `gIBSCBS` leva `gRed` e `gTribCompraGov`. */
export interface GCompraGov {
  /** 1 União, 2 Estados, 3 DF, 4 Municípios, 5 Consórcio Público, 6 outros. */
  tpEnteGov: '1' | '2' | '3' | '4' | '5' | '6';
  pRedutor: number;
  /** 2 (recebimento do pagamento) suprime ICMS, IPI, PIS e COFINS dos itens. */
  tpOperGov: '1' | '2' | '3' | '4';
  refDFeAnt?: string[];
}

export interface Endereco {
  xLgr: string;
  nro: string;
  xCpl?: string;
  xBairro: string;
  cMun: string;
  xMun: string;
  UF: string;
  CEP?: string;
  /** Diferente de `1058` (Brasil): o XML sai com cMun 9999999, xMun EXTERIOR e UF EX. */
  cPais?: string;
  xPais?: string;
  fone?: string;
}

export interface Emit {
  /** Até 11 caracteres é CPF; acima disso, CNPJ. */
  CNPJCPF: string;
  xNome: string;
  xFant?: string;
  /** `cPais` é ignorado: sai sempre 1058. */
  enderEmit: Endereco & { CEP: string };
  /** Só dígitos ou `ISENTO`. Vazio = contribuinte só do IBS/CBS: a IE e o grupo ICMS dos itens não saem. */
  IE?: string;
  IEST?: string;
  IM?: string;
  /** Só sai com `IM`. */
  CNAE?: string;
  CRT: '1' | '2' | '3' | '4';
  /** Regime de apuração do IBS/CBS de quem está no Simples ou com opção pendente, 1 a 4 (NT 2026/005). */
  tpRegimeIBSCBS?: '1' | '2' | '3' | '4';
  /**
   * Não é tag. Liga as regras da NT 2026/005 (`fggPelasRegrasNT` do ACBr): o CRT e o tpRegimeIBSCBS decidem
   * gIBSCBS e gTribSN. Sem ela, como o padrão do ACBr desde r49825: gIBSCBS sempre, gTribSN nunca.
   */
  regrasNT2026005?: boolean;
  ISUFEmit?: string;
  /** CPF (até 11 caracteres) ou CNPJ adicional do emitente. */
  gIdentificacaoAdicional?: string;
  /** Contranota do produtor rural do PR, 1 a 5. */
  cIndOpCN?: '1' | '2' | '3' | '4' | '5';
}

export interface Dest {
  /** Até 11 caracteres é CPF; acima disso, CNPJ. Ignorado quando o destinatário é do exterior. */
  CNPJCPF?: string;
  idEstrangeiro?: string;
  /** Em homologação é trocado pelo texto padrão da SEFAZ. */
  xNome: string;
  enderDest: Endereco;
  /** 1 contribuinte, 2 isento, 9 não contribuinte. */
  indIEDest: '1' | '2' | '9';
  IE?: string;
  ISUF?: string;
  IM?: string;
  email?: string;
  /** Cadastro Imobiliário Brasileiro da obra, 12 caracteres. */
  cCIBObra?: string;
  /** CPF (até 11 caracteres) ou CNPJ adicional do destinatário. */
  gIdentificacaoAdicional?: string;
}

/** Local de retirada ou de entrega. Sem `xLgr`, o grupo não sai. */
export interface LocalRetiradaEntrega extends Endereco {
  CNPJCPF: string;
  xNome?: string;
  email?: string;
  IE?: string;
}

export interface AutXML {
  CNPJCPF: string;
}

export interface Prod {
  cProd: string;
  /** Vazio vira `SEM GTIN`. */
  cEAN?: string;
  cBarra?: string;
  xProd: string;
  NCM: string;
  /** Só sai com dígitos. `indEscala` e `CNPJFab` só saem junto com ele. */
  CEST?: string;
  indEscala?: 'S' | 'N';
  CNPJFab?: string;
  cBenef?: string;
  /** Crédito presumido. No máximo 4. */
  gCred?: GCred[];
  EXTIPI?: string;
  /** Declaração de Importação, `20` + 13 dígitos. */
  nDPI?: string;
  CFOP: string;
  uCom: string;
  qCom: number;
  vUnCom: number;
  vProd: number;
  /** 10 casas. O XSD pede junto com `vProdLiq`. */
  vUnComLiq?: number;
  vProdLiq?: number;
  /** Vazio vira `SEM GTIN`. */
  cEANTrib?: string;
  cBarraTrib?: string;
  uTrib: string;
  qTrib: number;
  vUnTrib: number;
  vFrete?: number;
  vSeg?: number;
  vDesc?: number;
  vOutro?: number;
  /** 1: o valor do item entra no total da nota. */
  indTot: '0' | '1';
  /** 1 bem móvel usado de pessoa física, 2 venda de bem de capital usado, 3 revenda de bem de capital. */
  indBemMovelUsado?: '1' | '2' | '3';
  /** Atividade do Simples Nacional: 01 a 04 ou 90. Só para optante ou com opção pendente. */
  cAtivSN?: '01' | '02' | '03' | '04' | '90';
  xPed?: string;
  nItemPed?: string;
  nFCI?: string;
  /** Identificação do bem (RENAVAM, IMEI, número de série…). Sai com algum campo informado. */
  identProd?: {
    tpIdentProd?: '01' | '02' | '03' | '04' | '05' | '90' | '91' | '99';
    cIdentProd?: string;
    indAutomotor?: '0' | '1';
  };
}

export interface GCred { cCredPresumido: string; pCredPresumido: number; vCredPresumido: number }

// Blocos do ICMS. Cada bloco só sai quando um dos seus valores é maior que zero.

export interface FCP { vBCFCP?: number; pFCP?: number; vFCP?: number }
export interface FCPST { vBCFCPST?: number; pFCPST?: number; vFCPST?: number }
export interface FCPDif { pFCPDif?: number; vFCPDif?: number; vFCPEfet?: number }
export interface FCPSTRet { vBCFCPSTRet?: number; pFCPSTRet?: number; vFCPSTRet?: number }
export interface Efet { pRedBCEfet?: number; vBCEfet?: number; pICMSEfet?: number; vICMSEfet?: number }
export interface Deson { vICMSDeson?: number; motDesICMS?: string; indDeduzDeson?: '0' | '1' }
export interface STDeson { vICMSSTDeson?: number; motDesICMSST?: string }
export interface Dif { vICMSOp?: number; pDif?: number; vICMSDif?: number }

export type ModBC = '0' | '1' | '2' | '3';
export type ModBCST = '0' | '1' | '2' | '3' | '4' | '5' | '6';

export interface ST {
  modBCST: ModBCST;
  pMVAST?: number;
  pRedBCST?: number;
  vBCST: number;
  pICMSST: number;
  vICMSST: number;
}

interface Proprio { modBC: ModBC; vBC: number; pICMS: number; vICMS: number }
interface Retido { vBCSTRet?: number; pST?: number; vICMSSubstituto?: number; vICMSSTRet?: number }

interface CredSN { pCredSN: number; vCredICMSSN: number }

/**
 * ICMS. `tipo` escolhe o grupo (`ICMS00`, `ICMSPart`, `ICMSST`…).
 * - `51`: em RJ, SP e PR os valores saem mesmo zerados.
 * - `90`: o ICMS próprio só sai com `vBC` ou `vICMS`; o ST, com `vBCST`, `pICMSST` ou `vICMSST`.
 * - `Part`: partilha entre a UF de origem e a de destino.
 * - `ST`: repasse de ICMS ST retido anteriormente.
 * - `02`, `15`, `53`, `61`: monofásico (combustíveis).
 * - `SN…`: Simples Nacional. `SN102` serve os CSOSN 102, 103, 300 e 400; `SN202`, os 202 e 203.
 * - `SN900`: cada bloco só sai com valor, como no `90`.
 * - `PrevistoPagtoAntecip`: nota de débito de pagamento antecipado (`tpNFDebito` 06), qualquer CRT (NT 2026.008).
 */
export type ICMS = { tipo: 'PrevistoPagtoAntecip'; vICMSPrevisto: number } | ({ orig: string } & (
  | ({ tipo: '00' } & Proprio & Omit<FCP, 'vBCFCP'>)
  | ({ tipo: '10' } & Proprio & FCP & ST & FCPST & STDeson)
  | ({ tipo: '20'; pRedBC: number } & Proprio & FCP & Deson)
  | ({ tipo: '30' } & ST & FCPST & Deson)
  | ({ tipo: '40'; CST: '40' | '41' | '50' } & Deson)
  | ({ tipo: '51'; pRedBC?: number; cBenefRBC?: string } & Partial<Proprio> & Dif & FCP & FCPDif)
  | ({ tipo: '60' } & Retido & FCPSTRet & Efet)
  | ({ tipo: '70'; pRedBC: number } & Proprio & FCP & ST & FCPST & Deson & STDeson)
  | ({ tipo: '90'; pRedBC?: number; cBenefRBC?: string } & Partial<Proprio> & Dif & FCP & FCPDif & Partial<ST> & FCPST & Deson & STDeson)
  | ({ tipo: 'Part'; CST: '10' | '90'; pRedBC?: number; pBCOp: number; UFST: string } & Partial<Proprio> & Partial<ST> & FCPST & Deson)
  | ({ tipo: 'ST'; CST: '41' | '60'; vBCSTRet: number; vICMSSTRet: number; vBCSTDest: number; vICMSSTDest: number } & Retido & FCPSTRet & Efet)
  | { tipo: '02'; qBCMono: number; adRemICMS: number; vICMSMono: number }
  | {
    tipo: '15'; qBCMono: number; adRemICMS: number; vICMSMono: number;
    qBCMonoReten: number; adRemICMSReten: number; vICMSMonoReten: number;
    /** Sai junto com `motRedAdRem`. */
    pRedAdRem?: number; motRedAdRem?: string;
  }
  | {
    tipo: '53'; qBCMono: number; adRemICMS?: number; vICMSMonoOp?: number; pDif?: number;
    vICMSMonoDif?: number; vICMSMono?: number; qBCMonoDif?: number; adRemICMSDif?: number;
  }
  | { tipo: '61'; qBCMonoRet: number; adRemICMSRet: number; vICMSMonoRet: number }
  | ({ tipo: 'SN101' } & CredSN)
  | { tipo: 'SN102'; CSOSN: '102' | '103' | '300' | '400' }
  | ({ tipo: 'SN201' } & ST & FCPST & CredSN)
  | ({ tipo: 'SN202'; CSOSN: '202' | '203' } & ST & FCPST)
  | ({ tipo: 'SN500' } & Retido & FCPSTRet & Efet)
  | ({ tipo: 'SN900'; pRedBC?: number } & Partial<Proprio> & Partial<ST> & FCPST & Partial<CredSN>)
));

/** CST 00, 49, 50 e 99 saem em `IPITrib`; os outros, em `IPINT`, só com o CST. */
export interface IPI {
  CNPJProd?: string;
  cSelo?: string;
  qSelo?: number;
  /** Vazio vira `999`. */
  cEnq?: string;
  CST: string;
  vBC?: number;
  pIPI?: number;
  /** Com `qUnid` ou `vUnid`, o cálculo é por unidade e `vBC`/`pIPI` não saem. */
  qUnid?: number;
  vUnid?: number;
  vIPI?: number;
}

/**
 * PIS ou COFINS (`aliq` é `pPIS` ou `pCOFINS`; `valor` é `vPIS` ou `vCOFINS`). O CST escolhe o grupo:
 * 01 e 02 por alíquota, 03 por quantidade, 04 a 09 não tributado, os demais em `Outr`.
 */
export interface PISCOFINS {
  CST: string;
  vBC?: number;
  aliq?: number;
  /** Em `Outr`, com `qBCProd` ou `vAliqProd` o cálculo é por quantidade. */
  qBCProd?: number;
  vAliqProd?: number;
  valor?: number;
}

/** PIS ST ou COFINS ST. Só sai com base ou alíquota, ou com quantidade ou valor por unidade. */
export interface PISCOFINSST extends Omit<PISCOFINS, 'CST'> {
  /** `indSomaPISST` ou `indSomaCOFINSST`. */
  indSoma?: '0' | '1';
}

/** Partilha do ICMS com a UF de destino. Só sai com `pICMSInterPart` maior que zero. */
export interface ICMSUFDest {
  vBCUFDest: number;
  vBCFCPUFDest?: number;
  pFCPUFDest?: number;
  pICMSUFDest: number;
  /** 4, 7 ou 12. */
  pICMSInter: number;
  pICMSInterPart: number;
  vFCPUFDest?: number;
  vICMSUFDest: number;
  vICMSUFRemet: number;
}

/** Imposto Seletivo. Só sai com `vBCIS` maior que zero. */
export interface IS {
  /** 3 dígitos. */
  CSTIS: string;
  /** 6 dígitos. */
  cClassTribIS: string;
  vBCIS: number;
  /** 2 casas. */
  pIS: number;
  /** Alíquota por valor, 4 casas. */
  adRemIS?: number;
  /** `uTrib` e `qTrib` saem juntos. */
  uTrib?: string;
  qTrib?: number;
  vIS: number;
}

export interface GDif { pDif: number; vDif: number }
export interface GDevTrib { pDevTrib?: number; vDevTrib: number }
export interface GRed { pRedAliq: number; pAliqEfet: number }

/** `gDif` só sai com `pDif` maior que zero; `gDevTrib`, com `vDevTrib`; `gRed`, com algum valor ou com compra governamental. */
interface Ajustes { gDif?: GDif; gDevTrib?: GDevTrib; gRed?: GRed }

/** Percentuais com 4 casas; valores com 2. */
export interface GIBSCBS {
  vBC: number;
  /** Redução da base de cálculo. Sai com algum valor maior que zero. */
  gRedBC?: { vRedBCIBS?: number; vRedBCCBS?: number };
  gIBSUF: { pIBSUF: number; vIBSUF: number } & Ajustes;
  gIBSMun: { pIBSMun: number; vIBSMun: number } & Ajustes;
  vIBS: number;
  gCBS: { pCBS: number; vCBS: number; indTransicao408?: boolean } & Ajustes;
  gTribRegular?: {
    CSTReg: string;
    cClassTribReg: string;
    pAliqEfetRegIBSUF: number;
    vTribRegIBSUF: number;
    pAliqEfetRegIBSMun: number;
    vTribRegIBSMun: number;
    pAliqEfetRegCBS: number;
    vTribRegCBS: number;
  };
  /** Obrigatório com `ide.gCompraGov`. */
  gTribCompraGov?: {
    pAliqIBSUF: number;
    vTribIBSUF: number;
    pAliqIBSMun: number;
    vTribIBSMun: number;
    pAliqCBS: number;
    vTribCBS: number;
  };
}

/** Crédito presumido do IBS ou da CBS. Só sai com `pCredPres`; com `vCredPresCondSus`, `vCredPres` não sai. */
export interface GCredPres { pCredPres: number; vCredPres?: number; vCredPresCondSus?: number }

/**
 * IBS e CBS. O CST escolhe o subgrupo, como no ACBr; os outros são descartados:
 * 000, 200, 510, 515, 550 e 830 levam `gIBSCBS`; 800, `gTransfCred`; 811, `gAjusteCompet`.
 */
export interface IBSCBS {
  /** 3 dígitos. */
  CST: string;
  /** 6 dígitos. */
  cClassTrib: string;
  indDoacao?: boolean;
  gIBSCBS?: GIBSCBS;
  /** `competApur` em `AAAA-MM`. */
  gTransfCred?: { competApur: string; vIBS: number; vCBS: number };
  /** `competApur` em `AAAA-MM`. */
  gAjusteCompet?: { competApur: string; vIBS: number; vCBS: number };
  /** Tributação do Simples Nacional. Cada subgrupo só sai com algum valor maior que zero. */
  gTribSN?: { gIBSSN?: { pIBSSN: number; vIBSSN: number }; gCBSSN?: { pCBSSN: number; vCBSSN: number } };
  /** Sai com algum valor ou com `tpNFDebito` 07 (perda em estoque, zerado se ausente). `dPerda` em `AAAA-MM-DD`. */
  gEstornoCred?: { vIBSEstCred?: number; vCBSEstCred?: number; dPerda?: string };
  /** Com `cCredPres` 01 a 04, `xDecPag` vazio sai com a declaração padrão do XSD. */
  gCredPresOper?: { vBCCredPres: number; cCredPres: string; xDecPag?: string; gIBSCredPres?: GCredPres; gCBSCredPres?: GCredPres };
}

/**
 * Em nota de crédito, de débito ou de recebimento de compra governamental (`tpOperGov` 2),
 * ICMS, IPI, PIS, COFINS e ICMSUFDest não saem, salvo `tpNFCredito` 03, 04 e 06 e `tpNFDebito` 06, 07 e 09.
 * Com `tpNFDebito` 06, só o ICMS `PrevistoPagtoAntecip` sai.
 */
export interface Imposto {
  vTotTrib?: number;
  ICMS?: ICMS;
  IPI?: IPI;
  PIS?: PISCOFINS;
  PISST?: PISCOFINSST;
  COFINS?: PISCOFINS;
  COFINSST?: PISCOFINSST;
  ICMSUFDest?: ICMSUFDest;
  IS?: IS;
  IBSCBS?: IBSCBS;
}

/** Só sai com `pDevol` maior que zero. */
export interface ImpostoDevol { pDevol: number; vIPIDevol: number }

/** Só sai com `xTexto`. */
export interface Obs { xCampo: string; xTexto: string }
export interface ObsItem { obsCont?: Obs; obsFisco?: Obs }

/** Um item. O `nItem` é a posição na lista, a partir de 1. */
export interface Det {
  prod: Prod;
  imposto: Imposto;
  impostoDevol?: ImpostoDevol;
  infAdProd?: string;
  obsItem?: ObsItem;
  /** Valor total do item com IBS/CBS. */
  vItem?: number;
  /** Documentos referenciados pelo item, até 99. `indRefPerda`: 1 IBS/CBS, 2 ICMS, 3 os dois. */
  DFeReferenciado?: { chaveAcesso: string; nItem?: number; indRefPerda?: '1' | '2' | '3' }[];
  /** Chaves das notas de pagamento antecipado do item, até 99. Substitui o `ide/gPagAntecipado` (regra BC01-10). */
  gPagAntecipado?: string[];
}

/** Totais do ICMS. O gerador não soma os itens: usa estes valores. Os campos sem `?` no XSD saem `0.00` quando ausentes. */
export interface ICMSTot {
  vBC?: number;
  vICMS?: number;
  vICMSDeson?: number;
  vFCPUFDest?: number;
  vICMSUFDest?: number;
  vICMSUFRemet?: number;
  vFCP?: number;
  vBCST?: number;
  vST?: number;
  vFCPST?: number;
  vFCPSTRet?: number;
  qBCMono?: number;
  vICMSMono?: number;
  qBCMonoReten?: number;
  vICMSMonoReten?: number;
  qBCMonoRet?: number;
  vICMSMonoRet?: number;
  vProd: number;
  vFrete?: number;
  vSeg?: number;
  vDesc?: number;
  vII?: number;
  vIPI?: number;
  vIPIDevol?: number;
  vPIS?: number;
  vCOFINS?: number;
  vOutro?: number;
  vNF: number;
  vTotTrib?: number;
}

/** Retenção de tributos federais. Só sai com algum valor. */
export interface RetTrib {
  vRetPIS?: number;
  vRetCOFINS?: number;
  vRetCSLL?: number;
  vBCIRRF?: number;
  vIRRF?: number;
  vBCRetPrev?: number;
  vRetPrev?: number;
}

/**
 * Totais do IBS e da CBS. Sai sempre que algum item tem `IBSCBS` (sem este objeto, só `vBCIBSCBS` 0.00).
 * Cada subgrupo sai quando um dos seus valores é maior que zero; dentro dele, ausente sai 0.00.
 */
export interface IBSCBSTot {
  vBCIBSCBS?: number;
  gIBS?: {
    gIBSUF?: { vDif?: number; vDevTrib?: number; vIBSUF?: number };
    gIBSMun?: { vDif?: number; vDevTrib?: number; vIBSMun?: number };
    vIBS?: number;
    vCredPres?: number;
    vCredPresCondSus?: number;
  };
  gCBS?: { vDif?: number; vDevTrib?: number; vCBS?: number; vCredPres?: number; vCredPresCondSus?: number };
  gMono?: {
    vIBSMono?: number; vCBSMono?: number; vIBSMonoReten?: number;
    vCBSMonoReten?: number; vIBSMonoRet?: number; vCBSMonoRet?: number;
  };
  gEstornoCred?: { vIBSEstCred?: number; vCBSEstCred?: number };
  gTribSN?: { vIBSSN?: number; vCBSSN?: number };
}

export interface Total {
  vProdLiqTot?: number;
  ICMSTot: ICMSTot;
  retTrib?: RetTrib;
  /** Só sai com `vIS` maior que zero. */
  ISTot?: { vIS: number };
  IBSCBSTot?: IBSCBSTot;
  vNFTot?: number;
}

/** Só sai com algum campo preenchido. */
export interface Transporta {
  /** Até 11 caracteres é CPF; acima disso, CNPJ. */
  CNPJCPF?: string;
  xNome?: string;
  /** Só dígitos ou `ISENTO`. */
  IE?: string;
  xEnder?: string;
  xMun?: string;
  UF?: string;
}

/** Retenção do ICMS do transporte. Sai sempre que informado. */
export interface RetTransp {
  vServ: number;
  vBCRet: number;
  pICMSRet: number;
  vICMSRet: number;
  CFOP: string;
  cMunFG: string;
}

export interface Veiculo { placa: string; UF?: string; RNTC?: string }

export interface Vol {
  /** Ausente sai `0`, como no ACBr. */
  qVol?: number;
  esp?: string;
  marca?: string;
  nVol?: string;
  /** 3 casas. */
  pesoL?: number;
  pesoB?: number;
  /** Números dos lacres. */
  lacres?: string[];
}

export interface Transp {
  /** 0 remetente (CIF), 1 destinatário (FOB), 2 terceiros, 3 próprio do remetente, 4 próprio do destinatário, 9 sem frete. */
  modFrete: '0' | '1' | '2' | '3' | '4' | '9';
  transporta?: Transporta;
  retTransp?: RetTransp;
  /** O XSD aceita veículo e reboques, ou `vagao`, ou `balsa`. */
  veicTransp?: Veiculo;
  reboque?: Veiculo[];
  vagao?: string;
  balsa?: string;
  vol?: Vol[];
}

/** Fatura. Os quatro campos saem sempre (`CamposFatObrigatorios` do ACBr). */
export interface Fat { nFat: string; vOrig: number; vDesc?: number; vLiq: number }
/** `dVenc` em `AAAA-MM-DD`. */
export interface Dup { nDup: string; dVenc: string; vDup: number }
/** Sem fatura e sem duplicata, o grupo não sai. */
export interface Cobr { fat?: Fat; dup?: Dup[] }

export interface Card {
  /** 1 integrado à automação, 2 não integrado. */
  tpIntegra: '1' | '2';
  CNPJ?: string;
  tBand?: string;
  cAut?: string;
  CNPJReceb?: string;
  idTermPag?: string;
}

export interface DetPag {
  /** 0 à vista, 1 a prazo. */
  indPag?: '0' | '1';
  /** Meio de pagamento, 2 dígitos (`01` dinheiro, `03` cartão de crédito…). */
  tPag: string;
  xPag?: string;
  vPag: number;
  /** `AAAA-MM-DD`. */
  dPag?: string;
  /** `CNPJPag` e `UFPag` saem juntos. */
  CNPJPag?: string;
  UFPag?: string;
  card?: Card;
}

export interface Pag { detPag: DetPag[]; vTroco?: number }

export interface InfIntermed { CNPJ: string; idCadIntTran: string }

/** Pagamento vinculado. `nPag` de 1 a 990. */
export interface GPgto { nPag: number; idTransacao: string; tpMeioPgto: string; CNPJReceb: string; CNPJBasePSP: string }

export interface ProcRef {
  nProc: string;
  /** 0 SEFAZ, 1 Justiça Federal, 2 Justiça Estadual, 3 Secex/RFB, 4 CONFAZ, 9 outros. */
  indProc: '0' | '1' | '2' | '3' | '4' | '9';
  tpAto?: '08' | '10' | '12' | '14' | '15';
}

/** Só sai com algum campo preenchido. */
export interface InfAdic {
  infAdFisco?: string;
  infCpl?: string;
  obsCont?: Obs[];
  obsFisco?: Obs[];
  procRef?: ProcRef[];
}

/** Só sai com algum campo preenchido. */
export interface Compra { xNEmp?: string; xPed?: string; xCont?: string }

/** Responsável técnico. CSRT (`idCSRT`, `hashCSRT`) não é gerado. */
export interface InfRespTec { CNPJ: string; xContato: string; email: string; fone: string }

export interface NFe {
  ide: Ide;
  emit: Emit;
  dest: Dest;
  retirada?: LocalRetiradaEntrega;
  entrega?: LocalRetiradaEntrega;
  autXML?: AutXML[];
  det: Det[];
  total: Total;
  transp: Transp;
  cobr?: Cobr;
  pag: Pag;
  infIntermed?: InfIntermed;
  /** Sai em `gPgtoVinc`. */
  gPgto?: GPgto[];
  infAdic?: InfAdic;
  compra?: Compra;
  infRespTec?: InfRespTec;
}
