/**
 * DANFE em PDF (retrato A4) a partir do XML (nfeProc ou NFe sem protocolo).
 *
 * Porte do TfrlDANFeRLRetratoRTC (padrão, com IBS/CBS/IS) e do TfrlDANFeRLRetrato
 * do ACBr (Fortes Report). Aqui o XML vira um modelo já formatado; o desenho fica
 * em danfeReforma.ts e danfeLayout.ts.
 */
import { documentoDANFE } from './danfeLayout.ts';
import { documentoDANFEReforma } from './danfeReforma.ts';
import { ErroDFe } from '../comum/erros.ts';
import { gerarPdf } from '../comum/pdf.ts';
import { chaveContingencia } from '../comum/util.ts';
import { naThread } from '../comum/threads.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, formatarNumero, inteiro, lerRaiz, normalizarLogo,
  numero, quebraLinhas, soNumeros, texto, valor, type No,
} from '../comum/pdfDados.ts';

export interface OpcoesDANFE {
  /** PNG ou JPEG, em Buffer ou base64 (com ou sem `data:`). Logo inválido é ignorado. */
  logo?: Buffer | string;
  /** Imprime a faixa "NF-e CANCELADA" sem o XML do evento de cancelamento. */
  cancelada?: boolean;
  /** Texto do rodapé dos dados adicionais, à direita. Sem ele, nada é impresso. */
  sistema?: string;
  /** `reforma` (padrão): quadros de IBS, CBS e IS (TfrlDANFeRLRetratoRTC). `padrao`: o retrato anterior. */
  leiaute?: 'reforma' | 'padrao';
  /** EPEC (tpEmis 4) ainda sem autorização: o registro do evento, impresso no lugar do protocolo. */
  epec?: { nProt: string; dhRegEvento?: string };
}

export function lerXml(xml: string) {
  const raiz = lerRaiz(xml, 'XML da NF-e inválido');
  const proc = raiz.nfeProc ?? null;
  const nfe = proc?.NFe ?? raiz.NFe;
  const inf = nfe?.infNFe;
  if (!inf || texto(inf.ide?.mod) !== '55') throw new ErroDFe('validacao', 'O XML não é de uma NF-e (modelo 55)');
  return { inf, supl: nfe.infNFeSupl ?? {}, prot: proc?.protNFe?.infProt ?? {} };
}

/* --------------------------- tabelas da ACBr --------------------------- */

const FRETE: Record<string, string> = {
  0: '0 - REMETENTE', 1: '1 - DESTINATARIO', 2: '2 - TERCEIROS', 3: '3 - PROP/REMT', 4: '4 - PROP/DEST', 9: '9 - SEM FRETE',
};
const PAGAMENTO: Record<string, string> = {
  '01': 'Dinheiro', '02': 'Cheque', '03': 'Cartão de Crédito', '04': 'Cartão de Débito', '05': 'Cartão da Loja (Private Label)',
  '10': 'Vale Alimentação', '11': 'Vale Refeição', '12': 'Vale Presente', '13': 'Vale Combustível', '14': 'Duplicata Mercantil',
  '15': 'Boleto Bancário', '16': 'Deposito Bancário', '17': 'PIX - Dinâmico', '18': 'Transferência Bancária',
  '19': 'Programa Fidelidade', '90': 'Sem Pagamento', '98': 'Regime Especial NFF', '99': 'Outro', '20': 'PIX - Estático',
  '21': 'Crédito em Loja', '22': 'Falha de hardware do sistema emissor', '91': 'Pagamento Posterior', '23': 'PIX - Automatico',
  '24': 'TEF - Book Transfer',
};
const ORIGEM_PROCESSO: Record<string, string> = { 0: 'SEFAZ', 1: 'JUSTIÇA FEDERAL', 2: 'JUSTIÇA ESTADUAL', 3: 'SECEX/RFB', 9: 'OUTROS' };
const CANCELADA = [101, 135, 151, 155];
const DENEGADA = [110, 205, 301, 302];

/* ------------------------- XML -> modelo do PDF ------------------------- */

// O ACBr imprime 2 casas por padrão e corta o resto; aqui saem as casas que o XML tiver.
const decimal = (v: No, max: number) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: max }).format(numero(v));
const doc = (o: No) => cnpjCpf(o?.CNPJ ?? o?.CPF);
const logradouro = (e: No, separador: string) =>
  texto(e?.xLgr) + (texto(e?.nro) === '0' ? '' : `, ${texto(e?.nro)}`) + (texto(e?.xCpl) ? separador + texto(e.xCpl) : '');

// GerarChaveContingencia do ACBr: UF e documento do destinatário; na entrada, a UF do emitente.
function chaveDeContingencia(inf: No): string {
  const dest = inf.dest ?? {};
  const tot = inf.total?.ICMSTot ?? {};
  const exterior = texto(dest.enderDest?.UF) === 'EX';
  const cMun = texto(inf.ide?.tpNF) === '1' ? dest.enderDest?.cMun : inf.emit?.enderEmit?.cMun;
  return chaveContingencia({
    uf: exterior ? '99' : soNumeros(cMun).slice(0, 2),
    tpEmis: texto(inf.ide?.tpEmis),
    cnpjCpf: exterior ? '' : texto(dest.CNPJ ?? dest.CPF),
    valor: numero(tot.vNF),
    icms: numero(tot.vICMS) !== 0,
    st: numero(tot.vST) !== 0,
    dia: Number(texto(inf.ide?.dhEmi).slice(8, 10)),
  });
}

/**
 * Contingência no quadro do protocolo, como o Fortes (DefinirCabecalho): FS-IA e FS-DA imprimem
 * a chave de contingência; o EPEC sem autorização, o registro do evento. A faixa sai com tpEmis
 * diferente de 1; no EPEC, só até a autorização.
 */
function protocolo(inf: No, prot: No, cancelada: boolean, epec?: OpcoesDANFE['epec']) {
  const tpEmis = texto(inf.ide?.tpEmis) || '1';
  let r = protocoloNormal(inf, prot, cancelada);
  // Em contingência, sem protocolo não é "não enviada": esse aviso e essa tarja só saem na emissão normal.
  if (tpEmis !== '1' && inteiro(prot.cStat) === 0 && !r.faixa) {
    r = { ...r, aviso: null, homologacao: texto(inf.ide?.tpAmb) === '2' ? 'AMBIENTE DE HOMOLOGAÇÃO - NF-E SEM VALOR FISCAL' : null };
  }
  const semProtocolo = !texto(prot.nProt);
  const dhCont = texto(inf.ide?.dhCont);
  const xJust = texto(inf.ide?.xJust);
  const contingencia = tpEmis === '1' || (tpEmis === '4' && !semProtocolo) ? null : {
    aviso: tpEmis === '4'
      ? 'DANFE impresso em contingência - DPEC regularmente recebida pela Receita Federal do Brasil'
      : 'DANFE em Contingência - Impresso em decorrência de problemas técnicos',
    linha: dhCont && xJust ? `Data / Hora da entrada em contingência: ${dataHora(dhCont)} Motivo contingência: ${xJust}` : '',
  };
  const extra = { contingencia, barrasContingencia: null as string | null, substitui: null as string | null };
  if (r.faixa) return { ...r, ...extra };
  if (tpEmis === '2' || tpEmis === '5') {
    const chave = chaveDeContingencia(inf);
    const t = formatarChave(chave);
    return { ...r, descricao: 'DADOS DA NF-E', texto: t, consulta: false, ...extra, barrasContingencia: chave, substitui: t };
  }
  if (tpEmis === '4' && semProtocolo) {
    const t = epec ? `${epec.nProt} ${dataHora(epec.dhRegEvento)}`.trim() : '';
    return { ...r, descricao: 'NÚMERO DE REGISTRO DO EPEC', texto: t, consulta: true, ...extra, substitui: t };
  }
  return { ...r, ...extra };
}

function protocoloNormal(inf: No, prot: No, cancelada: boolean) {
  const cStat = inteiro(prot.cStat);
  const homologacao = texto(inf.ide?.tpAmb) === '2' ? 'AMBIENTE DE HOMOLOGAÇÃO - NF-E SEM VALOR FISCAL' : null;
  const base = {
    descricao: 'PROTOCOLO DE AUTORIZAÇÃO DE USO',
    texto: `${texto(prot.nProt)} ${dataHora(prot.dhRecbto)}`.trim(),
    // Texto em vermelho no lugar do código de barras.
    aviso: null as string | null,
    faixa: null as string | null,
    consulta: cStat > 0,
    homologacao,
  };
  if (cancelada || CANCELADA.includes(cStat)) {
    return { ...base, descricao: 'PROTOCOLO DE HOMOLOGAÇÃO DE CANCELAMENTO', aviso: 'NF-e CANCELADA', faixa: 'NF-e CANCELADA' };
  }
  if (DENEGADA.includes(cStat)) return { ...base, descricao: 'PROTOCOLO DE DENEGAÇÃO DE USO', aviso: 'NF-e DENEGADA', faixa: 'NF-e DENEGADA' };
  if ([100, 120, 150].includes(cStat)) return base;
  if (cStat > 0) return { ...base, descricao: '', texto: '', aviso: texto(prot.xMotivo) };
  return {
    ...base, descricao: '', texto: '', aviso: 'NF-E NÃO ENVIADA PARA SEFAZ',
    homologacao: 'NF-e NÃO PROTOCOLADA NA SEFAZ - SEM VALOR FISCAL',
  };
}

function local(l: No) {
  if (!texto(l?.xLgr)) return null;
  return {
    nome: texto(l.xNome), documento: doc(l), ie: texto(l.IE), endereco: logradouro(l, ' - '), bairro: texto(l.xBairro),
    cep: cep(l.CEP), municipio: texto(l.xMun), uf: texto(l.UF), fone: formatarFone(l.fone),
  };
}

function item(det: No) {
  const p = det.prod ?? {};
  const icms: No = Object.values(det.imposto?.ICMS ?? {})[0] ?? {};
  const ipi = det.imposto?.IPI?.IPITrib ?? {};
  const infAd = quebraLinhas(det.infAdProd).trim();
  return {
    codigo: texto(p.cProd),
    descricao: texto(p.xProd) + (infAd ? `\n${infAd}` : ''),
    ncm: texto(p.NCM),
    // Serviço (ISSQN) não tem CST do ICMS.
    cst: det.imposto?.ISSQN ? '' : texto(icms.orig) + texto(icms.CSOSN ?? icms.CST),
    cfop: texto(p.CFOP),
    unidade: texto(p.uCom),
    quantidade: decimal(p.qCom, 4),
    valorUnitario: decimal(p.vUnCom, 10),
    total: valor(p.vProd),
    desconto: valor(p.vDesc),
    baseIcms: valor(icms.vBC),
    valorIcms: valor(icms.vICMS),
    valorIpi: valor(ipi.vIPI),
    aliqIcms: valor(icms.pICMS),
    aliqIpi: valor(ipi.pIPI),
  };
}

// MontaLadoALado do ACBr: "NFe Ref.:(chave), (chave), CTe Ref.:(chave)".
function referenciados(refs: No[]): string {
  let r = '';
  const junta = (rotulo: string, t: string) => { r += (r ? (r.includes(rotulo) ? ', ' : `, ${rotulo}`) : rotulo) + `(${t})`; };
  for (const ref of refs) {
    const chave = texto(ref.refNFe ?? ref.refNFeSig);
    if (chave) junta({ 59: 'CFe-SAT Ref.:', 65: 'NFCe Ref.:' }[chave.slice(20, 22)] ?? 'NFe Ref.:', formatarChave(chave));
    if (texto(ref.refCTe)) junta('CTe Ref.:', formatarChave(ref.refCTe));
    const nf = ref.refNF;
    if (nf) junta('NF Ref.:', `série: ${inteiro(nf.serie)} número: ${inteiro(nf.nNF)} emit: ${cnpjCpf(nf.CNPJ)} modelo: ${inteiro(nf.mod)}`);
  }
  return r;
}

// ManterInformacoesDadosAdicionais, na mesma ordem.
function dadosAdicionais(inf: No): string {
  const ad = inf.infAdic ?? {};
  const campo = (o: No) => `${texto(o?.$?.xCampo)}: ${texto(o?.xTexto)}`;
  return quebraLinhas([
    texto(inf.dest?.ISUF) && `INSCRIÇÃO SUFRAMA: ${texto(inf.dest.ISUF)}`,
    referenciados(comoArray(inf.ide?.NFref)),
    texto(ad.infAdFisco),
    ...comoArray(ad.obsFisco).map(campo),
    ...comoArray(ad.procRef).map((p) =>
      `PROCESSO OU ATO CONCESSÓRIO Nº: ${texto(p.nProc)} - ORIGEM: ${ORIGEM_PROCESSO[texto(p.indProc)] ?? ''}`),
    ...comoArray(ad.obsCont).map(campo),
    texto(ad.infCpl),
  ].filter(Boolean).join('\n'));
}

/* --------------------- leiaute da reforma (ACBrNFeDANFeRTC.pas) --------------------- */

const CRT: Record<string, string> = {
  1: '1 - SIMPLES NACIONAL', 2: '2 - SIMPLES NACIONAL - EXCESSO DE SUBLIMITE DE RECEITA BRUTA',
  3: '3 - REGIME NORMAL', 4: '4 - SIMPLES NACIONAL - MEI',
};
// O ACBr deixa o campo vazio; aqui sai o tpRegimeIBSCBS do emitente.
const REGIME: Record<string, string> = {
  1: '1 - SIMPLES NACIONAL COM REGIME REGULAR DO IBS E DA CBS',
  2: '2 - REGIME NORMAL COM OPÇÃO PENDENTE PELO SIMPLES NACIONAL',
  3: '3 - REGIME NORMAL COM OPÇÃO PENDENTE PELO SN, EXCESSO DE SUBLIMITE',
  4: '4 - REGIME NORMAL COM OPÇÃO PENDENTE PELO SN E REGIME REGULAR',
};

const algumValor = (...v: No[]) => v.some((x) => numero(x) > 0);
const aliquota = (v: No) => `${decimal(v, 4)}%`;
// NT 2026.010 item 4.3: com gRed, a alíquota efetiva.
const efetiva = (g: No, p: No) => (algumValor(g?.gRed?.pRedAliq, g?.gRed?.pAliqEfet) ? g.gRed.pAliqEfet : p);

export type Tributo = [rotulo: string, valor: string];

function itemReforma(det: No) {
  const p = det.prod ?? {};
  const imp = det.imposto ?? {};
  const icms: No = Object.values(imp.ICMS ?? {})[0] ?? {};
  const ipi = imp.IPI?.IPITrib ?? {};
  const is = imp.IS ?? {};
  const g = imp.IBSCBS?.gIBSCBS ?? {};
  const v = (r: string, x: No): Tributo => [r, valor(x)];
  const a = (r: string, x: No): Tributo => [r, aliquota(x)];
  const cProd = texto(p.cProd).trim();
  const cClassTrib = texto(imp.IBSCBS?.cClassTrib);
  return {
    // ImprimeCodigoProduto, ligado por padrão no ACBr.
    descricao: (cProd ? `${cProd} - ` : '') + texto(p.xProd),
    infAd: quebraLinhas(det.infAdProd).trim(),
    classificacao: [texto(p.NCM) && `[NCM ${texto(p.NCM)}]`, cClassTrib && `[cClassTrib ${cClassTrib}]`].filter(Boolean).join(' '),
    cst: `CST.....${texto(icms.orig)}${texto(icms.CSOSN ?? icms.CST)}`,
    cfop: `CFOP..${texto(p.CFOP)}`,
    quantidade: [decimal(p.qCom, 4), `[${texto(p.uCom)}]`],
    valorUnitario: decimal(p.vUnCom, 10),
    total: valor(p.vProd),
    bases: [v('ICMS', icms.vBC), v('IBS / CBS', g.vBC), v('IS', is.vBCIS), v('IPI', ipi.vBC)],
    aliquotas: [
      [a('ICMS', icms.pICMS), a('CBS', efetiva(g.gCBS, g.gCBS?.pCBS))],
      [a('IBS UF', efetiva(g.gIBSUF, g.gIBSUF?.pIBSUF)), a('IPI', ipi.pIPI)],
      [a('IBS MUN', efetiva(g.gIBSMun, g.gIBSMun?.pIBSMun)), a('IS', is.pIS)],
    ] as [Tributo, Tributo][],
    valores: [
      [v('ICMS', icms.vICMS), v('CBS', g.gCBS?.vCBS)],
      [v('IBS UF', g.gIBSUF?.vIBSUF), v('IPI', ipi.vIPI)],
      [v('IBS MUN', g.gIBSMun?.vIBSMun), v('IS', is.vIS)],
    ] as [Tributo, Tributo][],
  };
}

function reforma(inf: No, supl: No, prot: No) {
  const emit = inf.emit ?? {};
  const e = emit.enderEmit ?? {};
  const tot = inf.total?.ICMSTot ?? {};
  const ibs = inf.total?.IBSCBSTot ?? {};
  const mono = ibs.gMono ?? {};
  const iss = inf.total?.ISSQNtot ?? {};
  const t = inf.transp ?? {};
  const fone = formatarFone(e.fone);
  const nProt = texto(prot.nProt);
  return {
    recebemos: `RECEBEMOS DE ${texto(emit.xNome)} OS PRODUTOS/SERVIÇOS CONSTANTES DA NOTA FISCAL ELETRÔNICA INDICADA AO LADO`,
    endereco: [
      `${texto(e.xLgr).trim()}${texto(e.nro) === '0' ? '' : `, ${texto(e.nro)}`}${texto(e.xCpl) ? ` ${texto(e.xCpl).trim()}` : ''} - ${texto(e.xBairro).trim()}`,
      `${texto(e.xMun)}/${texto(e.UF)} - CEP ${cep(e.CEP)}`,
      ...(fone ? [`FONE: ${fone}`] : []),
    ],
    crt: CRT[texto(emit.CRT)] ?? '',
    regime: REGIME[texto(emit.tpRegimeIBSCBS)] ?? '',
    protocolo: nProt ? `${nProt} - ${dataHora(prot.dhRecbto)}` : '',
    totalNota: [tot.vProd, tot.vFrete, tot.vSeg, tot.vDesc, tot.vOutro, tot.vNF].map((x) => valor(x)),
    totalICMSIPI: [tot.vBC, tot.vICMS, tot.vBCST, tot.vST, tot.vIPI].map((x) => valor(x)),
    fcpDifal: algumValor(tot.vFCP, tot.vFCPST, tot.vICMSUFDest, tot.vFCPUFDest)
      ? [tot.vFCP, tot.vFCPST, tot.vICMSUFDest, tot.vFCPUFDest].map((x) => valor(x)) : null,
    icmsMonofasico: algumValor(tot.qBCMono, tot.vICMSMono, tot.qBCMonoReten, tot.vICMSMonoReten)
      ? [tot.qBCMono, tot.vICMSMono, tot.qBCMonoReten, tot.vICMSMonoReten].map((x) => valor(x)) : null,
    totalIBSCBSIS: [ibs.gCBS?.vCBS, ibs.gIBS?.gIBSUF?.vIBSUF, ibs.gIBS?.gIBSMun?.vIBSMun, inf.total?.ISTot?.vIS].map((x) => valor(x)),
    ibscbsMonofasico: algumValor(mono.vIBSMono, mono.vCBSMono, mono.vIBSMonoReten, mono.vCBSMonoReten)
      ? [mono.vIBSMono, mono.vCBSMono, mono.vIBSMonoReten, mono.vCBSMonoReten].map((x) => valor(x)) : null,
    issqn: algumValor(iss.vServ, iss.vBC, iss.vISS)
      ? { im: texto(emit.IM), servicos: valor(iss.vServ), base: valor(iss.vBC), valor: valor(iss.vISS) } : null,
    exibeTransporte: Boolean(texto(t.transporta?.CNPJ ?? t.transporta?.CPF).trim() || texto(t.transporta?.xNome).trim()
      || texto(t.veicTransp?.placa).trim() || comoArray(t.vol).length),
    qrCode: texto(supl.qrCode).trim(),
    itens: comoArray(inf.det).map(itemReforma),
  };
}

export type DadosDANFE = ReturnType<typeof montarDados>;

/** Modelo já formatado que o layout desenha. Exportado para teste. */
export function montarDados(xml: string, opcoes: OpcoesDANFE = {}) {
  const { inf, supl, prot } = lerXml(xml);
  const ide = inf.ide ?? {};
  const emit = inf.emit ?? {};
  const dest = inf.dest ?? {};
  const tot = inf.total?.ICMSTot ?? {};
  const transp = inf.transp ?? {};
  const fat = inf.cobr?.fat ?? {};
  const chave = soNumeros(inf.$?.Id);
  const ender = emit.enderEmit ?? {};
  const fone = formatarFone(ender.fone);
  const pagamentos = comoArray(inf.pag?.detPag);

  return {
    canhoto: {
      recebemos: `RECEBEMOS DE ${texto(emit.xNome)} OS PRODUTOS / SERVIÇOS CONSTANTES DA NOTA FISCAL INDICADO AO LADO`,
      resumo: `EMISSÃO: ${dataHora(ide.dhEmi, false)}  -  DEST. / REM.: ${texto(dest.xNome)}  -  VALOR TOTAL: R$ ${valor(tot.vNF)}`,
    },
    numero: `Nº ${formatarNumero(ide.nNF)}`,
    serie: `SÉRIE ${String(inteiro(ide.serie)).padStart(3, '0')}`,
    emitente: {
      nome: texto(emit.xNome),
      linhas: [
        `${logradouro(ender, ' ')} - ${texto(ender.xBairro)} - CEP:${cep(ender.CEP)} - ${texto(ender.xMun)} - ${texto(ender.UF)}`,
        ...(fone ? [`TEL: ${fone}`] : []),
      ],
      logo: normalizarLogo(opcoes.logo),
      ie: texto(emit.IE),
      iest: texto(emit.IEST),
      documento: doc(emit),
    },
    ide: {
      natOp: texto(ide.natOp),
      tipo: texto(ide.tpNF),
      chave: formatarChave(chave),
      chaveNumerica: chave,
      emissao: dataHora(ide.dhEmi, false),
      saida: dataHora(ide.dhSaiEnt, false),
      horaSaida: dataHora(ide.dhSaiEnt).slice(11),
    },
    protocolo: protocolo(inf, prot, Boolean(opcoes.cancelada), opcoes.epec),
    destinatario: {
      nome: texto(dest.xNome),
      documento: texto(dest.idEstrangeiro) || doc(dest),
      endereco: logradouro(dest.enderDest, ' '),
      bairro: texto(dest.enderDest?.xBairro),
      cep: cep(dest.enderDest?.CEP),
      municipio: texto(dest.enderDest?.xMun),
      uf: texto(dest.enderDest?.UF),
      fone: formatarFone(dest.enderDest?.fone),
      ie: texto(dest.IE),
    },
    retirada: local(inf.retirada),
    entrega: local(inf.entrega),
    fatura: texto(fat.nFat)
      ? { numero: texto(fat.nFat), original: valor(fat.vOrig), desconto: valor(fat.vDesc), liquido: valor(fat.vLiq) }
      : null,
    // O retrato padrão tem 60 campos de duplicata e 16 de pagamento; o da reforma, quantas houver.
    duplicatas: comoArray(inf.cobr?.dup)
      .map((d) => ({ numero: texto(d.nDup), vencimento: dataHora(d.dVenc, false), valor: valor(d.vDup) })),
    // "Sem pagamento" sozinho não ganha quadro.
    pagamentos: pagamentos.every((p) => texto(p.tPag) === '90') ? [] : pagamentos.slice(0, 16).map((p) => ({
      descricao: (texto(p.tPag) === '99' && texto(p.xPag)) || PAGAMENTO[texto(p.tPag)] || '',
      valor: valor(p.vPag),
    })),
    imposto: {
      baseIcms: valor(tot.vBC), valorIcms: valor(tot.vICMS), baseSt: valor(tot.vBCST), valorSt: valor(tot.vST),
      totalProdutos: valor(tot.vProd), frete: valor(tot.vFrete), seguro: valor(tot.vSeg), desconto: valor(tot.vDesc),
      outras: valor(tot.vOutro), ipi: valor(tot.vIPI), totalNota: valor(tot.vNF),
      tributos: numero(tot.vTotTrib) > 0 ? valor(tot.vTotTrib) : null,
    },
    transporte: {
      frete: FRETE[texto(transp.modFrete)] ?? '',
      nome: texto(transp.transporta?.xNome),
      documento: doc(transp.transporta),
      ie: texto(transp.transporta?.IE),
      endereco: texto(transp.transporta?.xEnder),
      municipio: texto(transp.transporta?.xMun),
      uf: texto(transp.transporta?.UF),
      antt: texto(transp.veicTransp?.RNTC),
      placa: texto(transp.veicTransp?.placa),
      ufPlaca: texto(transp.veicTransp?.UF),
      volumes: comoArray(transp.vol).map((v) => ({
        quantidade: inteiro(v.qVol) > 0 ? String(inteiro(v.qVol)) : '',
        especie: texto(v.esp),
        marca: texto(v.marca),
        numeracao: texto(v.nVol),
        pesoBruto: numero(v.pesoB) > 0 ? valor(v.pesoB, 3) : '',
        pesoLiquido: numero(v.pesoL) > 0 ? valor(v.pesoL, 3) : '',
      })),
    },
    // CRT 1 (Simples) e 4 (MEI): a coluna é "CSOSN / CST".
    csosn: ['1', '4'].includes(texto(emit.CRT)),
    itens: comoArray(inf.det).map(item),
    dadosAdicionais: dadosAdicionais(inf),
    fisco: texto(prot.xMsg),
    sistema: opcoes.sistema ?? '',
    reforma: reforma(inf, supl, prot),
  };
}

/** PDF do DANFE (A4 retrato) a partir do `nfeProc` ou da `NFe`, com ou sem protocolo. */
export function gerarDANFE(xml: string, opcoes: OpcoesDANFE = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharDANFE', [xml, opcoes]);
}

/** O mesmo que `gerarDANFE`, na thread atual. É o que a worker thread roda. */
export function desenharDANFE(xml: string, opcoes: OpcoesDANFE = {}): Promise<Buffer> {
  const dados = montarDados(xml, opcoes);
  return gerarPdf(opcoes.leiaute === 'padrao' ? documentoDANFE(dados) : documentoDANFEReforma(dados));
}
