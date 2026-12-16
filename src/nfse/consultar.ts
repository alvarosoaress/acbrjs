import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { requisitar } from '../comum/rest.ts';
import { lerTag } from '../comum/xml.ts';
import { campo, descompactar, mensagens, texto, type Mensagem } from './emitir.ts';
import { idDPS } from './gerar.ts';
import type { DPS } from './model.ts';
import { url } from './servicos.ts';

export interface ConfigConsulta {
  cert: Certificado;
  tpAmb: '1' | '2';
  timeoutMs?: number;
}

export interface ConsultaNFSe {
  /** A Sefin devolveu a NFS-e. Chave inexistente (404, E2401) ou inválida (400) voltam `false` com `erros`. */
  encontrada: boolean;
  chave?: string;
  /** NFS-e descompactada, como veio. */
  xmlNFSe?: string;
  nNFSe?: string;
  dhProc?: string;
  erros: Mensagem[];
}

export interface ConsultaDPS {
  /** A Sefin gerou NFS-e para a DPS. Sem NFS-e: 404, E2404. */
  encontrada: boolean;
  /** Chave da NFS-e gerada; com ela, `consultar` traz o XML. */
  chave?: string;
  erros: Mensagem[];
}

export interface EventoNFSe {
  /** `tpEvento`, ex.: 101101 (cancelamento), 105102 (cancelamento por substituição). */
  tipo: string;
  nSeq: number;
  /** Evento descompactado, como veio: é o documento a guardar. */
  xmlEvento: string;
}

// Sem `erros` não há rejeição; 404 é "não achou", tudo o mais sem o documento está fora do formato.
function exigir(status: number, json: unknown, achou: boolean, erros: Mensagem[]) {
  if (!achou && !erros.length && status !== 404) {
    throw new ErroDFe('sefaz', `Resposta fora do formato (HTTP ${status}): ${JSON.stringify(json).slice(0, 500)}`);
  }
}

/** NFS-e pela chave de acesso (50 dígitos): `GET <sefin>/nfse/{chave}`. */
export async function consultar(chave: string, cfg: ConfigConsulta): Promise<ConsultaNFSe> {
  const { status, json } = await requisitar({ url: `${url('sefin', cfg.tpAmb)}/nfse/${chave}`, metodo: 'GET', cert: cfg.cert, timeoutMs: cfg.timeoutMs });
  const erros = mensagens(json, 'erros', 'erro');
  const xmlNFSe = erros.length ? undefined : descompactar(texto(json, 'nfseXmlGZipB64'));
  exigir(status, json, !!xmlNFSe, erros);
  return {
    encontrada: !!xmlNFSe,
    chave: xmlNFSe && (texto(json, 'chaveAcesso') ?? chave),
    xmlNFSe,
    nNFSe: xmlNFSe && lerTag(xmlNFSe, 'nNFSe'),
    dhProc: xmlNFSe && lerTag(xmlNFSe, 'dhProc'),
    erros,
  };
}

/**
 * Chave da NFS-e gerada para a DPS: `GET <sefin>/dps/{Id sem o prefixo DPS}`.
 * É a consulta a fazer depois de `ErroDFe` `tempo` ou `conexao` em `emitir`, antes de reenviar.
 */
export async function consultarDPS(dps: string | DPS, cfg: ConfigConsulta): Promise<ConsultaDPS> {
  // A Sefin recusa o Id com o prefixo (E2400, "deve conter 42 números"), visto em 2026-12-03.
  const id = (typeof dps === 'string' ? dps : idDPS(dps)).replace(/^DPS/, '');
  const { status, json } = await requisitar({ url: `${url('sefin', cfg.tpAmb)}/dps/${id}`, metodo: 'GET', cert: cfg.cert, timeoutMs: cfg.timeoutMs });
  const erros = mensagens(json, 'erros', 'erro');
  const chave = erros.length ? undefined : texto(json, 'chaveAcesso');
  exigir(status, json, !!chave, erros);
  return { encontrada: !!chave, chave, erros };
}

/**
 * Evento de uma NFS-e pelo tipo e número: `GET <sefin>/nfse/{chave}/eventos/{tipo}/{nSeq}`.
 * A Sefin não lista os eventos de uma nota: sem o número, responde 405. Sem evento, 404 e lista vazia.
 */
export async function consultarEventos(
  chave: string, tipo: string, cfg: ConfigConsulta & { nSeq?: number },
): Promise<{ eventos: EventoNFSe[]; erros: Mensagem[] }> {
  const nSeq = String(cfg.nSeq ?? 1).padStart(3, '0');
  const { json } = await requisitar({
    url: `${url('sefin', cfg.tpAmb)}/nfse/${chave}/eventos/${tipo}/${nSeq}`, metodo: 'GET', cert: cfg.cert, timeoutMs: cfg.timeoutMs,
  });
  const eventos = [campo(json, 'eventos') ?? []].flat().map((e) => {
    const xmlEvento = descompactar(texto(e, 'arquivoXml'));
    if (!xmlEvento) throw new ErroDFe('sefaz', `Evento sem arquivoXml: ${JSON.stringify(e).slice(0, 500)}`);
    const id = xmlEvento.match(/<infEvento[^>]*\sId="EVT[0-9A-Z]{50}(\d{6})/)?.[1];
    return { tipo: id ?? texto(e, 'tipoEvento') ?? tipo, nSeq: Number(lerTag(xmlEvento, 'nSeqEvento') ?? nSeq), xmlEvento };
  });
  return { eventos, erros: mensagens(json, 'erros', 'erro') };
}
