/**
 * DAMDFE do MDF-e (A4 retrato, os 4 modais) a partir do XML (`mdfeProc` ou `MDFe` sem protocolo).
 *
 * Porte do TfrlDAMDFeRLRetrato do ACBr (Fortes). Aqui o XML vira um modelo já formatado; o desenho fica
 * em damdfeLayout.ts.
 */
import { documentoDAMDFE } from './damdfeLayout.ts';
import { ErroDFe } from '../comum/erros.ts';
import { MM, gerarPdf } from '../comum/pdf.ts';
import { naThread } from '../comum/threads.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, formatarNumero, inteiro, lerRaiz, normalizarLogo,
  quebraLinhas, soNumeros, texto, valor, type No,
} from '../comum/pdfDados.ts';

export interface OpcoesDAMDFE {
  /** PNG ou JPEG, em Buffer ou base64 (com ou sem `data:`). Logo inválido é ignorado. */
  logo?: Buffer | string;
  /** Tarja "MDF-e CANCELADO" (só com protocolo, como `Cancelada` do ACBr). */
  cancelado?: boolean;
  /** Tarja "MDF-e ENCERRADO" com o protocolo 100 (`Encerrado` do ACBr). */
  encerrado?: boolean;
  /** Nome do sistema, à direita da data da impressão. */
  sistema?: string;
}

/** Um documento da relação e o índice do município de descarregamento a que pertence. */
export interface Documento { texto: string; municipio: number }

/* ------------------------------ paginação ------------------------------ */

/** Linha do memo de documentos (Arial 11 px no .dfm). */
export const LINHA = 13;
/** Cada município gasta 14 px de topo (o rótulo, mesmo oculto) e 13 da linha em branco do fim. */
export const CUSTO_MUNICIPIO = 27;
export const ALTURA_CABECALHO = 187;
export const ALTURA_TOTAIS = 128;
/** Altura da banda de cada modal (rlb_2_Rodo, rlb_3_Aereo, rlb_4_Aquav, rlb_5_Ferrov). */
export const ALTURA_MODAL = { '1': 208, '2': 54, '3': 121, '4': 60 } as const;
export const ALTURA_RODO = ALTURA_MODAL['1'];
export const ALTURA_TITULOS = 46;
export const ALTURA_OBSERVACAO = 152;
// Margens do ACBr (8 mm em cima e embaixo, `MargemSuperior`/`MargemInferior`), não os 7 mm do .dfm, que o
// AjustarMargem troca. A4 tem 841,89 pt.
export const MARGEM_PAGINA = 8 * MM;
export const ALTURA_UTIL = Math.floor((841.89 - 2 * MARGEM_PAGINA) / 0.75);
/** Altura livre para documentos na 1ª página e nas continuações (cabeçalho e títulos repetem). */
export const LIVRE_PRIMEIRA = ALTURA_UTIL - (ALTURA_CABECALHO + ALTURA_TOTAIS + ALTURA_RODO + ALTURA_TITULOS + ALTURA_OBSERVACAO);
export const LIVRE_DEMAIS = ALTURA_UTIL - (ALTURA_CABECALHO + ALTURA_TITULOS);

/**
 * Altura livre para documentos por modal. Só a banda do rodoviário some nas continuações; as de aéreo,
 * aquaviário e ferroviário repetem em toda página e tiram espaço dos documentos (o ACBr não as esconde).
 */
export function livresDoModal(modal: string): { primeira: number; demais: number } {
  const banda = ALTURA_MODAL[modal as keyof typeof ALTURA_MODAL] ?? 0;
  return {
    primeira: ALTURA_UTIL - (ALTURA_CABECALHO + ALTURA_TOTAIS + banda + ALTURA_TITULOS + ALTURA_OBSERVACAO),
    demais: ALTURA_UTIL - (ALTURA_CABECALHO + (modal === '1' ? 0 : banda) + ALTURA_TITULOS),
  };
}

/**
 * Reparte os documentos de cada município em páginas, dois por linha. Cobra 27 px a cada município em cada
 * página e corta o município por linha quando não cabe (o .dfm não diz como o Fortes parte um município).
 */
export function paginarDocumentos(municipios: string[][], livrePrimeira: number, livreDemais: number): Documento[][] {
  const paginas: Documento[][] = [[]];
  let livre = livrePrimeira;
  municipios.forEach((docs, municipio) => {
    let resto = docs;
    while (resto.length) {
      const pagina = paginas[paginas.length - 1]!;
      const custo = CUSTO_MUNICIPIO + Math.ceil(resto.length / 2) * LINHA;
      if (custo <= livre) {
        pagina.push(...resto.map((t) => ({ texto: t, municipio })));
        livre -= custo;
        break;
      }
      // Pelo menos uma linha por página vazia, para não girar sem fim.
      const cabem = Math.max(Math.floor((livre - CUSTO_MUNICIPIO) / LINHA), pagina.length ? 0 : 1);
      pagina.push(...resto.slice(0, cabem * 2).map((t) => ({ texto: t, municipio })));
      resto = resto.slice(cabem * 2);
      paginas.push([]);
      livre = livreDemais;
    }
  });
  return paginas;
}

/* ------------------------- XML -> modelo do PDF ------------------------- */

function lerXml(xml: string) {
  const raiz = lerRaiz(xml, 'XML do MDF-e inválido');
  const proc = raiz.mdfeProc ?? null;
  const mdfe = proc?.MDFe ?? raiz.MDFe;
  const inf = mdfe?.infMDFe;
  if (!inf || texto(inf.ide?.mod) !== '58') throw new ErroDFe('validacao', 'O XML não é de um MDF-e modelo 58');
  const modal = texto(inf.ide?.modal);
  if (!modal) throw new ErroDFe('validacao', 'Modal não informado');
  if (!Object.hasOwn(ALTURA_MODAL, modal)) throw new ErroDFe('validacao', `O modal ${modal} não existe no MDF-e (1 a 4)`);
  return { inf, supl: mdfe.infMDFeSupl ?? {}, prot: proc?.protMDFe?.infProt ?? {} };
}

/** FormatarPlaca do ACBr: 3 caracteres, hífen e o resto, em maiúsculas. */
const placa = (p: string) => `${p.slice(0, 3)}-${p.slice(3)}`.toUpperCase();
const RESPONSAVEL_SEGURO: Record<string, string> = { '1': 'EMITENTE', '2': 'TOMADOR SERVICO' };
const CONTINGENCIA = 'EMISSÃO EM CONTINGÊNCIA. Obrigatória a autorização em 168 horas após esta Emissão';
const pad2 = (n: number) => String(n).padStart(2, '0');

function emitente(emit: No): string[] {
  const e = emit.enderEmit ?? {};
  const nro = texto(e.nro);
  const documento = soNumeros(emit.CNPJ ?? emit.CPF);
  return [
    texto(e.xLgr) + (texto(e.xBairro) ? `, ${texto(e.xBairro)}` : '') + (nro === '0' ? '' : `, ${nro}`),
    ...(texto(e.xCpl) ? [texto(e.xCpl)] : []),
    `${texto(e.xMun)} - ${texto(e.UF)}   CEP: ${cep(e.CEP)}`,
    `${documento.length > 11 ? 'CNPJ' : 'CPF'}: ${cnpjCpf(documento)}   IE: ${texto(emit.IE)}`,
    `TEL.: ${formatarFone(e.fone)}`,
  ];
}

/** Os outros modais não imprimem a banda do rodoviário. */
const SEM_RODO: ReturnType<typeof rodoviario> = {
  placas: [], rntrc: [], cpf: [], condutores: [], vale: [], respSeguro: '', seguradoras: [], apolices: [],
};

const TITULO_MODAL: Record<string, string> = {
  '1': 'MODAL RODOVIÁRIO DE CARGA', '2': 'MODAL AÉREO DE CARGA', '3': 'MODAL AQUAVIÁRIO DE CARGA', '4': 'MODAL FERROVIÁRIO DE CARGA',
};

/** Aquaviário: embarcação e terminais (a banda do aéreo e a do ferroviário não têm campo). */
function aquaviario(inf: No) {
  const aquav = inf.infModal?.aquav ?? {};
  return {
    embarcacao: { codigo: texto(aquav.cEmbar), nome: texto(aquav.xEmbar) },
    carregamento: comoArray(aquav.infTermCarreg).map((t) => ({ codigo: texto(t.cTermCarreg), nome: texto(t.xTermCarreg) })),
    descarregamento: comoArray(aquav.infTermDescarreg).map((t) => ({ codigo: texto(t.cTermDescarreg), nome: texto(t.xTermDescarreg) })),
  };
}

function rodoviario(inf: No) {
  const rodo = inf.infModal?.rodo ?? {};
  const antt = rodo.infANTT ?? {};
  const veiculos = [rodo.veicTracao ?? {}, ...comoArray(rodo.veicReboque)];
  const condutores = comoArray(rodo.veicTracao?.condutor);
  const segs = comoArray(inf.seg);
  return {
    placas: veiculos.map((v) => `${placa(texto(v.placa))} - ${texto(v.UF)}`),
    rntrc: veiculos.map((v) => texto(v.prop?.RNTRC) || texto(antt.RNTRC)),
    cpf: condutores.map((c) => cnpjCpf(c.CPF)),
    condutores: condutores.map((c) => texto(c.xNome)),
    vale: comoArray(antt.valePed?.disp).map((d) => ({ responsavel: cnpjCpf(d.CNPJPg), fornecedor: cnpjCpf(d.CNPJForn), comprovante: texto(d.nCompra) })),
    respSeguro: segs.length ? RESPONSAVEL_SEGURO[texto(segs[0].infResp?.respSeg)] ?? '' : '',
    seguradoras: segs.map((s) => texto(s.infSeg?.xSeg)),
    apolices: segs.map((s) => texto(s.nApol)),
  };
}

/** `infCTe`, `infNFe` e `infMDFeTransp` de cada município, "tipo" + chave formatada. */
function municipios(inf: No): string[][] {
  const doc = (tipo: string, chave: No) => `${tipo.padEnd(14)}${formatarChave(chave)}`;
  return comoArray(inf.infDoc?.infMunDescarga).map((m) => [
    ...comoArray(m.infCTe).map((d) => doc('CT-e', d.chCTe)),
    ...comoArray(m.infNFe).map((d) => doc('NF-e', d.chNFe)),
    ...comoArray(m.infMDFeTransp).map((d) => doc('MDF-e', d.chMDFe)),
  ]);
}

/** As duas tarjas do quadro da observação (rlb_6_ObservacaoBeforePrint). */
function mensagens(prot: No, tpAmb: string, opcoes: OpcoesDAMDFE) {
  const cStat = inteiro(prot.cStat);
  let msg1: string | null = null;
  let msg2: string | null = null;
  if (cStat > 0) {
    if (tpAmb === '2') msg1 = 'AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL';
    if (cStat === 101 || opcoes.cancelado) msg2 = 'MDF-e CANCELADO';
    if (cStat === 100 && opcoes.encerrado) msg2 = 'MDF-e ENCERRADO';
    if (cStat === 110) msg2 = 'MDF-e DENEGADO';
    if (![100, 101, 110].includes(cStat)) msg2 = texto(prot.xMotivo);
  } else msg1 = 'MDF-E NÃO ENVIADO PARA SEFAZ';
  return { msg1, msg2 };
}

export type DadosDAMDFE = ReturnType<typeof montarDados>;

/** Modelo já formatado que o layout desenha. Exportado para teste. `agora` é a hora da impressão. */
export function montarDados(xml: string, opcoes: OpcoesDAMDFE = {}, agora = new Date()) {
  const { inf, supl, prot } = lerXml(xml);
  const tipo = texto(inf.ide?.modal) as keyof typeof ALTURA_MODAL;
  const livres = livresDoModal(tipo);
  const ide = inf.ide ?? {};
  const tot = inf.tot ?? {};
  const chave = soNumeros(inf.$?.Id);
  const qMDFe = inteiro(tot.qMDFe);
  const nProt = texto(prot.nProt);
  const recebido = `${nProt}   ${dataHora(prot.dhRecbto)}`.trimEnd();
  const offline = texto(ide.tpEmis) !== '1' && !nProt;

  return {
    emitente: { nome: texto(inf.emit?.xNome), linhas: emitente(inf.emit ?? {}), logo: normalizarLogo(opcoes.logo) },
    ide: {
      modal: TITULO_MODAL[tipo]!,
      modelo: texto(ide.mod),
      serie: String(inteiro(ide.serie)).padStart(3, '0'),
      numero: formatarNumero(ide.nMDF),
      emissao: dataHora(ide.dhEmi),
      ufCarrega: texto(ide.UFIni),
      ufDescarrega: texto(ide.UFFim),
      chave: formatarChave(chave),
      chaveNumerica: chave,
    },
    protocolo: {
      texto: offline ? `${CONTINGENCIA} (${dataHora(ide.dhEmi).slice(0, 16)})` : recebido,
      contingencia: offline,
    },
    qrCode: texto(supl.qrCodMDFe).trim() || null,
    totais: {
      qCTe: String(inteiro(tot.qCTe)),
      rotuloNFe: qMDFe > 0 ? 'QTDE MDF-e' : 'QTDE NF-e',
      qNFe: String(qMDFe > 0 ? qMDFe : inteiro(tot.qNFe)),
      rotuloPeso: texto(tot.cUnid) === '02' ? 'PESO TOTAL (Ton)' : 'PESO TOTAL (Kg)',
      peso: valor(tot.qCarga, 4),
    },
    modal: { tipo, altura: ALTURA_MODAL[tipo], ...(tipo === '3' ? aquaviario(inf) : {}) } as {
      tipo: string; altura: number; embarcacao?: { codigo: string; nome: string };
      carregamento?: { codigo: string; nome: string }[]; descarregamento?: { codigo: string; nome: string }[];
    },
    rodo: tipo === '1' ? rodoviario(inf) : SEM_RODO,
    documentos: paginarDocumentos(municipios(inf), livres.primeira, livres.demais),
    observacao: quebraLinhas(inf.infAdic?.infCpl).split('\n'),
    mensagens: mensagens(prot, texto(ide.tpAmb), opcoes),
    impressao: `DATA / HORA DA IMPRESSÃO: ${pad2(agora.getDate())}/${pad2(agora.getMonth() + 1)}/${agora.getFullYear()} ` +
      `${pad2(agora.getHours())}:${pad2(agora.getMinutes())}:${pad2(agora.getSeconds())}`,
    sistema: opcoes.sistema ?? '',
  };
}

/** PDF do DAMDFE a partir do `mdfeProc` ou do `MDFe`. Roda numa worker thread. */
export function gerarDAMDFE(xml: string, opcoes: OpcoesDAMDFE = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharDAMDFE', [xml, opcoes]);
}

/** O mesmo que `gerarDAMDFE`, na thread atual. É o que a worker thread roda. */
export async function desenharDAMDFE(xml: string, opcoes: OpcoesDAMDFE = {}): Promise<Buffer> {
  return gerarPdf(documentoDAMDFE(montarDados(xml, opcoes)));
}
