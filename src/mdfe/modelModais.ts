// Modais do MDF-e (mdfeModal{Rodoviario,Aereo,Aquaviario,Ferroviario}_v3.00.xsd).
import type { DataISO, UF } from './model.ts';

export interface PropVeic {
  CNPJ?: string;
  CPF?: string;
  RNTRC: string;
  xNome: string;
  /** `ISENTO` fica como está; número vira só dígitos; vazio sai `<IE/>`. */
  IE?: string;
  UF: UF;
  /** 0 TAC agregado, 1 TAC independente, 2 outros. */
  tpProp: '0' | '1' | '2';
}

interface Veiculo {
  cInt?: string;
  placa: string;
  RENAVAM?: string;
  tara: number;
  capM3?: number;
  /** Só com documento, `RNTRC` ou `xNome`. */
  prop?: PropVeic;
  tpCar: '00' | '01' | '02' | '03' | '04' | '05';
  UF?: UF;
}

export interface VeicTracao extends Veiculo {
  capKG?: number;
  /** Até 10. */
  condutor?: { xNome: string; CPF: string }[];
  tpRod: '01' | '02' | '03' | '04' | '05' | '06';
}

export interface VeicReboque extends Veiculo {
  capKG: number;
}

export interface DispValePed {
  CNPJForn: string;
  /** Com 11 dígitos sai `CPFPg` (como o ACBr, que decide pelo tamanho). */
  CNPJPg?: string;
  CPFPg?: string;
  nCompra?: string;
  vValePed: number;
  tpValePed?: '01' | '04';
}

export interface InfContratante {
  xNome?: string;
  CNPJ?: string;
  CPF?: string;
  idEstrangeiro?: string;
  /** Só sai com `NroContrato` e `vContratoGlobal` diferente de 0. */
  infContrato?: { NroContrato: string; vContratoGlobal: number };
}

/** Também é o `infPag` dos eventos 110116 e 110118 (parte 07). */
export interface InfPag {
  xNome?: string;
  CNPJ?: string;
  CPF?: string;
  idEstrangeiro?: string;
  Comp: { tpComp: '01' | '02' | '03' | '04' | '99'; vComp: number; xComp?: string }[];
  vContrato: number;
  indAltoDesemp?: '1';
  indPag: '0' | '1';
  vAdiant?: number;
  indAntecipaAdiant?: '1';
  /** Só sai com `indPag` '1' (a prazo). */
  infPrazo?: { nParcela: number; dVenc: DataISO; vParcela: number }[];
  tpAntecip?: '0' | '1' | '2';
  /** Sai sempre: `PIX`, senão `CNPJIPEF`, senão `codBanco` + `codAgencia`. */
  infBanc: { PIX?: string; CNPJIPEF?: string; codBanco?: string; codAgencia?: string };
}

export interface InfANTT {
  RNTRC?: string;
  infCIOT?: { CIOT?: string; CNPJ?: string; CPF?: string }[];
  valePed?: { disp: DispValePed[]; categCombVeic?: '02' | '04' | '06' | '07' | '08' | '10' | '11' | '12' | '13' | '14' };
  infContratante?: InfContratante[];
  infPag?: InfPag[];
}

export interface Rodo {
  /** Só sai com `RNTRC`, `infCIOT`, `valePed.disp`, `infContratante` ou `infPag`. */
  infANTT?: InfANTT;
  veicTracao: VeicTracao;
  /** Até 3. */
  veicReboque?: VeicReboque[];
  codAgPorto?: string;
  lacRodo?: string[];
}

export interface Aereo {
  nac: string;
  matr: string;
  nVoo: string;
  cAerEmb: string;
  cAerDes: string;
  /** `AAAA-MM-DD`. */
  dVoo: DataISO;
}

export interface Aquav {
  irin: string;
  tpEmb: string;
  cEmbar: string;
  xEmbar: string;
  /** Padrão do XSD `[1-9][0-9]{0,9}`. */
  nViag: string;
  cPrtEmb: string;
  cPrtDest: string;
  prtTrans?: string;
  tpNav?: '0' | '1';
  /** Até 5. */
  infTermCarreg?: { cTermCarreg: string; xTermCarreg: string }[];
  /** Até 5. */
  infTermDescarreg?: { cTermDescarreg: string; xTermDescarreg: string }[];
  /** Até 30. */
  infEmbComb?: { cEmbComb: string; xBalsa: string }[];
  infUnidCargaVazia?: { idUnidCargaVazia: string; tpUnidCargaVazia: '1' | '2' | '3' | '4' }[];
  infUnidTranspVazia?: { idUnidTranspVazia: string; tpUnidTranspVazia: '1' | '2' }[];
  MMSI?: string;
}

export interface Ferrov {
  /** `dhTrem` sai no fuso da UF de `ide.cUF`. */
  trem: { xPref: string; dhTrem?: Date; xOri: string; xDest: string; qVag: number };
  /** Ao menos um. */
  vag: { pesoBC: number; pesoR: number; tpVag?: string; serie: string; nVag: number; nSeq?: number; TU: number }[];
}

export type InfModal = { rodo: Rodo } | { aereo: Aereo } | { aquav: Aquav } | { ferrov: Ferrov };
