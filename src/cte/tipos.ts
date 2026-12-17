// Tipos comuns aos dois modelos da família CT-e (57 e 67), layout 4.00, conforme cteTiposBasico_v4.00.xsd.
// Valores monetários e percentuais são number; códigos são string para manter zeros à esquerda.

import type { UF } from '../comum/util.ts';

export type { UF };

/** Data sem hora, no formato `AAAA-MM-DD`. */
export type DataISO = string;

export interface CompraGov {
  /** Código do ente governamental, 1 a 6, conforme a NT. */
  tpEnteGov: '1' | '2' | '3' | '4' | '5' | '6';
  pRedutor: number;
  /** 1 a 4, conforme a NT. */
  tpOperGov: '1' | '2' | '3' | '4';
  refDFeAnt?: string[];
}

export interface ObsCampo {
  xCampo: string;
  xTexto: string;
}

export interface Endereco {
  xLgr: string;
  nro: string;
  xCpl?: string;
  xBairro: string;
  cMun: string;
  xMun: string;
  CEP?: string;
  UF: UF | 'EX';
}

export interface Emit {
  CNPJ: string;
  IE: string;
  IEST?: string;
  xNome: string;
  xFant?: string;
  enderEmit: Endereco & { fone?: string };
  /** 1 Simples Nacional, 2 SN excesso sublimite, 3 regime normal, 4 MEI. */
  CRT: '1' | '2' | '3' | '4';
  ISUFEmit?: string;
  /** Regime de apuração do IBS/CBS de quem está no Simples ou com opção pendente, 1 a 4 (NT 2026/004). */
  tpRegimeIBSCBS?: '1' | '2' | '3' | '4';
  /**
   * Não é tag. Liga as regras da NT 2026/005 (`fggPelasRegrasNT` do ACBr): o CRT e o tpRegimeIBSCBS decidem
   * gIBSCBS e gTribSN. Sem ela, como o padrão do ACBr desde r49825: gIBSCBS sempre, gTribSN nunca.
   */
  regrasNT2026005?: boolean;
}

/** Informe CNPJ ou CPF. */
export interface Documento {
  CNPJ?: string;
  CPF?: string;
}


/** Componente do valor da prestação. */
export interface Comp {
  xNome: string;
  vComp: number;
}

export interface VPrest {
  vTPrest: number;
  vTPrestLiq?: number;
  vRec: number;
  Comp?: Comp[];
}

interface Deson {
  vICMSDeson?: number;
  cBenef?: string;
}

export type ICMS =
  | { tipo: 'ICMS00'; CST: '00'; vBC: number; pICMS: number; vICMS: number }
  | ({ tipo: 'ICMS20'; CST: '20'; pRedBC: number; vBC: number; pICMS: number; vICMS: number } & Deson)
  | ({ tipo: 'ICMS45'; CST: '40' | '41' | '51' } & Deson)
  | ({ tipo: 'ICMS90'; CST: '90'; pRedBC?: number; vBC: number; pICMS: number; vICMS: number; vCred?: number } & Deson)
  | ({ tipo: 'ICMSOutraUF'; CST: '90'; pRedBCOutraUF?: number; vBCOutraUF: number; pICMSOutraUF: number; vICMSOutraUF: number } & Deson)
  | { tipo: 'ICMSSN'; CST: '90'; indSN: '1' }
  | { tipo: 'gICMSPrevistoPagtoAntecip'; vICMSPrevisto: number };

export interface ICMSUFFim {
  vBCUFFim: number;
  pFCPUFFim: number;
  pICMSUFFim: number;
  pICMSInter: number;
  vFCPUFFim: number;
  vICMSUFFim: number;
  vICMSUFIni: number;
}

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
  gCBS: { pCBS: number; vCBS: number; gALCZFMCBS?: { pAliqEfetRegCBS: number; vTribRegCBS: number } } & AjustesAliquota;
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
  /** Para compra governamental (ide.gCompraGov). */
  gTribCompraGov?: {
    pAliqIBSUF: number;
    vTribIBSUF: number;
    pAliqIBSMun: number;
    vTribIBSMun: number;
    pAliqCBS: number;
    vTribCBS: number;
  };
}

export interface IBSCBS {
  /** 3 dígitos, por exemplo 000. */
  CST: string;
  /** 6 dígitos, por exemplo 000001. */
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

/** Pagamento vinculado à prestação. */
export interface Pgto {
  /** 1 a 990, único no documento. */
  nPag: number;
  /** 2 a 35 caracteres, único no documento. */
  idTransacao: string;
  /** 2 dígitos. */
  tpMeioPgto: string;
  CNPJReceb: string;
  /** 8 primeiros caracteres do CNPJ do PSP. */
  CNPJBasePSP: string;
}

export interface Cobr {
  fat?: { nFat?: string; vOrig?: number; vDesc?: number; vLiq?: number };
  dup?: { nDup?: string; dVenc?: DataISO; vDup?: number }[];
}

export interface InfRespTec {
  CNPJ: string;
  xContato: string;
  email: string;
  fone: string;
}
