// Campos do CT-e OS (modelo 67) versão 4.00, conforme cteTiposBasico_v4.00.xsd (TCTeOS).
// Os tipos comuns à família CT-e ficam em ../tipos.ts.

import type {
  Cobr, CompraGov, DataISO, Documento, Emit, Endereco, IBSCBS, ICMS, ICMSUFFim, InfRespTec, ObsCampo, Pgto, UF, VPrest,
} from '../tipos.ts';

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

export interface Compl {
  xCaracAd?: string;
  xCaracSer?: string;
  xEmi?: string;
  xObs?: string;
  ObsCont?: ObsCampo[];
  ObsFisco?: ObsCampo[];
}

export interface Toma extends Documento {
  IE?: string;
  xNome: string;
  xFant?: string;
  fone?: string;
  enderToma: Endereco & { cPais?: string; xPais?: string };
  email?: string;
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
