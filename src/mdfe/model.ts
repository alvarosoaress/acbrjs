// Modelo do MDF-e (modelo 58, layout 3.00), na ordem do XSD (mdfeTiposBasico_v3.00.xsd).
import type { UF } from '../comum/util.ts';
import type { InfModal } from './modelModais.ts';

export type { UF };
/** Data `AAAA-MM-DD`. */
export type DataISO = string;

/** Informe CNPJ ou CPF. */
export interface Documento {
  CNPJ?: string;
  CPF?: string;
}

export interface InfMunCarrega {
  cMunCarrega: string;
  xMunCarrega: string;
}

export interface Ide {
  cUF: number;
  tpAmb: '1' | '2';
  /** 1 transportadora, 2 carga própria, 3 CT-e globalizado. */
  tpEmit: '1' | '2' | '3';
  tpTransp?: '1' | '2' | '3';
  serie: number;
  nMDF: number;
  /** Sem ele, o gerador sorteia. A chave nunca é lida do objeto. */
  cMDF?: number;
  /** 1 rodoviário, 2 aéreo, 3 aquaviário, 4 ferroviário. */
  modal: '1' | '2' | '3' | '4';
  dhEmi: Date;
  /** 1 normal, 2 contingência offline. */
  tpEmis: '1' | '2';
  procEmi: '0';
  verProc: string;
  UFIni: UF | 'EX';
  UFFim: UF | 'EX';
  infMunCarrega: InfMunCarrega[];
  infPercurso?: (UF | 'EX')[];
  dhIniViagem?: Date;
  indCanalVerde?: '1';
  indCarregaPosterior?: '1';
}

export interface EnderEmit {
  xLgr: string;
  nro: string;
  xCpl?: string;
  xBairro: string;
  cMun: string;
  xMun: string;
  CEP?: string;
  UF: UF;
  fone?: string;
  email?: string;
}

export interface Emit extends Documento {
  IE?: string;
  xNome: string;
  xFant?: string;
  enderEmit: EnderEmit;
}

export interface UnidCarga {
  tpUnidCarga: '1' | '2' | '3' | '4';
  idUnidCarga: string;
  lacUnidCarga?: string[];
  qtdRat?: number;
}

export interface UnidTransp {
  tpUnidTransp: '1' | '2' | '3' | '4' | '5' | '6' | '7';
  idUnidTransp: string;
  lacUnidTransp?: string[];
  infUnidCarga?: UnidCarga[];
  qtdRat?: number;
}

/** Produto perigoso. */
export interface Peri {
  nONU: string;
  xNomeAE?: string;
  xClaRisco?: string;
  grEmb?: string;
  qTotProd: string;
  qVolTipo?: string;
}

export interface InfEntregaParcial {
  qtdTotal: number;
  qtdParcial: number;
}

export interface InfCTe {
  chCTe: string;
  SegCodBarra?: string;
  indReentrega?: '1';
  infUnidTransp?: UnidTransp[];
  peri?: Peri[];
  /** Só no modal aéreo. */
  infEntregaParcial?: InfEntregaParcial;
  /** Anda junto com `infNFePrestParcial`. */
  indPrestacaoParcial?: '1';
  infNFePrestParcial?: string[];
}

export interface InfNFe {
  chNFe: string;
  SegCodBarra?: string;
  indReentrega?: '1';
  infUnidTransp?: UnidTransp[];
  peri?: Peri[];
}

/** Só no modal aquaviário. */
export interface InfMDFeTransp {
  chMDFe: string;
  indReentrega?: '1';
  infUnidTransp?: UnidTransp[];
  peri?: Peri[];
}

export interface InfMunDescarga {
  cMunDescarga: string;
  xMunDescarga: string;
  /** Só com `tpEmit` 1 (e `indCarregaPosterior` diferente de 1). */
  infCTe?: InfCTe[];
  /** Só com `tpEmit` 2 e 3 (e `indCarregaPosterior` diferente de 1). */
  infNFe?: InfNFe[];
  infMDFeTransp?: InfMDFeTransp[];
}

export interface InfDoc {
  infMunDescarga: InfMunDescarga[];
}

export interface Seg {
  /** `CNPJ`/`CPF` só saem com `respSeg` `'2'` (contratante). */
  infResp: Documento & { respSeg: '1' | '2' };
  /** Obrigatório com `tpEmit` 1 e 3. */
  infSeg?: { xSeg: string; CNPJ: string };
  nApol?: string;
  nAver?: string[];
}

export type LocalLotacao = { CEP: string } | { latitude: number; longitude: number };

export interface ProdPred {
  tpCarga: '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '10' | '11' | '12';
  xProd: string;
  cEAN?: string;
  NCM?: string;
  infLotacao?: { infLocalCarrega: LocalLotacao; infLocalDescarrega: LocalLotacao };
}

export interface Tot {
  qCTe?: number;
  qNFe?: number;
  qMDFe?: number;
  vCarga: number;
  /** 01 kg, 02 ton. */
  cUnid: '01' | '02';
  qCarga: number;
}

export interface InfAdic {
  infAdFisco?: string;
  infCpl?: string;
}

export interface InfRespTec {
  CNPJ: string;
  xContato: string;
  email: string;
  fone: string;
}

export interface MDFe {
  ide: Ide;
  emit: Emit;
  infModal: InfModal;
  infDoc: InfDoc;
  seg?: Seg[];
  prodPred?: ProdPred;
  tot: Tot;
  lacres?: string[];
  /** Até 10. */
  autXML?: Documento[];
  infAdic?: InfAdic;
  infRespTec?: InfRespTec;
}
