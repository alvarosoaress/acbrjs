/**
 * DABPe TM em PDF (A4 retrato) a partir do bpeTMProc ou do BPeTM.
 *
 * O ACBr não imprime BP-e TM e a NT 2020.002 não define o documento: o
 * layout é próprio, uma tabela de uma coluna em que cada seção é uma linha e as 3 primeiras
 * repetem no topo de cada página.
 */
import { assinarTexto } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { gerarPdf, layoutMoldura, paraWinAnsi, type No as NoPdf } from '../comum/pdf.ts';
import { naThread } from '../comum/threads.ts';
import {
  cep, cnpjCpf, comoArray, dataHora, formatarChave, formatarFone, inteiro, lerRaiz, normalizarLogo, numero, texto, valor, type No,
} from '../comum/pdfDados.ts';
import { lerChave } from '../comum/servicos.ts';
import { ufDoCodigo } from '../comum/util.ts';

export interface CancelamentoDABPe {
  nProt: string;
  /** Como veio no evento (ISO). */
  dhEvento: string;
  xJust: string;
}

export interface OpcoesDABPe {
  /** PNG ou JPEG, em Buffer ou base64 (com ou sem `data:`). Logo inválido é ignorado. */
  logo?: Buffer | string;
  /** Nome de cada município pelo código IBGE. Sem ele, sai o código. */
  municipios?: Record<string, string>;
  /** Nome da linha, impresso depois do `prefixo`. */
  nomeLinha?: string;
  /** Imprime a faixa de cancelado: os dados do evento, ou o procEventoBPe do cancelamento. */
  cancelamento?: CancelamentoDABPe | string;
  /** Certificado do emitente: exigido em contingência (tpEmis 2), para o `sign` do QR Code. */
  cert?: Certificado;
}

function lerXml(xml: string) {
  const raiz = lerRaiz(xml, 'XML do BP-e TM inválido');
  const proc = raiz.bpeTMProc ?? null;
  const inf = (proc?.BPeTM ?? raiz.BPeTM)?.infBPe;
  if (!inf || texto(inf.ide?.mod) !== '63') throw new ErroDFe('validacao', 'O XML não é de um BP-e TM (modelo 63)');
  return { inf, prot: proc?.protBPe?.infProt ?? {} };
}

function lerCancelamento(c: OpcoesDABPe['cancelamento']): CancelamentoDABPe | null {
  if (!c) return null;
  if (typeof c !== 'string') return c;
  const inf = lerRaiz(c, 'XML do evento de cancelamento inválido').procEventoBPe;
  const ev = inf?.eventoBPe?.infEvento;
  if (texto(ev?.tpEvento) !== '110111') throw new ErroDFe('validacao', 'O XML não é um procEventoBPe de cancelamento');
  const ret = inf.retEventoBPe?.infEvento ?? {};
  return { nProt: texto(ret.nProt), dhEvento: texto(ret.dhRegEvento) || texto(ev.dhEvento), xJust: texto(ev.detEvento?.evCancBPe?.xJust) };
}

/**
 * URL de consulta e do QR Code (`GetURLQRCode` do ACBr). Com tpEmis diferente de 1,
 * o QR leva o `sign`: RSA-SHA1 da chave com o certificado do emitente.
 */
function urls(chave: string, tpAmb: '1' | '2', cert?: Certificado) {
  const uf = ufDoCodigo(Number(chave.slice(0, 2)));
  const ler = (k: string) => { try { return lerChave('BPe', uf, tpAmb, k); } catch { return ''; } };
  const qr = ler('URL-QRCode');
  let sign = '';
  if (qr && chave[34] !== '1') {
    if (!cert) throw new ErroDFe('validacao', 'BP-e em contingência: o QR Code do DABPe precisa do certificado (opção cert)');
    sign = `&sign=${assinarTexto(chave, cert)}`;
  }
  return {
    consulta: ler('URL-ConsultaBPe'),
    qrCode: qr && `${qr}${qr.includes('?') ? '' : '?'}chBPe=${chave}&tpAmb=${tpAmb}${sign}`,
  };
}

export type DadosDABPe = ReturnType<typeof montarDados>;

/** O XML como modelo já formatado para o PDF. */
export function montarDados(xml: string, opcoes: OpcoesDABPe = {}) {
  const { inf, prot } = lerXml(xml);
  const { ide = {}, emit = {}, detBPeTM = {}, total = {} } = inf;
  const end = emit.enderEmit ?? {};
  const chave = texto(inf.$?.Id).replace(/^BPe/, '');
  const tpAmb = texto(ide.tpAmb) === '1' ? '1' : '2';
  const municipio = (c: No) => opcoes.municipios?.[texto(c)] ?? texto(c);
  const cancelamento = lerCancelamento(opcoes.cancelamento);
  const enderecos = urls(chave, tpAmb, opcoes.cert);
  return {
    emitente: {
      xNome: texto(emit.xNome),
      cnpj: cnpjCpf(emit.CNPJ),
      ie: texto(emit.IE),
      endereco: [texto(end.xLgr), texto(end.nro) && `, ${texto(end.nro)}`, texto(end.xBairro) && `   ${texto(end.xBairro)}`].join(''),
      municipio: `${texto(end.xMun)}-${texto(end.UF)}`,
      cep: cep(end.CEP),
      fone: formatarFone(end.fone),
      logo: normalizarLogo(opcoes.logo),
    },
    homologacao: tpAmb === '2',
    cancelado: !!cancelamento,
    // Como o ESC/POS do ACBr: contingência ainda sem protocolo.
    contingencia: texto(ide.tpEmis) !== '1' && !texto(prot.nProt),
    // Um grupo por detBPeTM (equipamento): cada um tem linha, veículo e trajeto.
    grupos: comoArray(detBPeTM).map((e: No) => ({
      linha: [texto(e.prefixo), opcoes.nomeLinha].filter(Boolean).join(' - '),
      veiculo: texto(e.placa),
      trajeto: [texto(e.UFIniViagem), texto(e.UFFimViagem)].filter(Boolean).join(' » '),
      viagens: comoArray(e.det).map((d: No) => ({
        origem: municipio(d.cMunIni),
        destino: d.cMunFim ? municipio(d.cMunFim) : '',
        contInicio: texto(d.nContInicio),
        contFim: texto(d.nContFim),
        qPass: inteiro(d.qPass),
        vBP: valor(d.vBP),
        componentes: comoArray(d.Comp).map((c: No) => ({ nome: texto(c.xNome), quantidade: inteiro(c.qComp) })),
      })),
    })),
    total: { qPass: inteiro(total.qPass), valor: valor(numero(total.vTotDFe) || total.vBP) },
    chave: formatarChave(chave),
    urlConsulta: enderecos.consulta,
    qrCode: enderecos.qrCode,
    numero: texto(ide.nBP),
    serie: texto(ide.serie),
    emissao: dataHora(ide.dhEmi),
    competencia: dataHora(ide.dCompet, false),
    nProt: texto(prot.nProt),
    dhRecbto: dataHora(prot.dhRecbto),
    cancelamento: cancelamento && { ...cancelamento, dhEvento: dataHora(cancelamento.dhEvento) },
    observacao: texto(inf.infAdic?.infCpl),
  };
}

/* ------------------------------ desenho ------------------------------ */

const VERMELHO = '#c00000';
const t = (v: string, estilo: NoPdf = {}): NoPdf => ({ text: paraWinAnsi(v), ...estilo });
const faixa = (v: string) => t(v, { bold: true, fontSize: 10, alignment: 'center', color: VERMELHO });
const campo = (rotulo: string, v: string | number, fontSize = 9): NoPdf =>
  ({ text: [{ text: paraWinAnsi(rotulo), bold: true }, paraWinAnsi(String(v))], fontSize });
const moldura = { ...layoutMoldura, paddingLeft: () => 6, paddingRight: () => 6, paddingTop: () => 3, paddingBottom: () => 3 };
const semBorda = { ...layoutMoldura, hLineWidth: () => 0, vLineWidth: () => 0, paddingTop: () => 1, paddingBottom: () => 1 };

export function documentoDABPe(d: DadosDABPe): NoPdf {
  const e = d.emitente;
  const dadosEmitente = {
    width: '*', alignment: 'center',
    stack: [
      t(e.xNome, { bold: true, fontSize: 12 }),
      t([`CNPJ: ${e.cnpj}`, e.ie && `I.E.: ${e.ie}`].filter(Boolean).join('  '), { fontSize: 8 }),
      t(e.endereco, { fontSize: 8 }),
      t([e.municipio, e.cep && `CEP: ${e.cep}`, e.fone && `Fone: ${e.fone}`].filter(Boolean).join('   '), { fontSize: 8 }),
    ],
  };
  // Espaçador do tamanho do logo: o bloco central fica no meio da página.
  const emitente = e.logo
    ? [{ width: 110, text: '' }, dadosEmitente, { width: 110, image: e.logo.uri, fit: [110, 48], alignment: 'right' }]
    : [dadosEmitente];

  const titulo = [
    t('DABPe TM - Documento Auxiliar do Bilhete de Passagem Eletrônico Transporte Metropolitano', { bold: true, fontSize: 9, alignment: 'center' }),
    d.cancelado && faixa('BP-e TM CANCELADO'),
    d.homologacao && faixa('EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL'),
    d.contingencia && faixa('EMITIDA EM CONTINGÊNCIA'),
    d.contingencia && faixa('Pendente de autorização'),
  ].filter(Boolean);

  const identificacao = (g: DadosDABPe['grupos'][number]) => ({
    columns: [g.linha && campo('Linha: ', g.linha, 10), g.veiculo && campo('Veículo: ', g.veiculo, 10), g.trajeto && campo('UF: ', g.trajeto, 10)].filter(Boolean),
    columnGap: 12, alignment: 'center',
  });

  const viagem = (x: DadosDABPe['grupos'][number]['viagens'][number]) => ({
    stack: [
      { columns: [campo('Origem: ', x.origem, 11), x.destino ? campo('Destino: ', x.destino, 11) : t('')], columnGap: 10 },
      { columns: [campo('Roleta Inicial: ', x.contInicio), campo('Roleta Final: ', x.contFim), campo('Passageiros: ', x.qPass)], columnGap: 10, margin: [0, 2, 0, 2] },
      {
        table: {
          widths: ['*', 80],
          body: [
            ...x.componentes.map((c) => [t(c.nome, { fontSize: 9 }), t(String(c.quantidade), { fontSize: 9, alignment: 'right' })]),
            [t('Valor da viagem R$', { bold: true, fontSize: 9 }), t(x.vBP, { bold: true, fontSize: 9, alignment: 'right' })],
          ],
        },
        layout: semBorda, margin: [12, 0, 0, 0],
      },
    ],
  });
  // Com um equipamento, a identificação repete no topo de cada página;
  // com vários, ela abre o bloco de cada um.
  const umGrupo = d.grupos.length === 1;
  const viagens = d.grupos.flatMap((g) => [...(umGrupo ? [] : [identificacao(g)]), ...g.viagens.map(viagem)]);

  const totalLinha = { columns: [t(`TOTAL: ${d.total.qPass} passageiro(s)`, { bold: true, fontSize: 10 }), t(`R$ ${d.total.valor}`, { bold: true, fontSize: 10, alignment: 'right' })] };

  const consulta = [
    d.urlConsulta && t('Consulte pela Chave de Acesso em', { fontSize: 8, alignment: 'center' }),
    d.urlConsulta && t(d.urlConsulta, { bold: true, fontSize: 8, alignment: 'center' }),
    t(d.chave, { fontSize: 9, alignment: 'center', margin: [0, 2, 0, 0] }),
  ].filter(Boolean);

  const protocolo = [
    t(`BP-e nº ${d.numero}   Série ${d.serie}   ${d.emissao}`, { bold: true, fontSize: 10, alignment: 'center', margin: [0, 0, 0, 3] }),
    d.nProt && campo('Protocolo de Autorização: ', d.nProt),
    d.dhRecbto && campo('Data de autorização: ', d.dhRecbto),
    campo('Data de emissão: ', d.emissao),
    campo('Dt. de Competência: ', d.competencia),
  ].filter(Boolean);

  const c = d.cancelamento;
  const cancelamento = c && [
    c.nProt && campo('Protocolo de Cancelamento: ', c.nProt),
    c.dhEvento && campo('Data do cancelamento: ', c.dhEvento),
    c.xJust && campo('Justificativa: ', c.xJust),
  ].filter(Boolean);

  const qr = d.qrCode && [
    d.homologacao && faixa('EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL'),
    d.contingencia && faixa('EMITIDA EM CONTINGÊNCIA'),
    d.contingencia && faixa('Pendente de autorização'),
    t('Consulta via leitor de QR Code', { fontSize: 7, alignment: 'center' }),
    { qr: d.qrCode, fit: 120, eccLevel: 'M', alignment: 'center', margin: [0, 3, 0, 0] },
  ].filter(Boolean);

  const linhas: NoPdf[] = [
    { columns: emitente },
    { stack: titulo },
    umGrupo && identificacao(d.grupos[0]!),
    ...viagens,
    totalLinha,
    { stack: consulta },
    { stack: protocolo },
    cancelamento && { stack: cancelamento },
    qr && { stack: qr },
    d.observacao && t(d.observacao, { fontSize: 8, alignment: 'center' }),
  ].filter((l): l is NoPdf => Boolean(l));

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [24, 24, 24, 34],
    defaultStyle: { font: 'Helvetica', fontSize: 9 },
    content: [{ table: { widths: ['*'], headerRows: umGrupo ? 3 : 2, dontBreakRows: true, body: linhas.map((l) => [l]) }, layout: moldura }],
    footer: (pagina: number, total: number) => ({
      margin: [24, 8, 24, 0], text: `Página ${pagina} de ${total}`, fontSize: 8, alignment: 'right',
    }),
  };
}

/** DABPe TM em PDF a partir do bpeTMProc (ou do BPeTM sem protocolo). */
export function gerarDABPeTM(xml: string, opcoes: OpcoesDABPe = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharDABPeTM', [xml, opcoes]);
}

/** O mesmo que `gerarDABPeTM`, na thread atual. É o que a worker thread roda. */
export function desenharDABPeTM(xml: string, opcoes: OpcoesDABPe = {}): Promise<Buffer> {
  return gerarPdf(documentoDABPe(montarDados(xml, opcoes)));
}
