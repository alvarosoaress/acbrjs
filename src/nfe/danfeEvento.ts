/**
 * PDF de evento da NF-e (cancelamento, CC-e, manifestação, EPEC…), porte do
 * TfrlDANFeEventoRLRetrato do ACBr (Fortes Report), e `imprimir`, que escolhe
 * entre o DANFE e um evento da nota, como o ACBr. Coordenadas em px do .dfm.
 *
 * Fonte: a padrão do TACBrNFeDANFeRL (Times New Roman, valores sem negrito),
 * que o AjustarLayout aplica por cima do Arial do .dfm.
 */
import { gerarDANFE, lerXml, type OpcoesDANFE } from './danfe.ts';
import { ErroDFe } from '../comum/erros.ts';
import {
  MM, banda, caixa, codigoBarras, gerarPdf, horizontal, pt, quebrarTexto, texto, vertical, type Elemento, type Estilo, type No,
} from '../comum/pdf.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, inteiro, lerRaiz, normalizarLogo, quebraLinhas,
  soNumeros, texto as txt, valor, type No as NoXml,
} from '../comum/pdfDados.ts';
import { naThread } from '../comum/threads.ts';
import { lerTag } from '../comum/xml.ts';

export interface OpcoesEvento {
  /** PNG ou JPEG, em Buffer ou base64 (com ou sem `data:`). Logo inválido é ignorado. */
  logo?: Buffer | string;
  /** Texto do rodapé, à direita. Sem ele, nada é impresso. */
  sistema?: string;
  /** `nfeProc` ou `NFe` do evento: com ela saem os quadros do emitente e do destinatário. */
  nfe?: string;
}

/* ------------------------- XML -> modelo do PDF ------------------------- */

// AjustarLayout: estes só têm a justificativa.
const SO_JUSTIFICATIVA = ['110111', '110112', '210200', '210210', '210220', '210240'];
// InicializarDados: insucesso de entrega e ECONF escondem condições de uso e correção.
const SEM_QUADROS = ['110192', '110193', '110750', '110751'];

const doc = (o: NoXml) => cnpjCpf(o?.CNPJ ?? o?.CPF);

function pessoa(p: NoXml, e: NoXml) {
  return {
    nome: txt(p?.xNome),
    documento: doc(p),
    endereco: `${txt(e?.xLgr)}, ${txt(e?.nro)}` + (txt(e?.xCpl) ? ` ${txt(e.xCpl)}` : ''),
    bairro: txt(e?.xBairro),
    cep: cep(e?.CEP),
    municipio: txt(e?.xMun),
    fone: formatarFone(e?.fone),
    uf: txt(e?.UF),
    ie: txt(p?.IE),
  };
}

/** Quadro "CONDIÇÕES DE USO" e afins: título e texto, ou null quando a banda some. */
function condicoes(tp: string, det: NoXml): { titulo: string; texto: string } | null {
  switch (tp) {
    case '110110':
      return { titulo: 'CONDIÇÕES DE USO', texto: txt(det.xCondUso).replace(/\|/g, '\n').replace(/: I/g, ':\nI') };
    case '110140':
      return {
        titulo: 'DESCRIÇÃO',
        texto: [
          `Destinatário    : ${txt(det.dest?.CNPJ ?? det.dest?.CPF ?? det.dest?.idEstrangeiro)}`,
          `Valor da Nota   : ${valor(det.vNF)}`,
          `Valor do ICMS   : ${valor(det.vICMS)}`,
          `Valor do ICMS ST: ${valor(det.vST)}`,
        ].join('\n'),
      };
    case '111502':
    case '111503':
      return { titulo: 'Identificação do Pedido Cancelado', texto: txt(det.idPedidoCancelado) };
    case '110130':
      return {
        titulo: 'DESCRIÇÃO',
        texto: [
          `Destinatário: ${txt(det.xNome)}`,
          // DateTimeTodh: sem o fuso.
          `Data/Hora   : ${txt(det.dhEntrega).slice(0, 19)}`,
          `Num. Doc.   : ${txt(det.nDoc)}`,
        ].join('\n'),
      };
    case '110150':
      return { titulo: 'ATOR', texto: comoArray(det.autXML).map((a) => `CNPJ/CPF: ${txt(a.CNPJ ?? a.CPF)}`).join('\n') };
  }
  if (SO_JUSTIFICATIVA.includes(tp) || SEM_QUADROS.includes(tp)) return null;
  // Evento sem tratamento no ACBr: o quadro sai vazio.
  return { titulo: 'CONDIÇÕES DE USO', texto: '' };
}

function justificativa(tp: string, det: NoXml): string | null {
  if (tp === '110110' || tp === '110140') return null;
  if (tp === '110111' || tp === '210240') return txt(det.xJust);
  if (tp === '110112') return `${txt(det.xJust)}\n${txt(det.chNFeRef)}`;
  if (tp === '110192' || tp === '110193') return txt(det.xJustMotivo);
  return '';
}

export type DadosEvento = ReturnType<typeof montarDadosEvento>;

/** Modelo já formatado que o layout desenha. Aceita `procEventoNFe` ou `evento` sem retorno. Exportado para teste. */
export function montarDadosEvento(xmlEvento: string, opcoes: OpcoesEvento = {}) {
  const raiz = lerRaiz(xmlEvento, 'XML do evento inválido');
  const proc = raiz.procEventoNFe;
  const inf = (proc?.evento ?? raiz.evento)?.infEvento;
  if (!inf) throw new ErroDFe('validacao', 'O XML não é de um evento da NF-e');
  const ret = proc?.retEvento?.infEvento ?? {};
  const det = inf.detEvento ?? {};
  const tp = txt(inf.tpEvento);
  const chave = soNumeros(inf.chNFe);
  const cStat = inteiro(ret.cStat);
  const nfe = opcoes.nfe ? lerXml(opcoes.nfe).inf : null;
  const chaveNFe = nfe ? soNumeros(nfe.$?.Id) : '';
  if (chave && chaveNFe && chaveNFe !== chave) throw new ErroDFe('validacao', 'A NF-e em `nfe` não é a do evento (chaves diferentes)');
  const condUso = condicoes(tp, det);

  return {
    titulo: tp === '110140' ? 'EVENTO PRÉVIO DE EMISSÃO EM CONTINGÊNCIA - EPEC' : txt(det.descEvento),
    logo: normalizarLogo(opcoes.logo),
    nfe: {
      modelo: chave.slice(20, 22),
      serie: chave.slice(22, 25),
      numero: `${chave.slice(25, 28)}.${chave.slice(28, 31)}.${chave.slice(31, 34)}`,
      mesAno: `${chave.slice(4, 6)}/${chave.slice(2, 4)}`,
      chave: formatarChave(chave),
      chaveNumerica: chave,
    },
    evento: {
      orgao: String(inteiro(inf.cOrgao)),
      ambiente: { 1: 'PRODUÇÃO', 2: 'HOMOLOGAÇÃO - SEM VALOR FISCAL' }[txt(inf.tpAmb)] ?? '',
      dataHora: dataHora(inf.dhEvento),
      tipo: tp,
      // O ACBr usa a própria tabela (getDescEvento); a do XML tem o mesmo texto.
      descricao: txt(det.descEvento),
      sequencia: String(inteiro(inf.nSeqEvento)),
      versao: txt(inf.verEvento),
      status: cStat ? `${cStat} - ${txt(ret.xMotivo)}` : '',
      protocolo: txt(ret.nProt),
      registro: dataHora(ret.dhRegEvento),
    },
    emitente: nfe ? pessoa(nfe.emit, nfe.emit?.enderEmit) : null,
    destinatario: nfe ? pessoa(nfe.dest, nfe.dest?.enderDest) : null,
    justificativa: justificativa(tp, det),
    condUso,
    correcao: tp === '110110' ? quebraLinhas(det.xCorrecao) : condUso && tp !== '110140' ? '' : null,
    sistema: opcoes.sistema ?? '',
  };
}

/* ------------------------------- desenho ------------------------------- */

const LARGURA = 740;
const MARGEM = 7 * MM;
const MARGEM_DIREITA = 595.28 - MARGEM - pt(742);
const ALTURA_RODAPE = 12;
// TRLMemo com Times de 12 px: 14 px por linha.
const LINHA = 14;

const rotulo = (x: number, y: number, t: string) => texto(x, y, null, t, { altura: 8 });
const valorCampo = (x: number, y: number, largura: number, t: string) => texto(x, y, largura, t, { altura: 12 });
const secao = (x: number, y: number, t: string) => texto(x, y, null, t, { altura: 13, negrito: true });
const memo = (x: number, y: number, largura: number, linhas: string[], estilo: Estilo = {}) =>
  texto(x, y, largura, linhas.join('\n'), { altura: 12, quebra: true, entrelinha: LINHA / 12, ...estilo });
const linhasMemo = (t: string, largura: number) => quebrarTexto(t, largura, 12);
const solta = (altura: number, vetores: No[], elementos: (Elemento | null)[]) =>
  banda(altura, { bordas: null, vetores, elementos });

// rliLogo: TRLImage com Center e Scaled na caixa [8,8,100,66].
function elementoLogo(logo: NonNullable<DadosEvento['logo']>): Elemento {
  const fator = Math.min(100 / logo.largura, 66 / logo.altura);
  const [largura, altura] = [logo.largura * fator, logo.altura * fator];
  return { x: 8 + (100 - largura) / 2, y: 8 + (66 - altura) / 2, no: { image: logo.uri, width: pt(largura), height: pt(altura) } };
}

function bandaCabecalho(d: DadosEvento): No {
  const x = d.logo ? 88 : 8;
  const largura = d.logo ? 650 : 730;
  return solta(98, [caixa(0, 0, LARGURA, 81)], [
    d.logo ? elementoLogo(d.logo) : null,
    texto(x, 10, largura, d.titulo, { altura: 16, negrito: true, alinhamento: 'center' }),
    texto(x, 34, largura, 'Não possui valor fiscal. Simples representação do evento indicado abaixo.', { altura: 13, alinhamento: 'center' }),
    texto(x, 54, largura, 'CONSULTE A AUTENTICIDADE NO SITE DA SEFAZ AUTORIZADORA.', { altura: 13, alinhamento: 'center' }),
  ]);
}

function bandaNFe({ nfe }: DadosEvento): No {
  return solta(98, [
    caixa(0, 20, LARGURA, 61), horizontal(50, 0, 361), vertical(98, 20, 51), vertical(154, 20, 51), vertical(239, 20, 51),
    vertical(360, 20, 81), ...codigoBarras(365, 29, 374, 44, nfe.chaveNumerica),
  ], [
    secao(0, 1, 'NOTA FISCAL ELETRÔNICA'),
    rotulo(3, 23, 'MODELO'), valorCampo(6, 33, 81, nfe.modelo),
    rotulo(101, 23, 'SÉRIE'), valorCampo(104, 33, 47, nfe.serie),
    rotulo(159, 23, 'NÚMERO'), valorCampo(161, 33, 73, nfe.numero),
    rotulo(242, 23, 'MÊS / ANO DA EMISSÃO'), valorCampo(242, 33, 94, nfe.mesAno),
    rotulo(3, 53, 'CHAVE DE ACESSO'), valorCampo(6, 63, 350, nfe.chave),
  ]);
}

function bandaEvento(d: DadosEvento): No {
  const e = d.evento;
  return solta(111, [
    caixa(0, 20, LARGURA, 91), horizontal(50, 0, LARGURA), horizontal(80, 0, LARGURA),
    vertical(106, 20, 51), vertical(550, 20, 51), vertical(130, 50, 81), vertical(470, 50, 81), vertical(622, 50, 81),
    vertical(380, 80, 111), vertical(550, 80, 111),
  ], [
    secao(0, 1, d.titulo),
    rotulo(3, 23, 'ORGAO'), valorCampo(7, 33, 90, e.orgao),
    rotulo(109, 23, 'AMBIENTE'), valorCampo(113, 33, 432, e.ambiente),
    rotulo(553, 23, 'DATA / HORA DO EVENTO'), valorCampo(557, 33, 180, e.dataHora),
    rotulo(3, 53, 'EVENTO'), valorCampo(7, 63, 114, e.tipo),
    rotulo(133, 53, 'DESCRIÇÃO DO EVENTO'), valorCampo(137, 63, 328, e.descricao),
    rotulo(473, 53, 'SEQUÊNCIA DO EVENTO'), valorCampo(477, 63, 140, e.sequencia),
    rotulo(626, 53, 'VERSÃO DO EVENTO'), valorCampo(630, 63, 99, e.versao),
    rotulo(3, 83, 'STATUS'), valorCampo(7, 93, 370, e.status),
    rotulo(383, 83, 'PROTOCOLO'), valorCampo(387, 93, 158, e.protocolo),
    rotulo(553, 83, 'DATA / HORA DO REGISTRO'), valorCampo(557, 93, 180, e.registro),
  ]);
}

function bandaJustificativa(justificativa: string): No {
  const linhas = linhasMemo(justificativa, 722);
  const extra = Math.max(0, linhas.length * LINHA - 30);
  return solta(47 + extra, [vertical(0, 0, 46 + extra), vertical(739, 0, 46 + extra), horizontal(45 + extra, 0, LARGURA)], [
    rotulo(3, 3, 'JUSTIFICATIVA'), memo(7, 13, 722, linhas),
  ]);
}

/** Emitente e destinatário têm o mesmo quadro. */
function bandaPessoa(titulo: string, p: NonNullable<DadosEvento['emitente']>): No {
  return solta(127, [
    caixa(0, 36, LARGURA, 91), horizontal(66, 0, LARGURA), horizontal(96, 0, LARGURA),
    vertical(594, 36, 67), vertical(450, 66, 97), vertical(646, 66, 97), vertical(380, 96, 127), vertical(545, 96, 127),
    vertical(594, 96, 127),
  ], [
    secao(0, 17, titulo),
    rotulo(3, 39, 'NOME / RAZÃO SOCIAL'), valorCampo(7, 49, 578, p.nome),
    rotulo(597, 39, 'CNPJ / CPF'), valorCampo(601, 49, 128, p.documento),
    rotulo(3, 69, 'ENDEREÇO'), valorCampo(7, 79, 434, p.endereco),
    rotulo(453, 69, 'BAIRRO / DISTRITO'), valorCampo(457, 79, 184, p.bairro),
    rotulo(649, 69, 'CEP'), valorCampo(653, 79, 76, p.cep),
    rotulo(3, 99, 'MUNICÍPIO'), valorCampo(7, 109, 362, p.municipio),
    rotulo(383, 99, 'FONE / FAX'), valorCampo(387, 109, 146, p.fone),
    rotulo(548, 99, 'UF'), valorCampo(552, 109, 38, p.uf),
    rotulo(597, 99, 'INSCRIÇÃO ESTADUAL'), valorCampo(601, 109, 128, p.ie),
  ]);
}

function bandaCondUso(c: NonNullable<DadosEvento['condUso']>, comCorrecao: boolean): No {
  const linhas = linhasMemo(c.texto, 721);
  const extra = Math.max(0, linhas.length * LINHA - 139);
  return solta(223 + extra, [caixa(0, 35, LARGURA, 154 + extra)], [
    secao(0, 16, c.titulo), memo(8, 42, 721, linhas),
    comCorrecao ? secao(0, 207 + extra, 'CORREÇÃO') : null,
  ]);
}

function bandaCorrecao(correcao: string): No {
  const linhas = linhasMemo(correcao, 721);
  const extra = Math.max(0, linhas.length * LINHA - 42);
  return banda(71 + extra, { elementos: [memo(8, 16, 721, linhas)] });
}

/** docDefinition do pdfmake, bandas na ordem do Top no .dfm. */
export function documentoEvento(d: DadosEvento): No {
  const blocos = [
    bandaCabecalho(d),
    bandaNFe(d),
    bandaEvento(d),
    d.justificativa === null ? null : bandaJustificativa(d.justificativa),
    d.emitente && bandaPessoa('EMITENTE', d.emitente),
    d.destinatario && bandaPessoa('DESTINATÁRIO / REMETENTE', d.destinatario),
    d.condUso && bandaCondUso(d.condUso, d.correcao !== null),
    d.correcao === null ? null : bandaCorrecao(d.correcao),
  ].filter(Boolean);
  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    // ponytail: o cabeçalho não se repete; só uma correção de mais de ~40 linhas passaria da 1ª página.
    pageMargins: [MARGEM, MARGEM, MARGEM_DIREITA, MARGEM + pt(ALTURA_RODAPE)],
    info: { title: d.nfe.chaveNumerica, subject: d.titulo },
    content: blocos,
    background: (_pagina: number, tamanho: { height: number }) => (d.sistema
      ? [{
        stack: [solta(ALTURA_RODAPE, [], [texto(540, 1, 198, d.sistema, { altura: 8, alinhamento: 'right' })])],
        absolutePosition: { x: MARGEM, y: tamanho.height - MARGEM - pt(ALTURA_RODAPE) },
      }]
      : []),
  };
}

/* ------------------------------ entradas ------------------------------ */

/** PDF de um evento da NF-e (`procEventoNFe` ou `evento`), como o `ImprimirEVENTOPDF` do ACBr. */
export function gerarPDFEvento(xmlEvento: string, opcoes: OpcoesEvento = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharPDFEvento', [xmlEvento, opcoes]);
}

/** O mesmo que `gerarPDFEvento`, na thread atual. É o que a worker thread roda. */
export function desenharPDFEvento(xmlEvento: string, opcoes: OpcoesEvento = {}): Promise<Buffer> {
  return gerarPdf(documentoEvento(montarDadosEvento(xmlEvento, opcoes)));
}

/**
 * Evento que o `ImprimirEVENTOPDF(AStream, ANFe)` do ACBr imprime: o primeiro da lista com a chave
 * da nota, junto com ela; sem nenhum da chave, o primeiro da lista, sem a nota.
 */
export function eventoDaNota(eventos: string[], chave: string): { evento: string; comNFe: boolean } | undefined {
  const daChave = eventos.find((e) => lerTag(e, 'chNFe') === chave);
  if (daChave) return { evento: daChave, comNFe: true };
  return eventos[0] === undefined ? undefined : { evento: eventos[0], comNFe: false };
}

/**
 * Impressão da nota: o DANFE se não há evento; senão, o PDF do evento escolhido como o ACBr
 * (`eventoDaNota`), na ordem da lista. `eventos` são `procEventoNFe`, como `consultar` devolve.
 */
export function imprimir(xmlNFe: string, eventos: string[] = [], opcoes: OpcoesDANFE = {}): Promise<Buffer> {
  const chave = /Id="NFe(\d{44})"/.exec(xmlNFe)?.[1] ?? '';
  const escolhido = eventoDaNota(eventos, chave);
  return escolhido
    ? gerarPDFEvento(escolhido.evento, { logo: opcoes.logo, sistema: opcoes.sistema, nfe: escolhido.comNFe ? xmlNFe : undefined })
    : gerarDANFE(xmlNFe, opcoes);
}
