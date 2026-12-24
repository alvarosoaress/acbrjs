import { gzipSync } from 'node:zlib';
import { assinar } from '../../comum/assinar.ts';
import { verificar } from './avisos.ts';
import type { Certificado } from '../../comum/certificado.ts';
import { gerarCTeOS } from './gerar.ts';
import type { CTeOS } from './model.ts';
import { adicionarQRCode, chaveDoXML } from '../qrcode.ts';
import { autorizadorDaChave, urlServico } from '../../comum/servicos.ts';
import { chamar } from '../../comum/soap.ts';
import { lerTag } from '../../comum/xml.ts';
import { validarCTeOS } from './xsd.ts';
import { ErroDFe } from '../../comum/erros.ts';

const LIMITE_BYTES = 500 * 1024;

export interface ConfigEnvio {
  cert: Certificado;
  /** Valida no XSD antes de enviar e lança erro com a lista de problemas. */
  validarXSD?: boolean;
  timeoutMs?: number;
  /** Chamado com o XML final logo antes do envio: daqui em diante ele pode ter chegado à SEFAZ. */
  antesDeEnviar?: (xmlAssinado: string) => void;
}

export interface Autorizacao {
  /** cStat do protocolo 100 (autorizado) ou 150 (autorizado fora de prazo). */
  autorizado: boolean;
  /** cStat do protocolo; sem protocolo, o do retorno. */
  cStat: number;
  xMotivo: string;
  nProt?: string;
  chave: string;
  /** CT-e OS assinado, com QR Code, como foi enviado. */
  xmlAssinado: string;
  /** cteOSProc: o CT-e OS assinado mais o protCTe, só quando autorizado. */
  xmlProc?: string;
  /** retCTeOS como veio da SEFAZ. */
  xmlRetorno: string;
  /** Problemas que não impedem o envio, como CNPJ, município ou chave com dígito errado. */
  avisos: string[];
}

function exigirModelo67(xml: string): void {
  if (!/^\s*(<\?xml[^>]*\?>\s*)?<CTeOS /.test(xml)) throw new ErroDFe('validacao', 'Só o CT-e OS (raiz <CTeOS>) vai por esta função');
  const chave = chaveDoXML(xml);
  if (chave.slice(20, 22) !== '67') throw new ErroDFe('validacao', `Chave não é de CT-e OS (modelo 67): modelo ${chave.slice(20, 22)}`);
}

/**
 * Gera, assina, envia e lê o retorno. Rejeição volta como resultado, não como exceção.
 * Recebe também o XML já assinado, com QR Code: na contingência offline o CT-e é gerado e impresso antes
 * e transmitido depois com a mesma chave. O tpEmis 7/8 vai ao SVC.
 */
export async function autorizar(cte: CTeOS | string, cfg: ConfigEnvio): Promise<Autorizacao> {
  if (typeof cte === 'string') exigirModelo67(cte);
  const xmlAssinado = typeof cte === 'string' ? cte : gerarAssinado(cte, cfg.cert);
  const tpAmb = lerTag(xmlAssinado, 'tpAmb') === '1' ? '1' : '2';
  const chave = chaveDoXML(xmlAssinado);
  const svc = ['7', '8'].includes(chave[34]!);

  if (cfg.validarXSD) {
    const erros = await validarCTeOS(xmlAssinado);
    if (erros.length) throw new ErroDFe('validacao', `CT-e OS inválido no XSD:\n${erros.join('\n')}`);
  }

  // Na 4.00 o envio é síncrono e vai compactado.
  const corpo = gzipSync(Buffer.from(xmlAssinado, 'utf8')).toString('base64');
  if (corpo.length > LIMITE_BYTES) throw new ErroDFe('validacao', `Mensagem com ${corpo.length} bytes passa do limite de ${LIMITE_BYTES}`);

  // Antes do envio: um aviso que lance não pode perder uma autorização já enviada.
  const avisos = typeof cte === 'string' ? [] : verificar(cte);
  cfg.antesDeEnviar?.(xmlAssinado);
  const xmlRetorno = await chamar({
    doc: 'cte',
    url: urlServico('CTeOS', autorizadorDaChave(chave, svc), tpAmb, 'CTeRecepcaoOS'),
    servico: 'CTeRecepcaoOSV4',
    acao: 'cteRecepcaoOS',
    corpo,
    cert: cfg.cert,
    timeoutMs: cfg.timeoutMs,
  });

  return lerRetorno(xmlRetorno, xmlAssinado, avisos);
}

/** CT-e OS assinado e com QR Code, pronto para imprimir e transmitir. */
export function gerarAssinado(cte: CTeOS, cert: Certificado): string {
  return adicionarQRCode(assinar(gerarCTeOS(cte), 'infCte', cert), cert);
}

/** Lê o retCTeOS e monta o cteOSProc quando autorizado. */
export function lerRetorno(xmlRetorno: string, xmlAssinado: string, avisos: string[] = []): Autorizacao {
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
      ? `<cteOSProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">${xmlAssinado}${protCTe}</cteOSProc>`
      : undefined,
    xmlRetorno,
    avisos,
  };
}
