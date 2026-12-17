// Campos do CT-e Simplificado (modelo 57, tpCTe 5 e 6) versão 4.00, conforme cteTiposBasico_v4.00.xsd (TCTeSimp).
// Cada campo tem a opcionalidade do XSD, não a do ACBr.

import type { Cobr, Comp, Documento, IBSCBS, ICMS, ICMSUFFim, InfRespTec, Pgto, DataISO } from '../tipos.ts';
import type {
  ComplCTe, EmitCTe, EnderecoPais, ICMS60, Ide, InfCarga, InfCteSub, UnidCarga, UnidTransp,
} from '../model.ts';
import type { Aereo, Aquav, Rodo } from '../modelModais.ts';

/** Sem municípios de início e fim (vão em cada `det`), sem `indIEToma` (vai em `toma`), sem `indGlobalizado` e sem `toma3`/`toma4`. */
export type IdeSimp = Omit<Ide, 'cMunIni' | 'xMunIni' | 'cMunFim' | 'xMunFim' | 'indIEToma' | 'indGlobalizado' | 'toma' | 'tpCTe' | 'tpServ' | 'modal'> & {
  /** 5 Simplificado, 6 substituto do Simplificado. */
  tpCTe: '5' | '6';
  /** 0 normal, 1 subcontratação, 2 redespacho. */
  tpServ: '0' | '1' | '2';
  /** 01 rodoviário, 02 aéreo, 03 aquaviário. */
  modal: '01' | '02' | '03';
};

/** Sem `xEmi`, `Entrega`, `origCalc` e `destCalc`. */
export type ComplSimp = Omit<ComplCTe, 'xEmi' | 'Entrega' | 'origCalc' | 'destCalc'>;

export type EmitSimp = EmitCTe;

/** Tomador: o papel (0 remetente a 4 outros) e os dados dele. Sem `xFant` e sem `ISUF`. */
export type TomaSimp = Documento & {
  toma: '0' | '1' | '2' | '3' | '4';
  /** 1 contribuinte, 2 isento, 9 não contribuinte. */
  indIEToma: '1' | '2' | '9';
  IE?: string;
  xNome: string;
  fone?: string;
  enderToma: EnderecoPais;
  email?: string;
};

/** NF-e do `det`. O XSD aceita só uma das listas de unidades. */
export interface InfNFeSimp {
  chNFe: string;
  PIN?: string;
  dPrev?: DataISO;
  infUnidCarga?: UnidCarga[];
  infUnidTransp?: UnidTransp[];
}

export interface InfDocAntSimp {
  chCTe: string;
  /** 1 total, 2 parcial. */
  tpPrest: '1' | '2';
  /** Chaves das NF-e transportadas, na prestação parcial. */
  infNFeTranspParcial?: string[];
}

/** Uma entrega. O `nItem` é a posição na lista + 1. */
export interface DetSimp {
  cMunIni: string;
  xMunIni: string;
  cMunFim: string;
  xMunFim: string;
  vPrest: number;
  vPrestLiq?: number;
  vRec: number;
  Comp?: Comp[];
  IBSCBS?: IBSCBS;
  /** O XSD aceita NF-e ou documentos anteriores, não os dois. */
  docs: { infNFe: InfNFeSimp[] } | { infDocAnt: InfDocAntSimp[] };
}

/** Sem `IBSCBS` e sem `vTotDFe`: no Simplificado eles vão em `det` e em `total`. */
export interface ImpSimp {
  ICMS: ICMS | ICMS60;
  vTotTrib?: number;
  infAdFisco?: string;
  ICMSUFFim?: ICMSUFFim;
}

/** Totais do grupo `IBSCBSTot` (o mesmo do BP-e TM). */
export interface IBSCBSTot {
  vBCIBSCBS: number;
  gIBS: {
    gIBSUF: { vDif: number; vDevTrib: number; vIBSUF: number };
    gIBSMun: { vDif: number; vDevTrib: number; vIBSMun: number };
    vIBS: number;
  };
  gCBS: { vDif: number; vDevTrib: number; vCBS: number };
  /** Sai pelas regras do Simples (`regrasNT2026005`), como o gTribSN do item. */
  gTribSN?: { vIBSSN: number; vCBSSN: number };
  gEstornoCred?: { vIBSEstCred: number; vCBSEstCred: number };
}

export interface TotalSimp {
  vTPrest: number;
  vTPrestLiq?: number;
  vTRec: number;
  /** Sai quando algum `det` tem `IBSCBS`, e então é obrigatório. */
  IBSCBSTot?: IBSCBSTot;
  /** Obrigatório com `IBSCBSTot`. */
  vTotDFe?: number;
}

export interface CTeSimp {
  ide: IdeSimp;
  compl?: ComplSimp;
  emit: EmitSimp;
  toma: TomaSimp;
  /** No Simplificado o `vCarga` é obrigatório. */
  infCarga: InfCarga & { vCarga: number };
  /** De 1 a 999. */
  det: DetSimp[];
  infModal: { rodo: Rodo } | { aereo: Aereo } | { aquav: Aquav };
  cobr?: Cobr;
  /** Obrigatório com tpCTe 6; recusado com 5. */
  infCteSub?: InfCteSub;
  imp: ImpSimp;
  pgtoVinc?: Pgto[];
  total: TotalSimp;
  /** Até 10. */
  autXML?: Documento[];
  infRespTec?: InfRespTec;
}
