// Autorização do CT-e Simplificado: CTeRecepcaoSimpV4, um CT-e por envio, gzip + base64; o documento final é o cteSimpProc.
import { gzipSync } from 'node:zlib';
import { assinar } from '../../comum/assinar.ts';
import type { Certificado } from '../../comum/certificado.ts';
import { ErroDFe } from '../../comum/erros.ts';
import { autorizadorDaChave, urlServico } from '../../comum/servicos.ts';
import { chamar } from '../../comum/soap.ts';
import { lerTag } from '../../comum/xml.ts';
import { chaveValida, cnpjValido, cpfValido, municipioValido } from '../../comum/validadores.ts';
import type { Autorizacao, ConfigEnvio } from '../autorizar.ts';
import type { Documento } from '../tipos.ts';
import { adicionarQRCode, chaveDoXML } from '../qrcode.ts';
import { gerarCTeSimp } from './gerar.ts';
import type { CTeSimp } from './model.ts';
import { validarCTeSimp } from './xsd.ts';

const LIMITE_BYTES = 500 * 1024;

/**
 * Gera, assina, envia e lê o retorno. Rejeição volta como resultado, não como exceção.
 * Recebe também o XML já assinado, com QR Code, e o envia como está (mesma chave e mesmo cCT).
 * Só aceita o `<CTeSimp>` de modelo 57. `xmlProc` é o `cteSimpProc`.
 */
export async function autorizarSimp(cte: CTeSimp | string, cfg: ConfigEnvio): Promise<Autorizacao> {
  if (typeof cte === 'string') exigirSimp(cte);
  const xmlAssinado = typeof cte === 'string' ? cte : gerarAssinadoSimp(cte, cfg.cert);
  const tpAmb = lerTag(xmlAssinado, 'tpAmb') === '1' ? '1' : '2';
  const chave = chaveDoXML(xmlAssinado);
  const svc = ['7', '8'].includes(chave[34]!);

  if (cfg.validarXSD) {
    const erros = await validarCTeSimp(xmlAssinado);
    if (erros.length) throw new ErroDFe('validacao', `CT-e Simplificado inválido no XSD:\n${erros.join('\n')}`);
  }

  const corpo = gzipSync(Buffer.from(xmlAssinado, 'utf8')).toString('base64');
  if (corpo.length > LIMITE_BYTES) throw new ErroDFe('validacao', `Mensagem com ${corpo.length} bytes passa do limite de ${LIMITE_BYTES}`);

  // Antes do envio: um aviso que lance não pode perder uma autorização já enviada.
  const avisos = typeof cte === 'string' ? [] : verificarSimp(cte);
  cfg.antesDeEnviar?.(xmlAssinado);
  const xmlRetorno = await chamar({
    doc: 'cte',
    url: urlServico('CTe', autorizadorDaChave(chave, svc), tpAmb, 'CTeRecepcaoSimp'),
    servico: 'CTeRecepcaoSimpV4',
    acao: 'cteRecepcaoSimp',
    corpo,
    cert: cfg.cert,
    timeoutMs: cfg.timeoutMs,
  });

  return lerRetornoSimp(xmlRetorno, xmlAssinado, avisos);
}

/** Recusa, antes de qualquer envio, o que não é `<CTeSimp>` de modelo 57. */
function exigirSimp(xml: string): void {
  if (!xml.trimStart().startsWith('<CTeSimp ')) throw new ErroDFe('validacao', 'Só o CT-e Simplificado (raiz <CTeSimp>) vai por esta função');
  const chave = chaveDoXML(xml);
  if (chave.slice(20, 22) !== '57') throw new ErroDFe('validacao', `Chave não é de CT-e modelo 57: modelo ${chave.slice(20, 22)}`);
}

/** CT-e Simplificado assinado e com QR Code (`sign` no tpEmis 2 e 4), pronto para transmitir. */
export function gerarAssinadoSimp(cte: CTeSimp, cert: Certificado): string {
  return adicionarQRCode(assinar(gerarCTeSimp(cte), 'infCte', cert), cert);
}

/** Lê o retCTeSimp e monta o cteSimpProc quando autorizado. */
export function lerRetornoSimp(xmlRetorno: string, xmlAssinado: string, avisos: string[] = []): Autorizacao {
  const protCTe = xmlRetorno.match(/<protCTe[\s>][\s\S]*<\/protCTe>/)?.[0];
  const fonte = protCTe ?? xmlRetorno;
  const cStat = Number(lerTag(fonte, 'cStat'));
  const autorizado = !!protCTe && (cStat === 100 || cStat === 150);
  return {
    autorizado,
    cStat,
    xMotivo: lerTag(fonte, 'xMotivo') ?? '',
    nProt: protCTe && lerTag(protCTe, 'nProt'),
    chave: chaveDoXML(xmlAssinado),
    xmlAssinado,
    xmlProc: autorizado
      ? `<cteSimpProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">${xmlAssinado}${protCTe}</cteSimpProc>`
      : undefined,
    xmlRetorno,
    avisos,
  };
}

/** Avisos sobre o CT-e Simplificado, sem bloquear o envio. A IE não é conferida. */
export function verificarSimp(cte: CTeSimp): string[] {
  const avisos: string[] = [];
  const mun = (campo: string, v: string | undefined, uf?: string) =>
    v && uf !== 'EX' && !municipioValido(v) && avisos.push(`${campo} inválido: ${v}`);
  const ch = (campo: string, v: string | undefined) => v && !chaveValida(v) && avisos.push(`${campo} inválida: ${v}`);
  const doc = (campo: string, d: Documento | undefined) => {
    if (d?.CNPJ && !cnpjValido(d.CNPJ)) avisos.push(`${campo}/CNPJ inválido: ${d.CNPJ}`);
    if (d?.CPF && !cpfValido(d.CPF)) avisos.push(`${campo}/CPF inválido: ${d.CPF}`);
  };
  const { ide, emit, toma } = cte;
  mun('ide/cMunEnv', ide.cMunEnv);
  mun('emit/enderEmit/cMun', emit.enderEmit.cMun, emit.enderEmit.UF);
  doc('emit', emit);
  // Tomador estrangeiro vai com CNPJ zerado.
  const exterior = !!toma.enderToma.cPais && toma.enderToma.cPais !== '1058';
  if (!exterior) {
    mun('toma/enderToma/cMun', toma.enderToma.cMun, toma.enderToma.UF);
    doc('toma', toma);
  }
  cte.det.forEach((d, i) => {
    mun(`det[${i}]/cMunIni`, d.cMunIni);
    mun(`det[${i}]/cMunFim`, d.cMunFim);
    if ('infNFe' in d.docs) d.docs.infNFe.forEach((n, j) => ch(`det[${i}]/infNFe[${j}]/chNFe`, n.chNFe));
    else {
      d.docs.infDocAnt.forEach((a, j) => {
        ch(`det[${i}]/infDocAnt[${j}]/chCTe`, a.chCTe);
        a.infNFeTranspParcial?.forEach((c, k) => ch(`det[${i}]/infDocAnt[${j}]/infNFeTranspParcial[${k}]`, c));
      });
    }
  });
  ch('infCteSub/chCte', cte.infCteSub?.chCte);
  cte.autXML?.forEach((a, i) => doc(`autXML[${i}]`, a));
  doc('infRespTec', cte.infRespTec && { CNPJ: cte.infRespTec.CNPJ });
  return avisos;
}
