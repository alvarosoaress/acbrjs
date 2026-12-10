import { gzipSync } from 'node:zlib';
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { ufDoCodigo } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';
import { chaveDoXML, gerarBPeTM } from './gerar.ts';
import type { BPeTM } from './model.ts';
import { validarBPeTM } from './xsd.ts';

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
  /** BP-e TM assinado, como foi enviado. */
  xmlAssinado: string;
  /** bpeTMProc: o BP-e TM assinado mais o protBPe, só quando autorizado. */
  xmlProc?: string;
  /** retBPe como veio da SEFAZ. */
  xmlRetorno: string;
  /** O ACBr não tem alertas próprios do TM para portar: fica vazio. */
  avisos: string[];
}

/**
 * Gera, assina, envia e lê o retorno. Rejeição volta como resultado, não como exceção.
 * Recebe também o XML já assinado: na contingência offline o BP-e é gerado e impresso antes
 * e transmitido depois com a mesma chave.
 */
export async function autorizarTM(bpe: BPeTM | string, cfg: ConfigEnvio): Promise<Autorizacao> {
  const xmlAssinado = typeof bpe === 'string' ? bpe : assinar(gerarBPeTM(bpe), 'infBPe', cfg.cert);
  const tpAmb = lerTag(xmlAssinado, 'tpAmb') === '1' ? '1' : '2';
  const cUF = Number(chaveDoXML(xmlAssinado).slice(0, 2));

  if (cfg.validarXSD) {
    const erros = await validarBPeTM(xmlAssinado);
    if (erros.length) throw new ErroDFe('validacao', `BP-e TM inválido no XSD:\n${erros.join('\n')}`);
  }

  // Envio síncrono de 1 BP-e, compactado como no CT-e 4.00.
  const corpo = gzipSync(Buffer.from(xmlAssinado, 'utf8')).toString('base64');
  if (corpo.length > LIMITE_BYTES) throw new ErroDFe('validacao', `Mensagem com ${corpo.length} bytes passa do limite de ${LIMITE_BYTES}`);

  cfg.antesDeEnviar?.(xmlAssinado);
  const xmlRetorno = await chamar({
    doc: 'bpe',
    url: urlServico('BPeTM', ufDoCodigo(cUF), tpAmb, 'BPeRecepcaoTM', '1.00'),
    servico: 'BPeRecepcaoTM',
    acao: 'bpeRecepcaoTM',
    corpo,
    cert: cfg.cert,
    timeoutMs: cfg.timeoutMs,
  });

  return lerRetorno(xmlRetorno, xmlAssinado);
}

/** Lê o retBPe e monta o bpeTMProc quando autorizado. */
export function lerRetorno(xmlRetorno: string, xmlAssinado: string): Autorizacao {
  const protBPe = xmlRetorno.match(/<protBPe[\s>][\s\S]*<\/protBPe>/)?.[0];
  const fonte = protBPe ?? xmlRetorno;
  const cStat = Number(lerTag(fonte, 'cStat'));
  const autorizado = !!protBPe && (cStat === 100 || cStat === 150);
  return {
    autorizado,
    cStat,
    xMotivo: lerTag(fonte, 'xMotivo') ?? '',
    nProt: protBPe && lerTag(protBPe, 'nProt'),
    chave: chaveDoXML(xmlAssinado),
    xmlAssinado,
    xmlProc: autorizado
      ? `<bpeTMProc xmlns="http://www.portalfiscal.inf.br/bpe" versao="1.00">${xmlAssinado}${protBPe}</bpeTMProc>`
      : undefined,
    xmlRetorno,
    avisos: [],
  };
}
