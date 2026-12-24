/**
 * PDF de evento do CT-e (modelos 57 e 67), porte do TfrmCTeDAEventoRLRetrato do ACBr (Fortes Report).
 * Dados e desenho no mesmo arquivo, como o da NF-e; coordenadas em px do .dfm.
 */
import { MARGEM_DIREITA, MARGEM_ESQUERDA, MARGEM_SUPERIOR } from './dacteBase.ts';
import { ErroDFe } from '../comum/erros.ts';
import {
  TIMES, banda, caixa, codigoBarras, fonte, gerarPdf, horizontal, rotulo, texto, vertical, type Elemento, type No,
} from '../comum/pdf.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, formatarNumero, inteiro, lerRaiz, numero, soNumeros,
  texto as txt, type No as NoXml,
} from '../comum/pdfDados.ts';
import { naThread } from '../comum/threads.ts';

export interface OpcoesPDFEvento {
  /** Texto do rodapé, à direita. Sem ele, nada é impresso. */
  sistema?: string;
  /** `cteProc`, `cteOSProc` ou o CT-e: com ele saem os quadros do documento, do emitente e do tomador. */
  cte?: string;
}

/* ------------------------- XML -> modelo do PDF ------------------------- */

const COND_USO_CCE = [
  'A Carta de Correção e disciplinada pelo Art. 58-B do CONVENIO/SINIEF 06/89: Fica permitida a utilizacao de carta de correcao, para regularização',
  'de erro ocorrido na emissão de documentos fiscais relativos a prestação de serviço de transporte, desde que o erro nao esteja relacionado com:',
  'I - as variaveis que determinam o valor do imposto tais como: base de calculo, alíquota, diferença de preço, quantidade, valor da prestação;',
  'II - a correção de dados cadastrais que implique mudanca do emitente, tomador, remetente ou do destinatário;',
  'III - a data de emissão ou de saída.',
];
const MOTIVOS: Record<string, string> = { 1: 'Não Encontrado', 2: 'Recusa', 3: 'Inexistente', 4: 'Outro' };
// FormatFloat('#0.00') e ('#0.000000'): vírgula, sem milhar.
const decimal = (v: NoXml, casas: number) => numero(v).toFixed(casas).replace('.', ',');

/** rlb_01_Titulo (título da página) e rlb_05_Evento (título do quadro) por tpEvento. Fora desta lista o ACBr não tem leiaute. */
const TITULOS: Record<string, [string, string?]> = {
  110110: ['CARTA DE CORREÇÃO ELETRÔNICA'],
  110111: ['CANCELAMENTO'],
  110113: ['EVENTO PRÉVIO DE EMISSÃO EM CONTINGÊNCIA - EPEC', 'EVENTO PRÉVIO DE EMISSÃO EM CONTINGÊNCIA'],
  110160: ['REGISTROS DO MULTIMODAL'],
  610110: ['PRESTAÇÃO DE SERVIÇO EM DESACORDO'],
  610111: ['CANCELAMENTO PRESTAÇÃO DE SERVIÇO EM DESACORDO'],
  110170: ['INFORMAÇÕES DA GTV'],
  110180: ['COMPROVANTE DE ENTREGA'],
  110181: ['CANCELAMENTO DO COMPROVANTE DE ENTREGA'],
  110190: ['INSUCESSO NA ENTREGA'],
  110191: ['CANCELAMENTO DO INSUCESSO NA ENTREGA'],
};

/** rlb_06_Condicoes: título do quadro e as linhas de cada evento. */
function condicoes(tp: string, det: NoXml, chave: string): { titulo: string; linhas: string[] } {
  const descricao = (...linhas: string[]) => ({ titulo: 'DESCRIÇÃO', linhas });
  switch (tp) {
    case '110110': return { titulo: 'CONDIÇÕES DE USO', linhas: COND_USO_CCE };
    case '110111':
      return descricao(
        `Protocolo do CTe Cancelado: ${txt(det.nProt)}`,
        `Motivo do Cancelamento    : ${txt(det.xJust)}`,
        `Chave do CTe Cancelado    : ${chave}`,
      );
    case '110113':
      return descricao(
        `Motivo do EPEC     : ${txt(det.xJust)}`,
        `Valor do ICMS      : ${decimal(det.vICMS, 2)}`,
        `Valor da Prestação : ${decimal(det.vTPrest, 2)}`,
        `Valor da Carga     : ${decimal(det.vCarga, 2)}`,
        `UF de inicio/fim da prestação: ${txt(det.UFIni)} / ${txt(det.UFFim)}`,
      );
    case '110160': return descricao(`Registro : ${txt(det.xRegistro)}`, `Documento: ${txt(det.nDoc)}`);
    case '610110': return { titulo: 'JUSTIFICATIVA', linhas: [txt(det.xObs)] };
    case '610111': return descricao(`Protocolo do Evento de Prestação Cancelado: ${txt(det.nProtEvPrestDes)}`);
    case '110170': {
      const g = comoArray(det.infGTV)[0];
      return { titulo: 'INFORMAÇÕES DO GTV', linhas: g ? [`Documento    : ${txt(g.nDoc)}`, `Identificador: ${txt(g.id)}`] : [] };
    }
    case '110180':
      return descricao(
        `Documento: ${txt(det.nDoc)}`, `Nome     : ${txt(det.xNome)}`,
        `Latitude : ${decimal(det.latitude, 6)}`, `Longitude: ${decimal(det.longitude, 6)}`,
      );
    case '110181': return descricao(`Protocolo do Evento de Cancelamento: ${txt(det.nProtCE)}`);
    case '110190': {
      const tpMotivo = txt(det.tpMotivo);
      return descricao(
        `Protocolo: ${txt(det.nProt)}`, `Data/Hora: ${dataHora(det.dhTentativaEntrega)}`, `Tentativa: ${inteiro(det.nTentativa)}`,
        `Latitude : ${decimal(det.latitude, 6)}`, `Longitude: ${decimal(det.longitude, 6)}`,
        `Motivo   : ${tpMotivo === '4' ? txt(det.xJustMotivo) : MOTIVOS[tpMotivo] ?? ''}`,
      );
    }
    // O ACBr imprime o nProt (do CT-e) com o rótulo de protocolo do evento; aqui sai o nProtIE.
    default: return descricao(`Protocolo do Evento de Cancelamento: ${txt(det.nProtIE)}`);
  }
}

const ENDERECOS: Record<string, string> = { rem: 'enderReme', exped: 'enderExped', receb: 'enderReceb', dest: 'enderDest' };

function pessoa(p: NoXml, e: NoXml) {
  return {
    nome: txt(p?.xNome),
    documento: cnpjCpf(p?.CNPJ ?? p?.CPF),
    endereco: `${txt(e?.xLgr)}, ${txt(e?.nro)}`,
    bairro: txt(e?.xBairro),
    cep: cep(e?.CEP),
    municipio: `${txt(e?.xMun)} - ${txt(e?.UF)}`,
    fone: formatarFone(p?.fone ?? e?.fone),
    ie: txt(p?.IE),
  };
}

/** Tomador: o `toma` do OS (e do Simplificado); no 57, o `toma4` ou a parte que o `toma3` aponta. */
function tomador(inf: NoXml) {
  if (inf.toma) return pessoa(inf.toma, inf.toma.enderToma);
  const toma4 = inf.ide?.toma4;
  if (txt(toma4?.xNome)) return pessoa(toma4, toma4.enderToma);
  const grupo = (['rem', 'exped', 'receb', 'dest'] as const)[inteiro(inf.ide?.toma3?.toma)] ?? 'rem';
  return pessoa(inf[grupo], inf[grupo]?.[ENDERECOS[grupo]!]);
}

function lerCTe(xml: string) {
  const raiz = lerRaiz(xml, 'XML do CT-e inválido');
  const proc = raiz.cteProc ?? raiz.cteOSProc ?? raiz.cteSimpProc;
  const inf = (proc?.CTe ?? proc?.CTeOS ?? proc?.CTeSimp ?? raiz.CTe ?? raiz.CTeOS ?? raiz.CTeSimp)?.infCte;
  if (!inf) throw new ErroDFe('validacao', 'O XML em `cte` não é de um CT-e');
  return inf;
}

export type DadosEvento = ReturnType<typeof montarDadosEvento>;

/** Modelo já formatado que o layout desenha. Aceita `procEventoCTe` ou `eventoCTe` sem retorno. Exportado para teste. */
export function montarDadosEvento(xmlEvento: string, opcoes: OpcoesPDFEvento = {}) {
  const raiz = lerRaiz(xmlEvento, 'XML do evento inválido');
  const proc = raiz.procEventoCTe;
  const inf = (proc?.eventoCTe ?? raiz.eventoCTe)?.infEvento;
  if (!inf || typeof inf !== 'object') throw new ErroDFe('validacao', 'O XML não é de um evento do CT-e');
  const tp = txt(inf.tpEvento);
  const titulos = TITULOS[tp];
  if (!titulos) throw new ErroDFe('validacao', `O ACBr não tem leiaute de PDF para o evento ${tp}`);
  const ret = proc?.retEventoCTe?.infEvento ?? {};
  // detEvento traz um grupo só (evCCeCTe, evCancCTe…).
  const grupoDet = inf.detEvento ?? {};
  const det: NoXml = Object.entries(grupoDet).find(([k]) => k !== '$' && k !== '_')?.[1] ?? {};
  const chave = soNumeros(inf.chCTe);
  const cStat = inteiro(ret.cStat);
  const cte = opcoes.cte ? lerCTe(opcoes.cte) : null;
  const chaveCTe = cte ? soNumeros(cte.$?.Id) : '';
  if (cte && chave && chaveCTe !== chave) throw new ErroDFe('validacao', 'O CT-e em `cte` não é o do evento (chaves diferentes)');
  const correcoes = tp === '110110' ? comoArray(det.infCorrecao) : null;

  return {
    titulo: titulos[0],
    homologacao: txt(inf.tpAmb) === '2',
    documento: cte
      ? {
        modelo: String(inteiro(cte.ide?.mod)),
        serie: String(inteiro(cte.ide?.serie)),
        numero: formatarNumero(cte.ide?.nCT),
        emissao: dataHora(cte.ide?.dhEmi),
        chave: formatarChave(chaveCTe),
        chaveNumerica: chaveCTe,
      }
      : null,
    emitente: cte ? pessoa(cte.emit, cte.emit?.enderEmit) : null,
    tomador: cte ? tomador(cte) : null,
    evento: {
      titulo: titulos[1] ?? titulos[0],
      orgao: String(inteiro(inf.cOrgao)),
      ambiente: { 1: 'PRODUÇÃO', 2: 'HOMOLOGAÇÃO - SEM VALOR FISCAL' }[txt(inf.tpAmb)] ?? '',
      emissao: dataHora(inf.dhEvento),
      tipo: tp,
      // O ACBr usa a própria tabela (DescEvento); a do XML diz o mesmo.
      descricao: txt(det.descEvento),
      sequencia: String(inteiro(inf.nSeqEvento)),
      status: cStat ? `${cStat} - ${txt(ret.xMotivo)}` : '',
      protocolo: `${txt(ret.nProt)} ${dataHora(ret.dhRegEvento)}`.trim(),
    },
    condicoes: condicoes(tp, det, chave),
    correcoes: correcoes && {
      item: correcoes.map((c) => String(inteiro(c.nroItemAlterado))),
      grupo: correcoes.map((c) => txt(c.grupoAlterado)),
      campo: correcoes.map((c) => txt(c.campoAlterado)),
      valor: correcoes.map((c) => txt(c.valorAlterado)),
    },
    sistema: opcoes.sistema ?? '',
  };
}

/* ------------------------------- desenho ------------------------------- */

const valor = (x: number, y: number, largura: number, t: string, negrito = false) => texto(x, y, largura, t, { altura: 11, negrito });
const secao = (x: number, y: number, t: string) => texto(x, y, null, t, { altura: 11, negrito: true });
// Quadro com moldura e o título em faixa de 15 px (as bandas do .dfm).
const quadro = (altura: number, moldura: number, vetores: No[], elementos: (Elemento | null)[]) =>
  banda(altura, { bordas: null, vetores: [caixa(0, 0, 741, moldura), ...vetores], elementos });

function bandaTitulo(d: DadosEvento): No {
  return quadro(73, 67, [], [
    texto(0, 2, 741, d.titulo, { altura: 16, negrito: true, alinhamento: 'center' }),
    texto(0, 24, 741, 'Não possui valor fiscal, simples representação do evento indicado abaixo.', { altura: 13, alinhamento: 'center' }),
    texto(0, 45, 741, 'CONSULTE A AUTENTICIDADE DO EVENTO NO SITE DA SEFAZ AUTORIZADORA.', { altura: 13, alinhamento: 'center' }),
  ]);
}

function bandaDocumento(doc: NonNullable<DadosEvento['documento']>): No {
  return banda(90, {
    bordas: null,
    vetores: [
      caixa(0, 1, 741, 81), horizontal(15, 1, 741), horizontal(44, 1, 346),
      vertical(50, 15, 45), vertical(100, 15, 45), vertical(236, 15, 45), vertical(345, 15, 81),
      ...codigoBarras(348, 22, 388, 48, doc.chaveNumerica),
    ],
    elementos: [
      secao(6, 2, 'CONHECIMENTO DE TRANSPORTE ELETRÔNICO - CT-e'),
      rotulo(5, 19, 'MODELO', { largura: 32, alinhamento: 'center' }), valor(6, 27, 30, doc.modelo, true),
      rotulo(59, 19, 'SÉRIE', { largura: 22, alinhamento: 'center' }), valor(56, 27, 28, doc.serie, true),
      rotulo(112, 19, 'NÚMERO', { largura: 70, alinhamento: 'center' }),
      texto(104, 27, 128, doc.numero, { altura: 13, negrito: true, alinhamento: 'center' }),
      rotulo(246, 19, 'DATA E HORA DE EMISSÃO'), valor(246, 27, 98, doc.emissao, true),
      texto(6, 46, 100, 'Chave de acesso', { altura: 8, negrito: true }),
      texto(6, 60, 335, doc.chave, { altura: 11, negrito: true, alinhamento: 'center' }),
    ],
  });
}

/** rlb_03_Emitente e rlb_04_Tomador têm o mesmo quadro. */
function bandaPessoa(titulo: string, cnpj: string, p: NonNullable<DadosEvento['emitente']>): No {
  return quadro(120, 113, [
    horizontal(15), horizontal(48, 1), horizontal(80, 1),
    vertical(604, 15, 48), vertical(448, 48, 113), vertical(665, 48, 80), vertical(620, 80, 113),
  ], [
    secao(6, 2, titulo),
    rotulo(4, 19, 'NOME / RAZÃO SOCIAL'), valor(4, 30, 596, p.nome),
    rotulo(608, 19, cnpj), valor(608, 30, 130, p.documento),
    rotulo(4, 52, 'ENDEREÇO'), valor(4, 62, 440, p.endereco),
    rotulo(452, 52, 'BAIRRO'), valor(452, 62, 210, p.bairro),
    rotulo(669, 52, 'CEP'), valor(669, 62, 70, p.cep),
    rotulo(4, 84, 'MUNICÍPIO'), valor(4, 94, 440, p.municipio),
    rotulo(452, 84, 'FONE / FAX'), valor(452, 94, 165, p.fone),
    rotulo(624, 84, 'INSCRIÇÃO ESTADUAL'), valor(624, 94, 115, p.ie),
  ]);
}

function bandaEvento(d: DadosEvento): No {
  const e = d.evento;
  return quadro(120, 113, [
    horizontal(15), horizontal(48), horizontal(80),
    vertical(43, 15, 48), vertical(590, 15, 80), vertical(68, 48, 80), vertical(410, 80, 113),
  ], [
    secao(6, 2, e.titulo),
    rotulo(4, 18, 'ORGÃO'), valor(4, 28, 38, e.orgao),
    rotulo(50, 18, 'AMBIENTE'), valor(50, 28, 536, e.ambiente, true),
    rotulo(598, 18, 'DATA E HORA DE EMISSÃO DO EVENTO'), valor(598, 28, 140, e.emissao),
    rotulo(4, 51, 'EVENTO'), texto(4, 62, 62, e.tipo, { altura: 11, alinhamento: 'center' }),
    rotulo(74, 51, 'DESCRIÇÃO DO EVENTO'), valor(74, 62, 512, e.descricao),
    rotulo(598, 50, 'SEQUÊNCIA DO EVENTO'), valor(598, 60, 140, e.sequencia),
    rotulo(4, 83, 'STATUS'), valor(4, 94, 402, e.status),
    rotulo(414, 83, 'Nº PROTOCOLO'), texto(414, 96, 322, e.protocolo, { altura: 11, alinhamento: 'center' }),
  ]);
}

// rlb_06_Condicoes: memo de 103 px; em homologação, a tarja cinza embaixo do texto.
function bandaCondicoes(d: DadosEvento): No {
  return quadro(137, 129, [horizontal(15, 1)], [
    d.homologacao
      ? texto(11, 43, 718, 'AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL', { altura: 27, negrito: true, alinhamento: 'center', cor: '#808080' })
      : null,
    secao(6, 2, d.condicoes.titulo),
    texto(5, 19, 732, d.condicoes.linhas, { altura: 11, quebra: true }),
  ]);
}

// rlb_07_Correcao: item, grupo, campo e valor das correções da CC-e, um memo por coluna.
function bandaCorrecao(c: NonNullable<DadosEvento['correcoes']>): No {
  const coluna = (x: number, largura: number, linhas: string[], alinhamento: 'left' | 'right' = 'left') =>
    texto(x, 27, largura, linhas, { altura: 11, quebra: true, alinhamento });
  return quadro(352, 345, [horizontal(15, 1), vertical(50, 15, 345), vertical(160, 15, 345), vertical(270, 15, 345)], [
    secao(6, 2, 'CORREÇÃO'),
    rotulo(30, 18, 'ITEM'), rotulo(54, 18, 'GRUPO'), rotulo(164, 18, 'CAMPO'), rotulo(274, 18, 'VALOR'),
    coluna(8, 40, c.item, 'right'), coluna(54, 100, c.grupo), coluna(164, 100, c.campo), coluna(274, 463, c.valor),
  ]);
}

/** docDefinition do pdfmake, bandas na ordem do Top no .dfm. */
export function documentoEvento(d: DadosEvento): No {
  const content = [
    bandaTitulo(d),
    d.documento && bandaDocumento(d.documento),
    d.emitente && bandaPessoa('EMITENTE', 'CNPJ', d.emitente),
    d.tomador && bandaPessoa('TOMADOR DO SERVIÇO', 'CNPJ / CPF', d.tomador),
    bandaEvento(d),
    bandaCondicoes(d),
    d.correcoes && bandaCorrecao(d.correcoes),
    // rlb_10_Sistema: só o sistema, sem a data da impressão (o PDF sai igual a cada geração).
    d.sistema && banda(19, { bordas: null, elementos: [texto(352, 0, 387, d.sistema, { alinhamento: 'right' })] }),
  ].filter(Boolean);
  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [MARGEM_ESQUERDA, MARGEM_SUPERIOR, MARGEM_DIREITA, MARGEM_SUPERIOR],
    info: { title: `Evento ${d.evento.tipo}`, subject: d.titulo },
    defaultStyle: { font: TIMES, fontSize: fonte(9) },
    content,
  };
}

/* ------------------------------ entradas ------------------------------ */

/** PDF de um evento do CT-e (`procEventoCTe` ou `eventoCTe`), modelos 57 e 67. Roda numa worker thread. */
export function gerarPDFEvento(xmlEvento: string, opcoes: OpcoesPDFEvento = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharPDFEvento', [xmlEvento, opcoes]);
}

/** O mesmo que `gerarPDFEvento`, na thread atual. É o que a worker thread roda. */
export function desenharPDFEvento(xmlEvento: string, opcoes: OpcoesPDFEvento = {}): Promise<Buffer> {
  return gerarPdf(documentoEvento(montarDadosEvento(xmlEvento, opcoes)));
}
