// Modais do CT-e modelo 57 versão 4.00 (conteúdo de `infModal`), conforme cteModal*_v4.00.xsd e cteMultiModal_v4.00.xsd.
// Cada campo tem a opcionalidade do XSD, não a do ACBr.

import type { DataISO, UF } from './tipos.ts';

export interface Rodo {
  RNTRC: string;
  /** Ordens de coleta associadas, até 10. */
  occ?: {
    serie?: string;
    nOcc: string;
    dEmi: DataISO;
    emiOcc: { CNPJ: string; cInt?: string; IE: string; UF: UF; fone?: string };
  }[];
}

export interface Aereo {
  /** 9 dígitos. */
  nMinu?: string;
  /** 11 dígitos. */
  nOCA?: string;
  dPrevAereo: DataISO;
  natCarga: {
    xDime?: string;
    /** 01 a 15 e 99, conforme a tabela de informações de manuseio. */
    cInfManu?: string[];
  };
  tarifa: {
    /** M, G ou E. */
    CL: 'M' | 'G' | 'E';
    cTar?: string;
    vTar: number;
  };
  /** Produtos perigosos. */
  peri?: {
    /** 4 dígitos ou ND. */
    nONU: string;
    qTotEmb: string;
    infTotAP: {
      qTotProd: number;
      /** 1 kg, 2 kg G, 3 litro, 4 m3, 5 unidade. */
      uniAP: '1' | '2' | '3' | '4' | '5';
    };
  }[];
}

/** O XSD aceita só NF ou só NF-e em cada `infDoc` do contêiner. */
export type InfDocAquav =
  | { infNF: { serie: string; nDoc: string; unidRat?: number }[] }
  | { infNFe: { chave: string; unidRat?: number }[] };

export interface Aquav {
  vPrest: number;
  vAFRMM: number;
  xNavio: string;
  /** Até 3. */
  balsa?: { xBalsa: string }[];
  nViag?: string;
  /** N, S, L ou O. */
  direc: 'N' | 'S' | 'L' | 'O';
  irin: string;
  detCont?: {
    nCont: string;
    /** Até 3 lacres. */
    lacre?: string[];
    infDoc?: InfDocAquav;
  }[];
  /** 0 interior, 1 cabotagem. */
  tpNav?: '0' | '1';
}

export interface EnderFerro {
  xLgr: string;
  nro?: string;
  xCpl?: string;
  xBairro?: string;
  cMun: string;
  xMun: string;
  CEP: string;
  UF: UF | 'EX';
}

export interface Ferrov {
  /** 0 próprio, 1 mútuo, 2 rodoferroviário, 3 rodoviário. */
  tpTraf: '0' | '1' | '2' | '3';
  /** Tráfego mútuo. */
  trafMut?: {
    /** 1 ferrovia de origem, 2 ferrovia de destino. */
    respFat: '1' | '2';
    ferrEmi: '1' | '2';
    vFrete: number;
    chCTeFerroOrigem?: string;
    ferroEnv?: { CNPJ: string; cInt?: string; IE?: string; xNome: string; enderFerro: EnderFerro }[];
  };
  fluxo: string;
}

export interface Duto {
  vTar?: number;
  dIni: DataISO;
  dFim: DataISO;
  dRefPgto?: DataISO;
  /** 1 gasoduto, 2 oleoduto, 3 outros. */
  classDuto?: '1' | '2' | '3';
  /** 0 firme, 1 interruptível, 2 mista. */
  tpContratacao?: '0' | '1' | '2';
  codPontoEntrada?: string;
  codPontoSaida?: string;
  nContrato?: string;
}

export interface Multimodal {
  COTM: string;
  /** 0 não negociável, 1 negociável. */
  indNegociavel: '0' | '1';
  seg?: { infSeg: { xSeg: string; CNPJ?: string }; nApol: string; nAver: string };
}
