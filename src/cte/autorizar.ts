import { gzipSync } from 'node:zlib';
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { autorizadorDaChave, urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { lerTag } from '../comum/xml.ts';
import { verificar } from './avisos.ts';
import { gerarCTe } from './gerar.ts';
import type { CTe } from './model.ts';
import { adicionarQRCode, chaveDoXML } from './qrcode.ts';
import { validarCTe } from './xsd.ts';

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
  /** CT-e assinado, com QR Code, como foi enviado. */
  xmlAssinado: string;
  /** cteProc: o CT-e assinado mais o protCTe, só quando autorizado. */
  xmlProc?: string;
  /** retCTe como veio da SEFAZ. */
  xmlRetorno: string;
  /** Problemas que não impedem o envio, como CNPJ, município ou chave com dígito errado. */
  avisos: string[];
}

/**
 * Gera, assina, envia e lê o retorno. Rejeição volta como resultado, não como exceção.
 * Recebe também o XML já assinado, com QR Code, e o envia como está (mesma chave e mesmo cCT): é o que a
 * contingência offline e o reenvio depois de `tempo`/`conexao` usam. Só aceita o `<CTe>` de modelo 57.
 */
export async function autorizar(cte: CTe | string, cfg: ConfigEnvio): Promise<Autorizacao> {
  if (typeof cte === 'string') exigirModelo57(cte);
  const xmlAssinado = typeof cte === 'string' ? cte : gerarAssinado(cte, cfg.cert);
  const tpAmb = lerTag(xmlAssinado, 'tpAmb') === '1' ? '1' : '2';
  const chave = chaveDoXML(xmlAssinado);
  const svc = ['7', '8'].includes(chave[34]!);

  if (cfg.validarXSD) {
    const erros = await validarCTe(xmlAssinado);
    if (erros.length) throw new ErroDFe('validacao', `CT-e inválido no XSD:\n${erros.join('\n')}`);
  }

  // Na 4.00 o envio é síncrono e vai compactado.
  const corpo = gzipSync(Buffer.from(xmlAssinado, 'utf8')).toString('base64');
  if (corpo.length > LIMITE_BYTES) throw new ErroDFe('validacao', `Mensagem com ${corpo.length} bytes passa do limite de ${LIMITE_BYTES}`);

  // Antes do envio: um aviso que lance não pode perder uma autorização já enviada.
  const avisos = typeof cte === 'string' ? [] : verificar(cte);
  cfg.antesDeEnviar?.(xmlAssinado);
  const xmlRetorno = await chamar({
    doc: 'cte',
    url: urlServico('CTe', autorizadorDaChave(chave, svc), tpAmb, 'CTeRecepcaoSinc'),
    servico: 'CTeRecepcaoSincV4',
    acao: 'cteRecepcao',
    corpo,
    cert: cfg.cert,
    timeoutMs: cfg.timeoutMs,
  });

  return lerRetorno(xmlRetorno, xmlAssinado, avisos);
}

/** Recusa, antes de qualquer envio, o que não é `<CTe>` de modelo 57 (CT-e OS, Simplificado ou outro documento). */
function exigirModelo57(xml: string): void {
  if (!/^\s*(<\?xml[^>]*\?>\s*)?<CTe /.test(xml)) throw new ErroDFe('validacao', 'Só o CT-e modelo 57 (raiz <CTe>) vai por esta função');
  const chave = chaveDoXML(xml);
  if (chave.slice(20, 22) !== '57') throw new ErroDFe('validacao', `Chave não é de CT-e modelo 57: modelo ${chave.slice(20, 22)}`);
}

/** CT-e assinado e com QR Code, pronto para imprimir e transmitir. */
export function gerarAssinado(cte: CTe, cert: Certificado): string {
  return adicionarQRCode(assinar(gerarCTe(cte), 'infCte', cert), cert);
}

/** Lê o retCTe e monta o cteProc quando autorizado. */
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
      ? `<cteProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">${xmlAssinado}${protCTe}</cteProc>`
      : undefined,
    xmlRetorno,
    avisos,
  };
}
