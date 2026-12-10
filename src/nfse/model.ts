// Modelo da DPS 1.01 do Padrão Nacional, só com os grupos do escopo (planos/nfse/00-visao-geral.md).
// Fixos no gerador, por serem o único valor aceito no escopo: tpEmit 1 (prestador) e finNFSe 0 (regular).

/** Um de CNPJ, CPF, NIF ou cNaoNIF, nessa ordem de preferência. */
export interface Identificacao {
  CNPJ?: string;
  CPF?: string;
  NIF?: string;
  /** Motivo de não informar o NIF: 0 não informado na origem, 1 dispensado, 2 não exigido. */
  cNaoNIF?: '0' | '1' | '2';
}

export interface Endereco {
  /** Endereço nacional. Sem ele, vale `endExt`. */
  endNac?: { cMun: string; CEP: string };
  /** `cPais` é a sigla ISO de 2 letras. */
  endExt?: { cPais: string; cEndPost: string; xCidade: string; xEstProvReg: string };
  xLgr: string;
  nro: string;
  xCpl?: string;
  xBairro: string;
}

export interface Pessoa extends Identificacao {
  IM?: string;
  xNome: string;
  end?: Endereco;
  fone?: string;
  email?: string;
}

/** Com tpEmit 1, nome e endereço do prestador vêm do cadastro da Sefin; não vão na DPS. */
export interface Prestador {
  CNPJ?: string;
  CPF?: string;
  IM?: string;
  fone?: string;
  email?: string;
  regTrib: {
    /** 1 não optante, 2 MEI, 3 ME/EPP. */
    opSimpNac: '1' | '2' | '3';
    /** Só sai com opSimpNac 3. */
    regApTribSN?: '1' | '2' | '3';
    regEspTrib: '0' | '1' | '2' | '3' | '4' | '5' | '6' | '9';
  };
}

export interface Substituicao {
  /** Chave (50) da NFS-e substituída. */
  chSubstda: string;
  cMotivo: '01' | '02' | '03' | '04' | '05' | '99';
  xMotivo?: string;
}

export interface Servico {
  /** Um dos dois: município IBGE ou país (ISO 2 letras). */
  locPrest: { cLocPrestacao?: string; cPaisPrestacao?: string };
  cServ: {
    cTribNac: string;
    cTribMun?: string;
    /** Quebra de linha vira o texto `\n`, como no ACBr. */
    xDescServ: string;
    cNBS?: string;
    cIntContrib?: string;
  };
  infoCompl?: { idDocTec?: string; docRef?: string; xPed?: string; xInfComp?: string };
}

export interface PisCofins {
  CST: '00' | '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '49' | '50' | '51' | '52' | '53' | '54' | '55' |
    '56' | '60' | '61' | '62' | '63' | '64' | '65' | '66' | '67' | '70' | '71' | '72' | '73' | '74' | '75' | '98' | '99';
  /** Os três são obrigatórios, salvo com CST 00, 08 e 09, que os descartam. */
  vBCPisCofins?: number;
  pAliqPis?: number;
  pAliqCofins?: number;
  vPis?: number;
  vCofins?: number;
  tpRetPisCofins?: '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
}

/**
 * Sai um só, nesta ordem: `indTotTrib` (só MEI), `pTotTribSN` (só ME/EPP), `pTotTrib`, `vTotTrib`.
 * Sem nenhum, sai `vTotTrib` zerado.
 */
export interface TotTrib {
  vTotTrib?: { vTotTribFed: number; vTotTribEst: number; vTotTribMun: number };
  pTotTrib?: { pTotTribFed: number; pTotTribEst: number; pTotTribMun: number };
  indTotTrib?: '0';
  pTotTribSN?: number;
}

export interface Valores {
  vServPrest: { vReceb?: number; vServ: number };
  vDescCondIncond?: { vDescIncond?: number; vDescCond?: number };
  trib: {
    tribMun: {
      /** 1 tributável, 2 imunidade, 3 exportação, 4 não incidência. */
      tribISSQN: '1' | '2' | '3' | '4';
      cPaisResult?: string;
      /** Só sai com tribISSQN 2. */
      tpImunidade?: '0' | '1' | '2' | '3' | '4' | '5';
      /** 1 não retido, 2 retido pelo tomador, 3 retido pelo intermediário. */
      tpRetISSQN: '1' | '2' | '3';
      pAliq?: number;
    };
    /** Descartado para MEI (opSimpNac 2), como no ACBr. */
    tribFed?: { piscofins?: PisCofins; vRetCP?: number; vRetIRRF?: number; vRetCSLL?: number };
    totTrib: TotTrib;
  };
}

/**
 * IBS/CBS. Achatado de propósito: produção e produção restrita (NT 009) põem `CST` e `cClassTrib`
 * em lugares diferentes, e o gerador monta cada leiaute a partir daqui.
 */
export interface IBSCBS {
  indFinal: '0' | '1';
  /** Obrigatório no leiaute de produção. */
  cIndOp?: string;
  tpOper?: '1' | '2' | '3' | '4' | '5';
  tpEnteGov?: '1' | '2' | '3' | '4';
  CST: string;
  cClassTrib: string;
  cCredPres?: string;
  gTribRegular?: { CSTReg: string; cClassTribReg: string };
  gDif?: { pDifUF: number; pDifMun: number; pDifCBS: number };
}

export interface DPS {
  /** 1 produção, 2 produção restrita. Decide também o leiaute (ver `gerarDPS`). */
  tpAmb: '1' | '2';
  dhEmi: Date;
  verAplic: string;
  serie: number;
  nDPS: number;
  /** AAAA-MM-DD. */
  dCompet: string;
  /** Município emissor (IBGE, 7). Entra no Id da DPS e decide o fuso de `dhEmi`. */
  cLocEmi: string;
  subst?: Substituicao;
  prest: Prestador;
  toma?: Pessoa;
  /** Destinatário diferente do tomador. Presente, `indDest` sai 1; ausente, 0. */
  dest?: Omit<Pessoa, 'IM'>;
  serv: Servico;
  valores: Valores;
  IBSCBS?: IBSCBS;
}
