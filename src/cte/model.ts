// Campos do CT-e modelo 57 versão 4.00, conforme cteTiposBasico_v4.00.xsd (TCTe).
// Os tipos comuns à família CT-e ficam em ./tipos.ts; os modais, em ./modelModais.ts.
// Cada campo tem a opcionalidade do XSD, não a do ACBr. Valores monetários são number; códigos, chaves, CEP e IE são string.

import type {
  Cobr, CompraGov, DataISO, Documento, Emit, Endereco, IBSCBS, ICMS, ICMSUFFim, InfRespTec, ObsCampo, Pgto, UF, VPrest,
} from './tipos.ts';
import type { Aereo, Aquav, Duto, Ferrov, Multimodal, Rodo } from './modelModais.ts';

export type { UF, DataISO };
export type * from './modelModais.ts';

export interface EnderecoPais extends Endereco {
  cPais?: string;
  xPais?: string;
}

/** Tomador do serviço: um dos tomadores do fluxo (0 a 3) ou outro (4, com os dados). */
export interface Toma4 extends Documento {
  toma: '4';
  IE?: string;
  xNome: string;
  xFant?: string;
  fone?: string;
  enderToma: EnderecoPais;
  email?: string;
}

/** 0 remetente, 1 expedidor, 2 recebedor, 3 destinatário. */
export type Toma = { toma: '0' | '1' | '2' | '3' } | Toma4;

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
  /** 1 normal, 2 contingência offline, 4 EPEC, 7 SVC-RS, 8 SVC-SP. */
  tpEmis: '1' | '2' | '4' | '7' | '8';
  /** 1 produção, 2 homologação. */
  tpAmb: '1' | '2';
  /** 0 normal, 1 complemento de valores, 3 substituto. */
  tpCTe: '0' | '1' | '3';
  /** 0 aplicativo do contribuinte, 3 aplicativo fornecido pelo Fisco, 4 emissão pelo Fisco. */
  procEmi: '0' | '3' | '4';
  verProc: string;
  /** Só `1` (CT-e globalizado; a NT 2026.004 o eliminou, o XSD ainda aceita). */
  indGlobalizado?: '1';
  cMunEnv: string;
  xMunEnv: string;
  UFEnv: UF;
  /** 01 rodoviário, 02 aéreo, 03 aquaviário, 04 ferroviário, 05 dutoviário, 06 multimodal. */
  modal: '01' | '02' | '03' | '04' | '05' | '06';
  /** 0 normal, 1 subcontratação, 2 redespacho, 3 redespacho intermediário, 4 serviço vinculado a multimodal. */
  tpServ: '0' | '1' | '2' | '3' | '4';
  cMunIni: string;
  xMunIni: string;
  UFIni: UF | 'EX';
  cMunFim: string;
  xMunFim: string;
  UFFim: UF | 'EX';
  /** 0 recebedor retira a mercadoria no destino, 1 não retira. */
  retira: '0' | '1';
  xDetRetira?: string;
  /** 1 contribuinte, 2 isento, 9 não contribuinte. */
  indIEToma: '1' | '2' | '9';
  toma: Toma;
  /** Entrada em contingência. Com `tpEmis` ≠ 1, junto com `xJust`. */
  dhCont?: Date;
  /** Motivo da contingência, de 15 a 256 caracteres. */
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

export interface Fluxo {
  xOrig?: string;
  /** Passagens, cada uma com até 15 caracteres. */
  pass?: string[];
  xDest?: string;
  xRota?: string;
}

/** Hora no formato `hh:mm:ss`. */
export interface Entrega {
  /** Período: 0 sem data, 1 na data, 2 até a data, 3 a partir da data, 4 no período. */
  data: { tpPer: '0' } | { tpPer: '1' | '2' | '3'; dProg: DataISO } | { tpPer: '4'; dIni: DataISO; dFim: DataISO };
  /** Horário: 0 sem hora, 1 no horário, 2 até o horário, 3 a partir do horário, 4 no intervalo. */
  hora: { tpHor: '0' } | { tpHor: '1' | '2' | '3'; hProg: string } | { tpHor: '4'; hIni: string; hFim: string };
}

export interface ComplCTe {
  xCaracAd?: string;
  xCaracSer?: string;
  xEmi?: string;
  fluxo?: Fluxo;
  Entrega?: Entrega;
  origCalc?: string;
  destCalc?: string;
  xObs?: string;
  ObsCont?: ObsCampo[];
  ObsFisco?: ObsCampo[];
}

/** Emitente: CNPJ ou CPF; a IE é opcional. */
export type EmitCTe = Omit<Emit, 'CNPJ' | 'IE'> & Documento & { IE?: string };

/** Remetente, expedidor, recebedor ou destinatário. */
export interface Participante extends Documento {
  IE?: string;
  xNome: string;
  /** Só no remetente. */
  xFant?: string;
  fone?: string;
  /** Só no destinatário. */
  ISUF?: string;
  ender: EnderecoPais;
  email?: string;
}

/** Só o modelo 57 tem ICMS60 (ICMS cobrado por substituição tributária). */
export interface ICMS60 {
  tipo: 'ICMS60';
  CST: '60';
  vBCSTRet: number;
  vICMSSTRet: number;
  pICMSSTRet: number;
  vCred?: number;
  vICMSDeson?: number;
  cBenef?: string;
}

/** Sem `infTribFed`: o 57 não tem. */
export interface Imp {
  ICMS: ICMS | ICMS60;
  vTotTrib?: number;
  infAdFisco?: string;
  ICMSUFFim?: ICMSUFFim;
  /** Reforma tributária. Quando informado, vTotDFe também é obrigatório. */
  IBSCBS?: IBSCBS;
  vTotDFe?: number;
}

export interface InfQ {
  /** 00 m3, 01 kg, 02 ton, 03 unidade, 04 litros, 05 mmbtu. */
  cUnid: '00' | '01' | '02' | '03' | '04' | '05';
  tpMed: string;
  /** 4 casas. */
  qCarga: number;
}

export interface InfCarga {
  vCarga?: number;
  proPred: string;
  xOutCat?: string;
  infQ: InfQ[];
  vCargaAverb?: number;
}

export interface UnidCarga {
  /** 1 container, 2 ULD, 3 pallet, 4 outros. */
  tpUnidCarga: '1' | '2' | '3' | '4';
  idUnidCarga: string;
  lacUnidCarga?: string[];
  /** 3 casas. */
  qtdRat?: number;
}

export interface UnidTransp {
  /** 1 rodoviário tração, 2 rodoviário reboque, 3 navio, 4 balsa, 5 aeronave, 6 vagão, 7 outros. */
  tpUnidTransp: '1' | '2' | '3' | '4' | '5' | '6' | '7';
  idUnidTransp: string;
  lacUnidTransp?: string[];
  infUnidCarga?: UnidCarga[];
  qtdRat?: number;
}

/** O XSD aceita só uma das duas listas por documento. */
interface Unidades {
  infUnidCarga?: UnidCarga[];
  infUnidTransp?: UnidTransp[];
}

export interface InfNF extends Unidades {
  nRoma?: string;
  nPed?: string;
  /** 01 NF modelo 01 ou 1A, 04 NF de produtor. */
  mod: '01' | '04';
  serie: string;
  nDoc: string;
  dEmi: DataISO;
  vBC: number;
  vICMS: number;
  vBCST: number;
  vST: number;
  vProd: number;
  vNF: number;
  nCFOP: string;
  nPeso?: number;
  PIN?: string;
  dPrev?: DataISO;
}

export interface InfNFe extends Unidades {
  chave: string;
  PIN?: string;
  dPrev?: DataISO;
}

export interface InfOutros extends Unidades {
  /** 00 declaração, 10 dutoviário, 59 CF-e SAT, 65 NFC-e, 99 outros. */
  tpDoc: '00' | '10' | '59' | '65' | '99';
  descOutros?: string;
  nDoc?: string;
  dEmi?: DataISO;
  vDocFisc?: number;
  dPrev?: DataISO;
}

/** O XSD aceita só um dos quatro tipos de documento (NF, NF-e, outros ou DC-e) por CT-e. */
export interface InfDoc {
  infNF?: InfNF[];
  infNFe?: InfNFe[];
  infOutros?: InfOutros[];
  /** Chaves das DC-e. */
  infDCe?: string[];
}

export interface IdDocAntPap {
  /** Código do tipo de documento (tabela do XSD: 00, 01, 07 a 15, 17 a 28). */
  tpDoc: string;
  serie: string;
  subser?: string;
  nDoc: string;
  dEmi: DataISO;
}

/** Um dos dois: documentos em papel ou chaves de CT-e eletrônicos. */
export interface IdDocAnt {
  idDocAntPap?: IdDocAntPap[];
  idDocAntEle?: string[];
}

/** Emitente de documento anterior. `IE` e `UF` vão juntas ou nenhuma. */
export interface DocAnt extends Documento {
  IE?: string;
  UF?: UF;
  xNome: string;
  /** Até 2: um de papel e um eletrônico. */
  idDocAnt: IdDocAnt[];
}

export type InfModal =
  | { rodo: Rodo }
  | { aereo: Aereo }
  | { aquav: Aquav }
  | { ferrov: Ferrov }
  | { duto: Duto }
  | { multimodal: Multimodal };

export interface VeicNovo {
  chassi: string;
  cCor: string;
  xCor: string;
  cMod: string;
  vUnit: number;
  vFrete: number;
}

export interface InfCteSub {
  chCte: string;
  /** 1 o substituto altera o tomador. */
  indAlteraToma?: '1';
}

export interface InfCTeNorm {
  infCarga: InfCarga;
  infDoc?: InfDoc;
  docAnt?: DocAnt[];
  infModal: InfModal;
  veicNovos?: VeicNovo[];
  cobr?: Cobr;
  /** Para tpCTe 3. */
  infCteSub?: InfCteSub;
  infGlobalizado?: { xObs: string };
  /** Chaves dos CT-e multimodais vinculados (tpServ 4). */
  infServVinc?: string[];
}

/** Chave do CT-e complementado. Para tpCTe 1, de 1 a 10. */
export interface InfCteComp {
  chCTe: string;
}

export interface CTe {
  ide: Ide;
  compl?: ComplCTe;
  emit: EmitCTe;
  rem?: Participante;
  exped?: Participante;
  receb?: Participante;
  dest?: Participante;
  vPrest: VPrest;
  imp: Imp;
  /** Até 99 pagamentos. */
  pgtoVinc?: Pgto[];
  /** Para tpCTe 0 (normal) ou 3 (substituto). */
  infCTeNorm?: InfCTeNorm;
  /** Para tpCTe 1. */
  infCteComp?: InfCteComp[];
  /** Até 10. */
  autXML?: Documento[];
  infRespTec?: InfRespTec;
}
