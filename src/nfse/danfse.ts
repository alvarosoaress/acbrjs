/**
 * DANFSe v2.0 em PDF (A4 retrato, uma página) a partir do XML da NFS-e.
 *
 * Porta de ACBr.DANFSeX.FPDFPadraoNacional.pas (layout da NT 008). Coordenadas em mm,
 * a partir do canto da página; cada bloco tem a posição e a altura do ACBr.
 */
import { readFileSync } from 'node:fs';
import { ErroDFe } from '../comum/erros.ts';
import { gerarPdf, larguraTexto, MM, paraWinAnsi, qrCode, quebrarTexto, type No as NoPdf } from '../comum/pdf.ts';
import { cnpjCpf, dataHora, formatarFone, lerRaiz, numero, soNumeros, texto, valor, type No } from '../comum/pdfDados.ts';
import { naThread } from '../comum/threads.ts';
import { ufDoCodigo } from '../comum/util.ts';
import { url } from './servicos.ts';

export interface OpcoesDANFSe {
  /** Marca d'água CANCELADA. */
  cancelada?: boolean;
  /** Marca d'água SUBSTITUÍDA. */
  substituida?: boolean;
  /**
   * Nome de cada município pelo código IBGE. Os locais de emissão, prestação e incidência
   * já vêm com nome no XML; os endereços do tomador e do destinatário só com o código.
   */
  municipios?: Record<string, string>;
}

const LOGO = `data:image/png;base64,${readFileSync(new URL('../../data/logo-nfs-e-horizontal.png', import.meta.url)).toString('base64')}`;

const SITUACAO: Record<string, string> = {
  '100': 'NFS-e Gerada', '101': 'NFS-e de Substituição Gerada', '102': 'NFS-e de Decisão Judicial', '103': 'NFS-e Avulsa',
};
const EMITENTE: Record<string, string> = { '1': 'Prestador', '2': 'Tomador', '3': 'Intermediário' };
const FINALIDADE: Record<string, string> = { '0': 'Regular', '1': 'Crédito', '2': 'Débito' };
const AMBIENTE_GERADOR: Record<string, string> = { '1': 'Prefeitura Municipal', '2': 'Sefin Nacional NFS-e' };
const SIMPLES: Record<string, string> = {
  '1': 'Não Optante', '2': 'Optante - Microempreendedor Individual (MEI)', '3': 'Optante - MicroEmpresa EPP',
};
const REGIME_SN: Record<string, string> = {
  '1': 'Federais e Municipal pelo SN', '2': 'Federais pelo SN', '3': 'Federais e Municipal fora SN',
};
const TRIB_ISSQN: Record<string, string> = { '1': 'Operação Tributável', '2': 'Imunidade', '3': 'Exportação', '4': 'Não Incidência' };
const REGIME_ESPECIAL: Record<string, string> = {
  '0': 'Nenhum', '1': 'Ato Cooperado (Cooperativa)', '2': 'Estimativa', '3': 'Microempresa Municipal',
  '4': 'Notário ou Registrador', '5': 'Profissional Autônomo', '6': 'Sociedade de Profissionais', '9': 'Outros',
};
const IMUNIDADE: Record<string, string> = {
  '0': 'Não informado na nota de origem', '1': 'Patrimônio, renda ou serviços', '2': 'Templos de qualquer culto',
  '3': 'Partidos, sindicatos, educação e assistência social', '4': 'Livros, jornais e periódicos', '5': 'Fonogramas e videofonogramas',
};
const SUSPENSAO: Record<string, string> = { '1': 'Decisão judicial', '2': 'Processo administrativo' };

/* ------------------------------ leitura ------------------------------ */

// NT 008, nota 12: campo sem informação sai com '-'.
const nn = (s: string) => (s.trim() ? s : '-');
const reticencias = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 3)}...` : s);
const vlr = (v: No) => valor(v);
const perc = (v: No) => `${valor(v)}%`;
const cepNT = (v: No) => { const d = soNumeros(v); return d.length === 8 ? `${d.slice(0, 2)}.${d.slice(2, 5)}-${d.slice(5)}` : nn(texto(v)); };
const ufDe = (cMun: string) => { try { return ufDoCodigo(Number(cMun.slice(0, 2))); } catch { return ''; } };
// O Padrão Nacional marca a quebra de linha com o texto `\n`.
const quebras = (v: No) => texto(v).replace(/\\n/g, '\n').replace(/\r\n?/g, '\n').trim();

function documento(p: No): string {
  if (texto(p.CNPJ) || texto(p.CPF)) return cnpjCpf(texto(p.CNPJ) || texto(p.CPF));
  return texto(p.NIF) ? `NIF: ${texto(p.NIF)}` : '-';
}

const temPessoa = (p: No) => !!p && !!(texto(p.CNPJ) + texto(p.CPF) + texto(p.NIF) + texto(p.xNome)).trim();

function lerXml(xml: string) {
  const inf = lerRaiz(xml, 'XML da NFS-e inválido').NFSe?.infNFSe;
  if (!inf) throw new ErroDFe('validacao', 'O XML não é de uma NFS-e (falta NFSe/infNFSe)');
  return inf;
}

export type DadosDANFSe = ReturnType<typeof montarDados>;

/** O XML como modelo já formatado para o PDF. */
export function montarDados(xml: string, opcoes: OpcoesDANFSe = {}) {
  const inf = lerXml(xml);
  const dps = inf.DPS?.infDPS ?? {};
  const emit = inf.emit ?? {};
  const endEmit = emit.enderNac ?? {};
  const ibsDps = dps.IBSCBS ?? {};
  const v = dps.valores ?? {};
  const trib = v.trib ?? {};
  const tribMun = trib.tribMun ?? {};
  const tribFed = trib.tribFed ?? {};
  const vNFSe = inf.valores ?? {};
  const ibs = inf.IBSCBS ?? {};
  const vIbs = ibs.valores ?? {};
  const tot = ibs.totCIBS ?? {};
  const tribIbs = ibsDps.valores?.trib ?? {};
  const chave = texto(inf.$?.Id).replace(/^NFS/, '');
  const homologacao = texto(dps.tpAmb) !== '1';

  // Nomes que o próprio XML traz, antes do código cru.
  const nomes: Record<string, string> = {};
  for (const [c, x] of [[dps.cLocEmi, inf.xLocEmi], [dps.serv?.locPrest?.cLocPrestacao, inf.xLocPrestacao], [inf.cLocIncid, inf.xLocIncid], [ibs.cLocalidadeIncid, ibs.xLocalidadeIncid]]) {
    if (texto(c) && texto(x)) nomes[texto(c)] = texto(x);
  }
  const municipio = (c: string) => opcoes.municipios?.[c] ?? nomes[c] ?? c;

  const endereco = (e: No) => reticencias(nn([e.xLgr, e.nro, e.xCpl, e.xBairro].map(texto).filter((s) => s.trim()).join(', ')), 77);
  const local = (e: No) => {
    const nac = e.endNac ?? (texto(e.cMun) ? e : null);
    if (nac) {
      const c = texto(nac.cMun);
      return { municipio: reticencias(`${municipio(c).toUpperCase()} / ${texto(nac.UF) || ufDe(c)}`, 37), ibgeCep: `${nn(c)} / ${cepNT(nac.CEP)}` };
    }
    const ext = e.endExt;
    if (ext) return { municipio: reticencias(`${texto(ext.xCidade)} / ${texto(ext.xEstProvReg)}`, 37), ibgeCep: nn(texto(ext.cEndPost)) };
    return { municipio: '-', ibgeCep: '-' };
  };
  const pessoa = (p: No) => temPessoa(p) ? {
    documento: documento(p),
    im: nn(texto(p.IM)),
    fone: nn(formatarFone(p.fone)),
    nome: reticencias(nn(texto(p.xNome)), 167),
    ...local(p.end ?? {}),
    endereco: endereco(p.end ?? {}),
    email: reticencias(nn(texto(p.email).toLowerCase()), 77),
  } : null;

  const opSimpNac = texto(dps.prest?.regTrib?.opSimpNac);
  const cLocPrest = texto(dps.serv?.locPrest?.cLocPrestacao);
  const cPaisPrest = texto(dps.serv?.locPrest?.cPaisPrestacao);
  const cLocIncid = texto(inf.cLocIncid);
  const cLocIbs = texto(ibs.cLocalidadeIncid) || cLocIncid;
  const toma = dps.toma;
  const dest = dps.dest ?? ibsDps.dest;
  const indDest = texto(dps.indDest ?? ibsDps.indDest);
  const susp = tribMun.exigSusp ?? {};
  const infoCompl = dps.serv?.infoCompl ?? {};
  const vTot = trib.totTrib?.vTotTrib ?? {};
  const pTot = trib.totTrib?.pTotTrib ?? {};
  const vTribAprox = [vTot.vTotTribFed, vTot.vTotTribEst, vTot.vTotTribMun];
  const totais = vTribAprox.some((x) => numero(x) > 0)
    ? `Federais: R$ ${vlr(vTot.vTotTribFed)}; Estaduais: R$ ${vlr(vTot.vTotTribEst)}; Municipais: R$ ${vlr(vTot.vTotTribMun)}`
    : `Federais: ${perc(pTot.pTotTribFed)}; Estaduais: ${perc(pTot.pTotTribEst)}; Municipais: ${perc(pTot.pTotTribMun)}`;
  const dCompet = /^(\d{4})-(\d{2})/.exec(texto(dps.dCompet));
  const prestador = pessoa({ ...dps.prest, ...emit, IM: texto(emit.IM) || texto(dps.prest?.IM), fone: texto(emit.fone) || texto(dps.prest?.fone), email: texto(emit.email) || texto(dps.prest?.email), end: endEmit }) ?? pessoa({ xNome: '-' })!;

  return {
    homologacao,
    cancelada: !!opcoes.cancelada,
    substituida: !!opcoes.substituida,
    chave: nn(chave),
    qrCode: chave && url('consultaPublica', homologacao ? '2' : '1') + chave,
    cabecalho: {
      municipio: reticencias(nn([texto(inf.xLocEmi), texto(endEmit.UF) || ufDe(texto(dps.cLocEmi))].filter(Boolean).join(' / ')), 37),
      ambienteGerador: AMBIENTE_GERADOR[texto(inf.ambGer)] ?? '-',
    },
    nfse: {
      numero: nn(texto(inf.nNFSe)),
      competencia: dCompet ? `${dCompet[2]}/${dCompet[1]}` : '-',
      emissao: nn(dataHora(inf.dhProc)),
      numeroDPS: nn(texto(dps.nDPS)),
      serieDPS: nn(texto(dps.serie)),
      emissaoDPS: nn(dataHora(dps.dhEmi)),
      emitente: EMITENTE[texto(dps.tpEmit)] ?? 'Prestador',
      situacao: SITUACAO[texto(inf.cStat)] ?? nn(texto(inf.cStat)),
      finalidade: FINALIDADE[texto(dps.finNFSe ?? ibsDps.finNFSe) || '0'] ?? '-',
    },
    prestador: {
      ...prestador,
      simples: SIMPLES[opSimpNac] ?? '-',
      // Sem regApTribSN o ACBr imprime o primeiro valor do enum; aqui, '-'.
      regimeSN: opSimpNac === '3' ? REGIME_SN[texto(dps.prest?.regTrib?.regApTribSN)] ?? '-' : '-',
    },
    tomador: pessoa(toma),
    destinatario: pessoa(dest),
    destinatarioEhTomador: temPessoa(toma) && indDest !== '1',
    intermediario: pessoa(dps.interm),
    servico: {
      codigo: `${nn(texto(dps.serv?.cServ?.cTribNac))} / ${nn(texto(dps.serv?.cServ?.cTribMun))}`,
      nbs: nn(texto(dps.serv?.cServ?.cNBS)),
      local: cLocPrest ? `${municipio(cLocPrest).toUpperCase()} / ${ufDe(cLocPrest)} / BR` : nn(cPaisPrest),
      descricaoCodigo: reticencias(nn(texto(inf.xTribNac)), 167),
      descricao: reticencias(nn(quebras(dps.serv?.cServ?.xDescServ).replace(/\n{2,}/g, '\n')), 1297),
    },
    municipal: texto(tribMun.tribISSQN) === '4' ? null : {
      tipo: TRIB_ISSQN[texto(tribMun.tribISSQN)] ?? '-',
      incidencia: `${nn(texto(inf.xLocIncid))}${cLocIncid ? ` / ${ufDe(cLocIncid)}` : ''} / BR`,
      regimeEspecial: REGIME_ESPECIAL[texto(dps.prest?.regTrib?.regEspTrib)] ?? '-',
      imunidade: IMUNIDADE[texto(tribMun.tpImunidade)] ?? '-',
      suspensao: SUSPENSAO[texto(susp.tpSusp)] ?? '-',
      processo: nn(texto(susp.nProcesso)),
      beneficio: nn(texto(tribMun.BM?.nBM)),
      calculoBM: vlr(vNFSe.vCalcBM),
      deducoes: vlr(numero(vNFSe.vCalcDR) || numero(v.vDedRed?.vDR)),
      descontoIncond: vlr(v.vDescCondIncond?.vDescIncond),
      bc: vlr(vNFSe.vBC),
      aliquota: perc(vNFSe.pAliqAplic),
      retencao: texto(tribMun.tpRetISSQN) === '1' || !texto(tribMun.tpRetISSQN) ? 'Não Retido' : 'Retido',
      issqn: vlr(vNFSe.vISSQN),
    },
    federal: {
      irrf: vlr(tribFed.vRetIRRF),
      cp: vlr(tribFed.vRetCP),
      csll: vlr(tribFed.vRetCSLL),
      pis: vlr(tribFed.piscofins?.vPis),
      cofins: vlr(tribFed.piscofins?.vCofins),
    },
    ibscbs: {
      cst: `${nn(texto(tribIbs.CST ?? tribIbs.gIBSCBS?.CST))} / ${nn(texto(tribIbs.cClassTrib ?? tribIbs.gIBSCBS?.cClassTrib))}`,
      incidencia: reticencias(
        [texto(ibsDps.cIndOp), cLocIbs, texto(ibs.xLocalidadeIncid) || texto(inf.xLocIncid), cLocIbs && ufDe(cLocIbs)].map(nn).join(' / '), 80),
      // vCalcReeRepRes em produção; vCalcAjusteBCIBSCBS na NT 009.
      exclusoes: vlr(numero(vIbs.vCalcReeRepRes) || numero(vIbs.vCalcAjusteBCIBSCBS)),
      bc: vlr(vIbs.vBC),
      reducao: `${perc(vIbs.uf?.pRedAliqUF)} / ${perc(vIbs.fed?.pRedAliqCBS)}`,
      aliquotaIBS: `${perc(vIbs.uf?.pIBSUF)} / ${perc(vIbs.mun?.pIBSMun)}`,
      efetivaMun: perc(vIbs.mun?.pAliqEfetMun),
      vIBSMun: vlr(tot.gIBS?.gIBSMunTot?.vIBSMun),
      efetivaUF: perc(vIbs.uf?.pAliqEfetUF),
      vIBSUF: vlr(tot.gIBS?.gIBSUFTot?.vIBSUF),
      vIBS: vlr(tot.gIBS?.vIBSTot),
      aliquotaCBS: perc(vIbs.fed?.pCBS),
      efetivaCBS: perc(vIbs.fed?.pAliqEfetCBS),
      vCBS: vlr(tot.gCBS?.vCBS),
    },
    total: {
      servico: vlr(v.vServPrest?.vServ),
      descontoIncond: vlr(v.vDescCondIncond?.vDescIncond),
      descontoCond: vlr(v.vDescCondIncond?.vDescCond),
      retencoes: vlr(vNFSe.vTotalRet),
      liquido: vlr(vNFSe.vLiq),
      ibscbs: vlr(numero(tot.gIBS?.vIBSTot) + numero(tot.gCBS?.vCBS)),
      // Sem IBSCBS na NFS-e, vTotNF não vem: vale o líquido.
      liquidoIbscbs: vlr(numero(tot.vTotNF) || numero(vNFSe.vLiq)),
    },
    // NT 008: ordem fixa, separada por '|', terminando nos totais aproximados.
    informacoes: [
      ['Inf. Cont.:', [quebras(inf.xOutInf), quebras(infoCompl.xInfComp)].filter(Boolean).join(' | ')],
      ['NFS-e Subst.:', texto(dps.subst?.chSubstda)],
      ['Doc. Ref.:', texto(infoCompl.docRef)],
      ['Totais Aproximados dos Tributos cfe. Lei no. 12.741/2012:', totais],
    ].filter(([, x]) => x!.trim()).map(([r, x]) => `${r} ${x!.replace(/\n/g, ' | ')}`).join(' | '),
  };
}

/* ------------------------------ desenho ------------------------------ */

const PAGINA = { largura: 210, altura: 297 };
const MARGEM = 3;
const X0 = MARGEM;
const L = 204;
const COL = L / 4;
const LH = 6.3;
const LINHA_VAZIA = 4.5;
const CINZA = '#F2F2F2';
const VERMELHO = '#ED1C24';
const PT_MM = 0.3528;
const FONTE = 'Helvetica';
// Canhoto: título de 3,5 mm + uma linha de 6,7 mm + 0,5 mm, no pé da página.
const Y_CANHOTO = PAGINA.altura - MARGEM - (3.5 + 6.7 + 0.5);

const mm = (v: number) => v * MM;
// Os desenhos de pdf.ts (QR Code) usam px de 96 dpi.
const px = (v: number) => mm(v) / 0.75;

interface Estilo { tam?: number; negrito?: boolean; alinhamento?: 'left' | 'center'; cor?: string; meio?: number }

/** Folha com os vetores e os textos em posição absoluta. */
function folha() {
  const vetores: NoPdf[] = [];
  const textos: NoPdf[] = [];

  /**
   * TextBox do FPDF com escala: o texto de linhas fixas encolhe até caber na largura.
   * `meio` centraliza na vertical numa caixa dessa altura.
   */
  function texto(x: number, y: number, w: number, conteudo: string, e: Estilo = {}) {
    const s = paraWinAnsi(conteudo);
    let tam = e.tam ?? 7;
    // Helvetica-Bold é ~10% mais larga que a regular que o medidor usa.
    const largura = Math.max(...s.split('\n').map((l) => larguraTexto(l, tam / 0.75, FONTE) * 0.75)) * (e.negrito ? 1.1 : 1);
    // 2% de folga: a medida arredonda, e o pdfmake quebraria a linha que passa por um fio.
    if (largura > mm(w) * 0.98) tam = (tam * mm(w) * 0.98) / largura;
    const linhas = s.split('\n').length;
    const topo = e.meio ? y + (e.meio - linhas * tam * PT_MM) / 2 : y;
    textos.push({
      absolutePosition: { x: mm(x), y: mm(topo) },
      columns: [{
        width: mm(w), text: s, font: FONTE, fontSize: tam, bold: !!e.negrito, alignment: e.alinhamento ?? 'left',
        color: e.cor ?? '#000000', lineHeight: 1, noWrap: linhas === 1, preserveLeadingSpaces: true,
      }],
      columnGap: 0,
    });
  }

  /** Texto que quebra em linhas, cortado em `altura` mm com reticências. */
  function memo(x: number, y: number, w: number, altura: number, conteudo: string, tam = 7) {
    const passo = tam * PT_MM * 1.15;
    let linhas = quebrarTexto(conteudo, px(w), tam / 0.75, FONTE);
    const cabem = Math.max(1, Math.floor(altura / passo));
    if (linhas.length > cabem) linhas = [...linhas.slice(0, cabem - 1), `${linhas[cabem - 1]!.slice(0, -3)}...`];
    textos.push({
      absolutePosition: { x: mm(x), y: mm(y) },
      columns: [{ width: mm(w), text: linhas.join('\n'), font: FONTE, fontSize: tam, lineHeight: 1.15, preserveLeadingSpaces: true }],
      columnGap: 0,
    });
  }

  const sombra = (x: number, y: number, w: number, h: number) =>
    vetores.push({ type: 'rect', x: mm(x), y: mm(y), w: mm(w), h: mm(h), color: CINZA });
  const linha = (x1: number, y1: number, x2: number, y2: number, espessura = 0.5) =>
    vetores.push({ type: 'line', x1: mm(x1), y1: mm(y1), x2: mm(x2), y2: mm(y2), lineWidth: espessura, lineColor: '#000000' });
  const separador = (y: number) => linha(X0, y, X0 + L, y);

  /** Rótulo 6 pt negrito no topo e valor 7 pt logo abaixo (DesenharCampo). */
  function campo(col: number, y: number, cols: number, rotulo: string, conteudo: string, sombreado = false, h = LH) {
    const x = X0 + col * COL;
    if (sombreado) sombra(x, y, cols * COL, h);
    if (rotulo) texto(x + 0.5, y + 0.4, cols * COL - 1, rotulo, { tam: 6, negrito: true });
    if (conteudo) texto(x + 0.5, y + 2.7, cols * COL - 1, conteudo);
  }
  /** Título do bloco na primeira célula da linha, em cinza. */
  function titulo(y: number, conteudo: string, h = LH) {
    sombra(X0, y, COL, h);
    texto(X0 + 0.5, y, COL - 1, conteudo.toUpperCase(), { negrito: true, meio: h });
  }
  /** Título de largura inteira, 3,5 mm (DesenharTituloBloco). */
  function tituloBloco(y: number, conteudo: string) {
    sombra(X0, y, L, 3.5);
    texto(X0, y, L, conteudo.toUpperCase(), { negrito: true, alinhamento: 'center', meio: 3.5 });
  }
  const vazia = (y: number, mensagem: string) =>
    texto(X0, y, L, mensagem, { negrito: true, alinhamento: 'center', meio: LINHA_VAZIA });

  return { vetores, textos, texto, memo, sombra, linha, separador, campo, titulo, tituloBloco, vazia };
}

type Folha = ReturnType<typeof folha>;
type Pessoa = NonNullable<DadosDANFSe['tomador']>;

/** Bloco de pessoa com 3 linhas: tomador e intermediário. Altura em mm. */
function blocoPessoa(f: Folha, y: number, nome: string, p: Pessoa | null, vazio: string): number {
  f.separador(y);
  if (!p) { f.vazia(y, vazio); return LINHA_VAZIA; }
  f.titulo(y, nome);
  f.campo(1, y, 1, 'CNPJ / CPF / NIF', p.documento);
  f.campo(2, y, 1, 'Inscrição Municipal', p.im);
  f.campo(3, y, 1, 'Telefone', p.fone);
  f.campo(0, y + LH, 2, 'Nome / Nome Empresarial', p.nome);
  f.campo(2, y + LH, 1, 'Município / Sigla UF', p.municipio);
  f.campo(3, y + LH, 1, 'Código IBGE / CEP', p.ibgeCep);
  f.campo(0, y + 2 * LH, 2, 'Endereço', p.endereco);
  f.campo(2, y + 2 * LH, 2, 'E-mail', p.email);
  return 3 * LH;
}

export function documentoDANFSe(d: DadosDANFSe): NoPdf {
  const f = folha();
  let y = MARGEM;

  // Cabeçalho
  f.sombra(X0, y, L, 11.6);
  const meioX = X0 + 51.1;
  f.texto(meioX, y + 1, 101.9, 'DANFSe v2.0', { tam: 9, negrito: true, alinhamento: 'center' });
  f.texto(meioX, y + 5, 101.9, 'Documento Auxiliar da NFS-e', { tam: 9, negrito: true, alinhamento: 'center' });
  if (d.homologacao) f.texto(meioX, y + 8.3, 101.9, 'NFS-e SEM VALIDADE JURÍDICA', { tam: 9, negrito: true, alinhamento: 'center', cor: VERMELHO });
  const direitaX = X0 + 153.2;
  f.texto(direitaX, y + 1, 50.8, `Município: ${d.cabecalho.municipio}`, { tam: 8, alinhamento: 'center' });
  f.texto(direitaX, y + 5, 50.8, `Ambiente Gerador: ${d.cabecalho.ambienteGerador}`, { tam: 6, alinhamento: 'center' });
  f.texto(direitaX, y + 8, 50.8, `Tipo de Ambiente: ${d.homologacao ? 'Homologação' : 'Produção'}`, { tam: 6, alinhamento: 'center' });
  const logo = { image: LOGO, fit: [mm(40), mm(8.5)], absolutePosition: { x: mm(4.9), y: mm(4.4) } };
  y += 11.6;

  // Dados da NFS-e
  f.separador(y);
  f.texto(X0 + 0.5, y + 0.4, L - 1, 'CHAVE DE ACESSO DA NFS-e', { negrito: true });
  f.texto(X0 + 0.5, y + 3, 3 * COL - 1, d.chave, { tam: 8 });
  const n = d.nfse;
  const h = 6.7;
  f.campo(0, y + h, 1, 'Número da NFS-e', n.numero, false, h);
  f.campo(1, y + h, 1, 'Competência da NFS-e', n.competencia, false, h);
  f.campo(2, y + h, 1, 'Data e Hora da emissão da NFS-e', n.emissao, false, h);
  f.campo(0, y + 2 * h, 1, 'Número da DPS', n.numeroDPS, false, h);
  f.campo(1, y + 2 * h, 1, 'Série da DPS', n.serieDPS, false, h);
  f.campo(2, y + 2 * h, 1, 'Data e Hora da emissão da DPS', n.emissaoDPS, false, h);
  f.campo(0, y + 3 * h, 1, 'Emitente da NFS-e', n.emitente, true, h);
  f.campo(1, y + 3 * h, 1, 'Situação da NFS-e', n.situacao, false, h);
  f.campo(2, y + 3 * h, 1, 'Finalidade', n.finalidade, false, h);
  if (d.qrCode) {
    f.vetores.push(...qrCode(px(X0 + 3 * COL + 18.75), px(y + 1.2), px(15.2), px(15.2), d.qrCode));
    f.texto(X0 + 3 * COL, y + 17.2, COL, [
      'A autenticidade desta NFS-e pode ser verificada',
      'pela leitura deste código QR ou pela consulta da',
      'chave de acesso no portal nacional da NFS-e',
    ].join('\n'), { tam: 6, alinhamento: 'center' });
  }
  y += 4 * h;

  // Prestador
  const p = d.prestador;
  f.separador(y);
  f.titulo(y, 'Prestador / Fornecedor');
  f.campo(1, y, 1, 'CNPJ / CPF / NIF', p.documento);
  f.campo(2, y, 1, 'Inscrição Municipal', p.im);
  f.campo(3, y, 1, 'Telefone', p.fone);
  f.campo(0, y + LH, 2, 'Nome / Nome Empresarial', p.nome);
  f.campo(2, y + LH, 1, 'Município / Sigla UF', p.municipio);
  f.campo(3, y + LH, 1, 'Código IBGE / CEP', p.ibgeCep);
  f.campo(0, y + 2 * LH, 2, 'Endereço', p.endereco);
  f.campo(2, y + 2 * LH, 2, 'E-mail', p.email);
  f.campo(0, y + 3 * LH, 2, 'Simples Nacional na Data de Competência', p.simples);
  f.campo(2, y + 3 * LH, 2, 'Regime de Apuração Tributária pelo SN', p.regimeSN);
  y += 4 * LH;

  y += blocoPessoa(f, y, 'Tomador / Adquirente', d.tomador, 'TOMADOR / ADQUIRENTE DA OPERAÇÃO NÃO IDENTIFICADO NA NFS-e');

  // Destinatário: sem telefone de inscrição municipal, telefone em 2 colunas.
  f.separador(y);
  const dest = d.destinatario;
  if (dest) {
    f.titulo(y, 'Destinatário da Operação');
    f.campo(1, y, 1, 'CNPJ / CPF / NIF', dest.documento);
    f.campo(2, y, 2, 'Telefone', dest.fone);
    f.campo(0, y + LH, 2, 'Nome / Nome Empresarial', dest.nome);
    f.campo(2, y + LH, 1, 'Município / Sigla UF', dest.municipio);
    f.campo(3, y + LH, 1, 'Código IBGE / CEP', dest.ibgeCep);
    f.campo(0, y + 2 * LH, 2, 'Endereço', dest.endereco);
    f.campo(2, y + 2 * LH, 2, 'E-mail', dest.email);
    y += 3 * LH;
  } else {
    f.vazia(y, d.destinatarioEhTomador
      ? 'O DESTINATÁRIO É O PRÓPRIO TOMADOR / ADQUIRENTE DA OPERAÇÃO'
      : 'DESTINATÁRIO DA OPERAÇÃO NÃO IDENTIFICADO NA NFS-e');
    y += LINHA_VAZIA;
  }

  y += blocoPessoa(f, y, 'Intermediário da Operação', d.intermediario, 'INTERMEDIÁRIO DA OPERAÇÃO NÃO IDENTIFICADO NA NFS-e');

  // Serviço prestado: a descrição faz o bloco crescer.
  const s = d.servico;
  const passo = 7 * PT_MM * 1.15;
  const alturaDescricao = quebrarTexto(s.descricao, px(L - 1), 7 / 0.75, FONTE).length * passo;
  // Para caber numa página, o serviço cresce até deixar 10 mm às informações complementares.
  const depois = (d.municipal ? 4 * LH : LINHA_VAZIA) + 2 * LH + 4 * LH + 2 * h + 10;
  const hServico = Math.min(Math.max(2 * LH + 14, alturaDescricao + 2 * LH + 3), Y_CANHOTO - y - depois);
  f.separador(y);
  f.titulo(y, 'Serviço Prestado');
  f.campo(1, y, 1, 'Código de Tributação Nacional / Municipal', s.codigo);
  f.campo(2, y, 1, 'Código da NBS', s.nbs);
  f.campo(3, y, 1, 'Local da Prestação / Sigla UF / País', s.local);
  f.texto(X0 + 0.5, y + LH + 0.4, L - 1, s.descricaoCodigo);
  f.texto(X0 + 0.5, y + 2 * LH + 0.4, L - 1, 'Descrição do Serviço', { tam: 6, negrito: true });
  f.memo(X0 + 0.5, y + 2 * LH + 2.5, L - 1, hServico - 2 * LH - 3, s.descricao);
  y += hServico;

  // Tributação municipal
  f.separador(y);
  const m = d.municipal;
  if (!m) {
    f.vazia(y, 'TRIBUTAÇÃO MUNICIPAL (ISSQN) - OPERAÇÃO NÃO SUJEITA AO ISSQN');
    y += LINHA_VAZIA;
  } else {
    f.titulo(y, 'Tributação Municipal (ISSQN)');
    f.campo(1, y, 1, 'Tipo de Tributação do ISSQN', m.tipo);
    f.campo(2, y, 2, 'Município / Sigla UF / País da Incidência do ISSQN', m.incidencia);
    f.campo(0, y + LH, 1, 'Regime Especial de Tributação do ISSQN', m.regimeEspecial);
    f.campo(1, y + LH, 1, 'Tipo de Imunidade do ISSQN', m.imunidade);
    f.campo(2, y + LH, 1, 'Suspensão da Exigibilidade do ISSQN', m.suspensao);
    f.campo(3, y + LH, 1, 'Número Processo Suspensão', m.processo);
    f.campo(0, y + 2 * LH, 1, 'Benefício Municipal', m.beneficio);
    f.campo(1, y + 2 * LH, 1, 'Cálculo do BM', m.calculoBM);
    f.campo(2, y + 2 * LH, 1, 'Total Deduções / Reduções', m.deducoes);
    f.campo(3, y + 2 * LH, 1, 'Desconto Incondicionado', m.descontoIncond);
    f.campo(0, y + 3 * LH, 1, 'BC ISSQN', m.bc);
    f.campo(1, y + 3 * LH, 1, 'Alíquota Aplicada', m.aliquota);
    f.campo(2, y + 3 * LH, 1, 'Retenção do ISSQN', m.retencao);
    f.campo(3, y + 3 * LH, 1, 'ISSQN Apurado', m.issqn);
    y += 4 * LH;
  }

  // Tributação federal
  const fe = d.federal;
  f.separador(y);
  f.titulo(y, 'Tributação Federal (Exceto CBS)');
  f.campo(1, y, 1, 'IRRF', fe.irrf);
  f.campo(2, y, 1, 'Contribuição Previdenciária - Retida', fe.cp);
  f.campo(3, y, 1, 'Contribuições Sociais - Retidas', fe.csll);
  f.campo(1, y + LH, 1, 'PIS - Débito Apuração Própria', fe.pis);
  f.campo(2, y + LH, 1, 'COFINS - Débito Apuração Própria', fe.cofins);
  f.campo(3, y + LH, 1, 'Descrição Contrib. Sociais - Retidas', '-');
  y += 2 * LH;

  // IBS / CBS
  const ib = d.ibscbs;
  f.separador(y);
  f.titulo(y, 'Tributação IBS / CBS');
  f.campo(1, y, 1, 'CST / cClassTrib', ib.cst);
  f.campo(2, y, 2, 'Indicador de Operação / Código IBGE Incidência / Município Incidência / Sigla UF', ib.incidencia);
  f.campo(0, y + LH, 1, 'Exclusões e Reduções da Base de Cálculo', ib.exclusoes);
  f.campo(1, y + LH, 1, 'Base de Cálculo Após Exclusões e Reduções', ib.bc);
  f.campo(2, y + LH, 1, 'Red. Alíquota IBS / Red. Alíquota CBS', ib.reducao);
  f.campo(3, y + LH, 1, 'Alíquota - IBS UF / IBS Mun', ib.aliquotaIBS);
  f.campo(0, y + 2 * LH, 1, 'Alíq. Efetiva Municipal - IBS', ib.efetivaMun);
  f.campo(1, y + 2 * LH, 1, 'Valor Apurado Municipal - IBS', ib.vIBSMun);
  f.campo(2, y + 2 * LH, 1, 'Alíq. Efetiva Estadual - IBS', ib.efetivaUF);
  f.campo(3, y + 2 * LH, 1, 'Valor Apurado Estadual - IBS', ib.vIBSUF);
  f.campo(0, y + 3 * LH, 1, 'Valor Total Apurado - IBS', ib.vIBS);
  f.campo(1, y + 3 * LH, 1, 'Alíquota - CBS', ib.aliquotaCBS);
  f.campo(2, y + 3 * LH, 1, 'Alíquota Efetiva - CBS', ib.efetivaCBS);
  f.campo(3, y + 3 * LH, 1, 'Valor Total Apurado - CBS', ib.vCBS);
  y += 4 * LH;

  // Valor total
  const t = d.total;
  f.separador(y);
  f.titulo(y, 'Valor Total da NFS-e', h);
  f.campo(1, y, 1, 'Valor da Operação / Serviço', t.servico, false, h);
  f.campo(2, y, 1, 'Desconto Incondicionado', t.descontoIncond, false, h);
  f.campo(3, y, 1, 'Desconto Condicionado', t.descontoCond, false, h);
  f.campo(0, y + h, 1, 'Total das Retenções (ISSQN / Federais)', t.retencoes, false, h);
  f.campo(1, y + h, 1, 'Valor Líquido da NFS-e', t.liquido, false, h);
  f.campo(2, y + h, 1, 'Total do IBS / CBS', t.ibscbs, false, h);
  f.campo(3, y + h, 1, 'Valor Líquido da NFS-e + IBS / CBS', t.liquidoIbscbs, true, h);
  y += 2 * h;

  // Canhoto no pé da página; as informações complementares ocupam o que sobra.
  const yCanhoto = Y_CANHOTO;
  f.separador(y);
  f.tituloBloco(y, 'Informações Complementares');
  f.separador(y + 3.5);
  f.memo(X0 + 0.8, y + 4.1, L - 1.6, yCanhoto - y - 4.6, d.informacoes);

  f.separador(yCanhoto);
  f.tituloBloco(yCanhoto, 'Canhoto');
  const yc = yCanhoto + 3.5;
  f.vetores.push({ type: 'rect', x: mm(X0), y: mm(yc), w: mm(L), h: mm(h), lineWidth: 0.5, lineColor: '#000000' });
  f.linha(X0 + COL, yc, X0 + COL, yc + h);
  f.linha(X0 + 3 * COL, yc, X0 + 3 * COL, yc + h);
  f.campo(0, yc, 1, 'Data Cientificação', '', false, h);
  f.campo(1, yc, 2, 'Identificação e Assinatura', '', false, h);
  f.campo(3, yc, 1, 'Nº NFS-e / Chave NFS-e', `${d.nfse.numero}\n${d.chave}`, false, h);

  // Borda da página, 1 pt (NT 008, 2.2.3).
  f.vetores.push({ type: 'rect', x: mm(MARGEM), y: mm(MARGEM), w: mm(PAGINA.largura - 2 * MARGEM), h: mm(PAGINA.altura - 2 * MARGEM), lineWidth: 1, lineColor: '#000000' });

  const marca = d.cancelada ? 'CANCELADA' : d.substituida ? 'SUBSTITUÍDA' : '';
  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [0, 0, 0, 0],
    content: [
      { canvas: f.vetores, absolutePosition: { x: 0, y: 0 } },
      logo,
      // Marca d'água sob o texto, cinza 35% (NT 008, 2.5).
      marca && {
        text: paraWinAnsi(marca), font: FONTE, fontSize: 50, bold: true, color: '#A6A6A6', alignment: 'center',
        absolutePosition: { x: 0, y: mm(PAGINA.altura / 2 - 9) },
      },
      ...f.textos,
    ].filter(Boolean),
  };
}

/** DANFSe em PDF a partir do XML da NFS-e (`<NFSe>` como a Sefin devolve). */
export function gerarDANFSe(xml: string, opcoes: OpcoesDANFSe = {}): Promise<Buffer> {
  return naThread(import.meta.url, 'desenharDANFSe', [xml, opcoes]);
}

/** O mesmo que `gerarDANFSe`, na thread atual. É o que a worker thread roda. */
export function desenharDANFSe(xml: string, opcoes: OpcoesDANFSe = {}): Promise<Buffer> {
  return gerarPdf(documentoDANFSe(montarDados(xml, opcoes)));
}
