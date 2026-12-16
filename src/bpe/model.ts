// Tipos do BP-e TM 1.00 (TBPeTM em bpeTiposBasico_v1.00.xsd). Só a emissão normal.

export type TpAmb = '1' | '2';

export interface Ide {
  cUF: number;
  tpAmb: TpAmb;
  serie: number;
  nBP: number;
  /** Código numérico da chave. Ausente ou 0: sorteado a cada geração. */
  cBP?: number;
  /** 1 rodoviário, 3 aquaviário, 4 ferroviário. */
  modal: '1' | '3' | '4';
  dhEmi: Date;
  /** Data de competência, `AAAA-MM-DD`. */
  dCompet: string;
  /** 1 normal, 2 contingência offline. */
  tpEmis: '1' | '2';
  verProc: string;
  CFOP: string;
  /** Entrada em contingência. Obrigatório com tpEmis 2, proibido com 1. */
  dhCont?: Date;
  /** Motivo da contingência, de 15 a 256 caracteres. Mesma regra do `dhCont`. */
  xJust?: string;
}

export interface EnderEmit {
  xLgr: string;
  nro: string;
  xCpl?: string;
  xBairro: string;
  cMun: string;
  xMun: string;
  CEP?: string;
  UF: string;
  fone?: string;
  email?: string;
}

export interface Emit {
  CNPJ: string;
  IE: string;
  IEST?: string;
  xNome: string;
  xFant?: string;
  /** IM e CNAE vão juntos: informar um exige o outro. */
  IM?: string;
  CNAE?: string;
  /** 1 Simples Nacional, 2 excesso de sublimite, 3 regime normal. */
  CRT: '1' | '2' | '3';
  enderEmit: EnderEmit;
  TAR?: string;
  ISUFEmit?: string;
  /** Regime de apuração do IBS/CBS de quem está no Simples ou com opção pendente, 1 a 4 (NT 2026/004). */
  tpRegimeIBSCBS?: '1' | '2' | '3' | '4';
  /**
   * Não é tag. Liga as regras da NT 2026/005 (`fggPelasRegrasNT` do ACBr): o CRT e o tpRegimeIBSCBS decidem
   * gIBSCBS e gTribSN. Sem ela, como o padrão do ACBr desde r49825: gIBSCBS sempre, gTribSN nunca.
   */
  regrasNT2026005?: boolean;
}

interface Deson {
  /** Com valor, `cBenef` passa a ser obrigatório. */
  vICMSDeson?: number;
  cBenef?: string;
}

export type ICMS =
  | { tipo: 'ICMS00'; CST: '00'; vBC: number; pICMS: number; vICMS: number }
  | ({ tipo: 'ICMS20'; CST: '20'; pRedBC: number; vBC: number; pICMS: number; vICMS: number } & Deson)
  | ({ tipo: 'ICMS45'; CST: '40' | '41' | '51' } & Deson)
  | ({ tipo: 'ICMS90'; CST: '90'; pRedBC?: number; vBC: number; pICMS: number; vICMS: number; vCred?: number } & Deson)
  | { tipo: 'ICMSSN'; CST: '90'; indSN: '1' };

export interface Dif {
  pDif: number;
  vDif: number;
}

export interface DevTrib {
  pDevTrib?: number;
  vDevTrib: number;
}

export interface Red {
  pRedAliq: number;
  pAliqEfet: number;
}

interface AjustesAliquota {
  gDif?: Dif;
  gDevTrib?: DevTrib;
  gRed?: Red;
}

/** Percentuais com até 4 casas; valores com 2. */
export interface GIBSCBS {
  vBC: number;
  gIBSUF: { pIBSUF: number; vIBSUF: number } & AjustesAliquota;
  gIBSMun: { pIBSMun: number; vIBSMun: number } & AjustesAliquota;
  vIBS: number;
  gCBS: { pCBS: number; vCBS: number } & AjustesAliquota;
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
}

export interface IBSCBS {
  /** 3 dígitos. `gIBSCBS` só sai com CST 200. */
  CST: string;
  /** 6 dígitos. */
  cClassTrib: string;
  indDoacao?: boolean;
  gIBSCBS?: GIBSCBS;
  gTribSN?: TribSN;
  gEstornoCred?: { vIBSEstCred: number; vCBSEstCred: number };
}

/** Tributação do Simples Nacional. Cada subgrupo só sai com algum valor maior que zero. */
export interface TribSN {
  gIBSSN?: { pIBSSN: number; vIBSSN: number };
  gCBSSN?: { pCBSSN: number; vCBSSN: number };
}

export interface Imp {
  ICMS: ICMS;
  infAdFisco?: string;
  IBSCBS?: IBSCBS;
}

/** Componente da viagem: categoria de passageiro e quantidade. */
export interface Comp {
  /** Até 15 caracteres. */
  xNome: string;
  /** Até 99999; sai com 5 dígitos. */
  qComp: number;
}

/** Uma viagem do equipamento. */
export interface Det {
  /** 1 a 990, obrigatório no XSD. */
  nViagem: number;
  cMunIni: string;
  cMunFim?: string;
  /** Contador da roleta; início e fim vão juntos. */
  nContInicio?: string;
  nContFim?: string;
  qPass: number;
  vBP: number;
  vBPLiq?: number;
  imp: Imp;
  Comp: Comp[];
}

/** Um equipamento de contagem (roleta). */
export interface DetBPeTM {
  /** 1 a 990, obrigatório e único no documento. */
  idEqpCont: number;
  UFIniViagem: string;
  UFFimViagem?: string;
  placa?: string;
  prefixo?: string;
  det: Det[];
}

/** Totais do grupo `IBSCBSTot`. */
export interface IBSCBSTot {
  vBCIBSCBS: number;
  gIBS: {
    gIBSUF: { vDif: number; vDevTrib: number; vIBSUF: number };
    gIBSMun: { vDif: number; vDevTrib: number; vIBSMun: number };
    vIBS: number;
  };
  gCBS: { vDif: number; vDevTrib: number; vCBS: number };
  /** Só sai com algum valor maior que zero. */
  gTribSN?: { vIBSSN: number; vCBSSN: number };
  gEstornoCred?: { vIBSEstCred: number; vCBSEstCred: number };
}

export interface Total {
  qPass: number;
  vBP: number;
  vBPLiq?: number;
  ICMSTot: { vBC: number; vICMS: number };
  /** Sai quando algum `det` tem `IBSCBS`, e então é obrigatório. */
  IBSCBSTot?: IBSCBSTot;
  /** Obrigatório junto com `IBSCBSTot`; 0 sai 0.00 (gratuidade). */
  vTotDFe?: number;
}

export type Documento = { CNPJ: string; CPF?: never } | { CPF: string; CNPJ?: never };

export interface InfRespTec {
  CNPJ: string;
  xContato: string;
  email: string;
  fone: string;
}

export interface BPeTM {
  ide: Ide;
  emit: Emit;
  detBPeTM: DetBPeTM[];
  total: Total;
  autXML?: Documento[];
  infAdic?: { infAdFisco?: string; infCpl?: string };
  infRespTec?: InfRespTec;
}
