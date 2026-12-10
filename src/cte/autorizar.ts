import { gzipSync } from 'node:zlib';
import { assinar } from '../comum/assinar.ts';
import { verificar } from './avisos.ts';
import type { Certificado } from '../comum/certificado.ts';
import { gerarCTeOS } from './gerar.ts';
import type { CTeOS } from './model.ts';
import { adicionarQRCode, chaveDoXML } from './qrcode.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { ufDoCodigo } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';
import { validarCTeOS } from './xsd.ts';
import { ErroDFe } from '../comum/erros.ts';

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

/** Gera, assina, envia e lê o retorno. Rejeição volta como resultado, não como exceção. */
export async function autorizar(cte: CTeOS, cfg: ConfigEnvio): Promise<Autorizacao> {
  const { cUF, tpAmb } = cte.ide;
  const xmlAssinado = adicionarQRCode(assinar(gerarCTeOS(cte), 'infCte', cfg.cert));

  if (cfg.validarXSD) {
    const erros = await validarCTeOS(xmlAssinado);
    if (erros.length) throw new ErroDFe('validacao', `CT-e OS inválido no XSD:\n${erros.join('\n')}`);
  }

  // Na 4.00 o envio é síncrono e vai compactado.
  const corpo = gzipSync(Buffer.from(xmlAssinado, 'utf8')).toString('base64');
  if (corpo.length > LIMITE_BYTES) throw new ErroDFe('validacao', `Mensagem com ${corpo.length} bytes passa do limite de ${LIMITE_BYTES}`);

  cfg.antesDeEnviar?.(xmlAssinado);
  const xmlRetorno = await chamar({
    doc: 'cte',
    url: urlServico('CTeOS', ufDoCodigo(cUF), tpAmb, 'CTeRecepcaoOS'),
    servico: 'CTeRecepcaoOSV4',
    acao: 'cteRecepcaoOS',
    corpo,
    cert: cfg.cert,
    timeoutMs: cfg.timeoutMs,
  });

  return lerRetorno(xmlRetorno, xmlAssinado, verificar(cte));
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
