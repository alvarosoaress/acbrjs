import { setTimeout as esperar } from 'node:timers/promises';
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { autorizadorDaChave, urlServico, type Autorizador } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { lerTag } from '../comum/xml.ts';
import { verificar } from './avisos.ts';
import { NS } from './evento.ts';
import { chaveDoXML, gerarNFe } from './gerar.ts';
import type { NFe } from './model.ts';
import { validarNFe } from './xsd.ts';

const LIMITE_BYTES = 500 * 1024;

export interface ConfigEnvio {
  cert: Certificado;
  /** Valida no XSD antes de enviar e lança erro com a lista de problemas. */
  validarXSD?: boolean;
  timeoutMs?: number;
  /** Chamado com o XML final logo antes do envio: daqui em diante ele pode ter chegado à SEFAZ. */
  antesDeEnviar?: (xmlAssinado: string) => void;
  /** Consultas do recibo enquanto vier 105 (lote em processamento). Padrão 5. */
  tentativas?: number;
  /** Espera antes de cada consulta do recibo, em ms. Mínimo e padrão 1000. */
  intervaloMs?: number;
}

export interface Autorizacao {
  /** cStat do protocolo 100 (autorizado), 120 (autorizado com alerta) ou 150 (autorizado fora de prazo). */
  autorizado: boolean;
  /** cStat do protocolo; sem protocolo, o do retorno. */
  cStat: number;
  xMotivo: string;
  nProt?: string;
  chave: string;
  /** Recibo do lote, quando a SEFAZ respondeu 103 (envio assíncrono). */
  nRec?: string;
  /** NF-e assinada, como foi enviada. */
  xmlAssinado: string;
  /** nfeProc: a NF-e assinada mais o protNFe, só quando autorizada. */
  xmlProc?: string;
  /** retEnviNFe ou retConsReciNFe como veio da SEFAZ. */
  xmlRetorno: string;
  /** Problemas que não impedem o envio, como CNPJ, município ou chave com dígito errado. */
  avisos: string[];
}

/** Lote de uma nota, síncrono. A nota entra como texto: reformatar quebra a assinatura. */
export const gerarEnviNFe = (xmlAssinado: string, idLote: number | string = Date.now()): string =>
  `<enviNFe xmlns="${NS}" versao="4.00"><idLote>${idLote}</idLote><indSinc>1</indSinc>${xmlAssinado}</enviNFe>`;

/**
 * Gera, assina, envia e lê o retorno. Rejeição volta como resultado, não como exceção.
 * Recebe também o XML já assinado: no FS-IA, FS-DA e EPEC a nota é gerada e impressa antes
 * e transmitida depois com a mesma chave. O tpEmis 6/7 vai ao SVC; os demais, à UF.
 */
export async function autorizar(nfe: NFe | string, cfg: ConfigEnvio): Promise<Autorizacao> {
  const xmlAssinado = typeof nfe === 'string' ? nfe : assinar(gerarNFe(nfe), 'infNFe', cfg.cert);
  const tpAmb = lerTag(xmlAssinado, 'tpAmb') === '1' ? '1' : '2';
  const chave = chaveDoXML(xmlAssinado);

  if (cfg.validarXSD) {
    const erros = await validarNFe(xmlAssinado);
    if (erros.length) throw new ErroDFe('validacao', `NF-e inválida no XSD:\n${erros.join('\n')}`);
  }

  const corpo = gerarEnviNFe(xmlAssinado);
  const bytes = Buffer.byteLength(corpo, 'utf8');
  if (bytes > LIMITE_BYTES) throw new ErroDFe('validacao', `Mensagem com ${bytes} bytes passa do limite de ${LIMITE_BYTES}`);

  const uf = autorizadorDaChave(chave, ['6', '7'].includes(chave[34]!));
  const avisos = typeof nfe === 'string' ? [] : verificar(nfe);
  cfg.antesDeEnviar?.(xmlAssinado);
  let xmlRetorno = await chamar({
    doc: 'nfe',
    url: urlServico('NFe', uf, tpAmb, 'NfeAutorizacao'),
    servico: 'NFeAutorizacao4',
    acao: 'nfeAutorizacaoLote',
    corpo,
    cert: cfg.cert,
    timeoutMs: cfg.timeoutMs,
  });

  // 103: a SEFAZ processou em modo assíncrono e devolveu um recibo.
  const nRec = lerTag(xmlRetorno, 'nRec');
  if (lerTag(xmlRetorno, 'cStat') === '103' && nRec) {
    const intervalo = Math.max(cfg.intervaloMs ?? 1000, 1000);
    const tentativas = cfg.tentativas ?? 5;
    for (let i = 0; i < tentativas; i++) {
      await esperar(intervalo);
      xmlRetorno = await consultarRecibo(nRec, uf, tpAmb, cfg);
      if (lerTag(xmlRetorno, 'cStat') !== '105') break;
    }
  }
  return { ...lerRetorno(xmlRetorno, xmlAssinado, avisos), nRec };
}

function consultarRecibo(nRec: string, uf: Autorizador, tpAmb: '1' | '2', cfg: ConfigEnvio): Promise<string> {
  return chamar({
    doc: 'nfe',
    url: urlServico('NFe', uf, tpAmb, 'NFeRetAutorizacao'),
    servico: 'NFeRetAutorizacao4',
    acao: 'nfeRetAutorizacaoLote',
    corpo: `<consReciNFe xmlns="${NS}" versao="4.00"><tpAmb>${tpAmb}</tpAmb><nRec>${nRec}</nRec></consReciNFe>`,
    cert: cfg.cert,
    timeoutMs: cfg.timeoutMs,
  });
}

/** Lê o retEnviNFe ou o retConsReciNFe e monta o nfeProc quando autorizada. */
export function lerRetorno(xmlRetorno: string, xmlAssinado: string, avisos: string[] = []): Autorizacao {
  // O cStat do lote vem antes do do protocolo; lerTag pega o primeiro.
  const protNFe = xmlRetorno.match(/<protNFe[\s>][\s\S]*?<\/protNFe>/)?.[0];
  const fonte = protNFe ?? xmlRetorno;
  const cStat = Number(lerTag(fonte, 'cStat'));
  const autorizado = !!protNFe && [100, 120, 150].includes(cStat);
  return {
    autorizado,
    cStat,
    xMotivo: lerTag(fonte, 'xMotivo') ?? '',
    nProt: protNFe && lerTag(protNFe, 'nProt'),
    chave: chaveDoXML(xmlAssinado),
    xmlAssinado,
    xmlProc: autorizado ? `<nfeProc xmlns="${NS}" versao="4.00">${xmlAssinado}${protNFe}</nfeProc>` : undefined,
    xmlRetorno,
    avisos,
  };
}
