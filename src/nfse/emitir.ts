import { gunzipSync, gzipSync } from 'node:zlib';
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { requisitar } from '../comum/rest.ts';
import { lerTag } from '../comum/xml.ts';
import { gerarDPS } from './gerar.ts';
import type { DPS } from './model.ts';
import { url } from './servicos.ts';
import { validarDPS } from './xsd.ts';

export interface ConfigEnvio {
  cert: Certificado;
  /** Valida no XSD do ambiente antes de enviar e lança erro com a lista de problemas. */
  validarXSD?: boolean;
  timeoutMs?: number;
  /** Chamado com a DPS assinada logo antes do envio: daqui em diante a NFS-e pode ter sido gerada. */
  antesDeEnviar?: (xmlAssinado: string) => void;
}

/** Erro ou alerta da Sefin. */
export interface Mensagem {
  codigo: string;
  descricao: string;
  complemento?: string;
}

export interface Emissao {
  /** A Sefin devolveu a NFS-e, sem erros. */
  autorizado: boolean;
  /** Chave de acesso da NFS-e (50 dígitos). */
  chave?: string;
  idDPS: string;
  nNFSe?: string;
  dhProc?: string;
  /** DPS assinada, com a declaração UTF-8, como foi enviada. */
  xmlAssinado: string;
  /** NFS-e descompactada, como veio: é o documento a guardar. */
  xmlNFSe?: string;
  alertas: Mensagem[];
  erros: Mensagem[];
}

/**
 * Gera, assina, envia a DPS à Sefin Nacional e lê o retorno. Rejeição volta como resultado.
 * Após `ErroDFe` `tempo` ou `conexao`, consulte a DPS antes de reenviar: a NFS-e pode ter sido gerada.
 */
export async function emitir(dps: DPS, cfg: ConfigEnvio): Promise<Emissao> {
  // Sem a declaração, a Sefin rejeita com E1229 ("não está utilizando codificação UTF-8"). Fora de infDPS: não muda o digest.
  const xmlAssinado = '<?xml version="1.0" encoding="UTF-8"?>' + assinar(gerarDPS(dps), 'infDPS', cfg.cert);

  if (cfg.validarXSD) {
    const erros = await validarDPS(xmlAssinado, dps.tpAmb);
    if (erros.length) throw new ErroDFe('validacao', `DPS inválida no XSD:\n${erros.join('\n')}`);
  }

  cfg.antesDeEnviar?.(xmlAssinado);
  const { status, json } = await requisitar({
    url: `${url('sefin', dps.tpAmb)}/nfse`,
    metodo: 'POST',
    cert: cfg.cert,
    corpo: { dpsXmlGZipB64: gzipSync(Buffer.from(xmlAssinado, 'utf8')).toString('base64') },
    timeoutMs: cfg.timeoutMs,
  });
  return lerRetorno(json, xmlAssinado, status);
}

/** Lê o JSON da Sefin. Sem erros e sem NFS-e, a resposta está fora do formato e lança `ErroDFe sefaz`. */
export function lerRetorno(json: unknown, xmlAssinado: string, status = 201): Emissao {
  const erros = mensagens(json, 'erros', 'erro');
  const xmlNFSe = descompactar(texto(json, 'nfseXmlGZipB64'));
  if (!erros.length && !xmlNFSe) {
    throw new ErroDFe('sefaz', `Resposta sem NFS-e e sem erros (HTTP ${status}): ${JSON.stringify(json).slice(0, 500)}`);
  }
  return {
    autorizado: !erros.length,
    chave: texto(json, 'chaveAcesso') ?? xmlNFSe?.match(/<infNFSe[^>]*\sId="NFS([0-9A-Z]+)"/)?.[1],
    // Da DPS enviada: no `idDps` do JSON a Sefin devolveu o Id da NFS-e (`NFS…`), visto em 2026-12-03.
    idDPS: xmlAssinado.match(/<infDPS[^>]*\sId="([^"]+)"/)![1]!,
    nNFSe: xmlNFSe && lerTag(xmlNFSe, 'nNFSe'),
    dhProc: xmlNFSe ? lerTag(xmlNFSe, 'dhProc') : texto(json, 'dataHoraProcessamento'),
    xmlAssinado,
    xmlNFSe,
    alertas: mensagens(json, 'alertas'),
    erros,
  };
}

/**
 * XML em gzip + base64, como vem da Sefin. Aceita o XML já em texto (como o ACBr) e o base64 dobrado
 * que o ACBr decodifica duas vezes no evento consultado por número (`Provider.pas:964`).
 */
export function descompactar(s: string | undefined): string | undefined {
  if (!s || s.includes('<')) return s;
  const b = Buffer.from(s, 'base64');
  return b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b).toString('utf8') : descompactar(b.toString('latin1'));
}

// A Sefin não é consistente nas maiúsculas (`idDps`/`idDPS`, `Codigo`/`codigo`): lê sem diferenciar.
export function campo(o: unknown, nome: string): unknown {
  if (!o || typeof o !== 'object') return undefined;
  const k = Object.keys(o).find((k) => k.toLowerCase() === nome.toLowerCase());
  return k === undefined ? undefined : (o as Record<string, unknown>)[k];
}

export function texto(o: unknown, nome: string): string | undefined {
  const v = campo(o, nome);
  return v === undefined || v === null || v === '' ? undefined : String(v);
}

/** Lista ou objeto único, como `VerificaSeObjetoOuArray` do ACBr. Item sem código é descartado. */
export function mensagens(json: unknown, ...nomes: string[]): Mensagem[] {
  return nomes
    .flatMap((n) => [campo(json, n) ?? []].flat())
    .map((m) => ({ codigo: texto(m, 'codigo') ?? '', descricao: texto(m, 'descricao') ?? '', complemento: texto(m, 'complemento') }))
    .filter((m) => m.codigo);
}
