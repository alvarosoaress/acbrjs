// Campos do CT-e OS (modelo 67) versão 4.00, conforme cteTiposBasico_v4.00.xsd (TCTeOS).
// Valores monetários e percentuais são number; códigos são string para manter zeros à esquerda.

import type { UF } from '../comum/util.ts';

export type { UF };

/** Data sem hora, no formato `AAAA-MM-DD`. */
export type DataISO = string;

export interface Ide {
  cUF: number;
  /** Código numérico de 8 dígitos. Ausente ou 0: sorteado na geração. */
  cCT?: number;
  CFOP: string;
  natOp: string;
  serie: number;
  nCT: number;
  dhEmi: Date;
  /** 1 retrato, 2 paisagem. */
  tpImp: '1' | '2';
  /** 1 normal, 2 contingência offline, 7 SVC-RS, 8 SVC-SP. */
  tpEmis: '1' | '2' | '7' | '8';
  /** 1 produção, 2 homologação. */
  tpAmb: '1' | '2';
  /** 0 normal, 1 complemento de valores, 3 substituto. */
  tpCTe: '0' | '1' | '3';
  /** 0 aplicativo do contribuinte, 3 aplicativo fornecido pelo Fisco. */
  procEmi: '0' | '3';
  verProc: string;
  cMunEnv: string;
  xMunEnv: string;
  UFEnv: UF;
  /** 01 rodoviário, 02 aéreo, 03 aquaviário, 04 ferroviário. */
  modal: '01' | '02' | '03' | '04';
  /** 6 transporte de pessoas, 7 transporte de valores, 8 excesso de bagagem. */
  tpServ: '6' | '7' | '8';
  /** 1 contribuinte, 2 isento, 9 não contribuinte. */
  indIEToma: '1' | '2' | '9';
  cMunIni?: string;
  xMunIni?: string;
  UFIni?: UF;
  cMunFim?: string;
  xMunFim?: string;
  UFFim?: UF;
  /** UFs de percurso, até 25. */
  infPercurso?: UF[];
  /** Entrada em contingência. Obrigatório com tpEmis 2 (offline), proibido nos outros: no SVC (7, 8), a SEFAZ rejeita com 586. */
  dhCont?: Date;
  /** Motivo da contingência, de 15 a 256 caracteres. Mesma regra do `dhCont`. */
  xJust?: string;
  /** Compra governamental. */
  gCompraGov?: CompraGov;
  /** 1 pagamento antecipado integral, 3 pagamento antecipado parcial. */
  tpPagAnt?: '1' | '3';
  /** Chaves dos DF-e de pagamento antecipado, até 99. */
  gPagAntecipado?: string[];
  /** Chave do CT-e referenciado para cobrar multa e juros. */
  gMultaJuros?: { chCTeRef: string };
}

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

export interface Compl {
  xCaracAd?: string;
  xCaracSer?: string;
  xEmi?: string;
  xObs?: string;
  ObsCont?: ObsCampo[];
  ObsFisco?: ObsCampo[];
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

export interface Toma extends Documento {
  IE?: string;
  xNome: string;
  xFant?: string;
  fone?: string;
  enderToma: Endereco & { cPais?: string; xPais?: string };
  email?: string;
}

export interface VPrest {
  vTPrest: number;
  vTPrestLiq?: number;
  vRec: number;
  Comp?: { xNome: string; vComp: number }[];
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

export interface InfTribFed {
  vPIS?: number;
  vCOFINS?: number;
  vIR?: number;
  vINSS?: number;
  vCSLL?: number;
}

export interface Imp {
  ICMS: ICMS;
  vTotTrib?: number;
  infAdFisco?: string;
  ICMSUFFim?: ICMSUFFim;
  infTribFed?: InfTribFed;
  /** Reforma tributária. Quando informado, vTotDFe também é obrigatório. */
  IBSCBS?: IBSCBS;
  vTotDFe?: number;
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

export type InfDocRef =
  | { nDoc: string; serie?: string; subserie?: string; dEmi: DataISO; vDoc?: number }
  | { chBPe: string };

export interface Seg {
  /** 4 emitente, 5 tomador. */
  respSeg: '4' | '5';
  xSeg?: string;
  nApol?: string;
}

/** Informe TAF ou NroRegEstadual. */
export interface RegistroANTT {
  TAF?: string;
  NroRegEstadual?: string;
}

export interface RodoOS extends RegistroANTT {
  veic?: {
    placa: string;
    RENAVAM?: string;
    prop?: Documento & RegistroANTT & {
      xNome: string;
      IE?: string;
      UF?: UF | 'EX';
      /** 0 TAC agregado, 1 TAC independente, 2 outros. */
      tpProp: '0' | '1' | '2';
    };
    UF?: UF | 'EX';
  };
  infFretamento?: {
    /** 1 eventual, 2 contínuo. */
    tpFretamento: '1' | '2';
    /** Só para fretamento eventual. */
    dhViagem?: Date;
  };
}

export interface Cobr {
  fat?: { nFat?: string; vOrig?: number; vDesc?: number; vLiq?: number };
  dup?: { nDup?: string; dVenc?: DataISO; vDup?: number }[];
}

export interface InfGTVe {
  chCTe: string;
  /** tpComp: 1 custódia, 2 embarque, 3 tempo de espera, 4 malote, 5 ad valorem, 6 outros. */
  Comp: { tpComp: '1' | '2' | '3' | '4' | '5' | '6'; vComp: number; xComp?: string }[];
}

export interface InfCTeNorm {
  infServico: { xDescServ: string; qCarga?: number };
  infDocRef?: InfDocRef[];
  seg?: Seg[];
  /** Obrigatório quando modal = 01 e tpServ diferente de 7. */
  rodoOS?: RodoOS;
  infCteSub?: { chCte: string };
  /** Chave do CT-e cancelado; só quando tpServ = 7. */
  refCTeCanc?: string;
  cobr?: Cobr;
  infGTVe?: InfGTVe[];
}

export interface InfRespTec {
  CNPJ: string;
  xContato: string;
  email: string;
  fone: string;
}

export interface CTeOS {
  ide: Ide;
  compl?: Compl;
  emit: Emit;
  toma?: Toma;
  vPrest: VPrest;
  imp: Imp;
  /** Até 99 pagamentos. */
  pgtoVinc?: Pgto[];
  /** Para tpCTe 0 (normal) ou 3 (substituto). */
  infCTeNorm?: InfCTeNorm;
  /** Chaves dos CT-e complementados, até 10. Para tpCTe 1. */
  infCteComp?: string[];
  autXML?: Documento[];
  infRespTec?: InfRespTec;
}
