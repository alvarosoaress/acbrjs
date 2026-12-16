import { gzipSync } from 'node:zlib';
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { requisitar } from '../comum/rest.ts';
import { dataHoraUF, limparTexto, ufDoCodigo } from '../comum/util.ts';
import { lerTag, tag } from '../comum/xml.ts';
import { descompactar, mensagens, texto, type Mensagem } from './emitir.ts';
import { url } from './servicos.ts';
import { validarEvento } from './xsd.ts';

const NS = 'http://www.sped.fazenda.gov.br/nfse';
const OB = { obrigatorio: true };

export interface PedidoCancelamento {
  /** Chave de acesso da NFS-e (50). */
  chave: string;
  /** 1 erro na emissão, 2 serviço não prestado, 9 outros. */
  cMotivo: '1' | '2' | '9';
  /** 15 a 255 caracteres. */
  xMotivo: string;
  tpAmb: '1' | '2';
  /** CNPJ ou CPF do autor. Sem ele, o prestador da chave. */
  autor?: string;
  dhEvento?: Date;
  verAplic?: string;
}

export interface Cancelamento {
  /** A Sefin registrou o evento, sem erros. */
  sucesso: boolean;
  /** pedRegEvento assinado, com a declaração UTF-8, como foi enviado. */
  xmlPedido: string;
  /** Evento descompactado, como veio: é o documento a guardar. */
  xmlEvento?: string;
  nSeqEvento?: number;
  dhProc?: string;
  alertas: Mensagem[];
  erros: Mensagem[];
}

/** pedRegEvento de cancelamento (101101), sem assinatura. Id = `PRE` + chave + 101101 (59). */
export function gerarPedidoCancelamento(p: PedidoCancelamento): string {
  // Chave: cMun(7) ambGer(1) tpInsc(1: CPF, 2: CNPJ) inscrição(14) nNFSe(13) AAMM(4) cNum(9) DV(1).
  const m = /^\d{8}([12])([0-9A-Z]{14})\d{22}[0-9A-Z]{4}\d$/.exec(p.chave);
  if (!m) throw new ErroDFe('validacao', `Chave da NFS-e inválida: ${p.chave}`);
  const xMotivo = limparTexto(p.xMotivo);
  if (xMotivo.length < 15 || xMotivo.length > 255) throw new ErroDFe('validacao', 'xMotivo deve ter de 15 a 255 caracteres');
  const autor = p.autor?.replace(/[^0-9A-Z]/gi, '').toUpperCase() || (m[1] === '1' ? m[2]!.slice(3) : m[2]!);
  return (
    `<pedRegEvento xmlns="${NS}" versao="${p.tpAmb === '2' ? '1.02' : '1.01'}"><infPedReg Id="PRE${p.chave}101101">` +
    tag('tpAmb', p.tpAmb, OB) +
    tag('verAplic', p.verAplic ?? 'acbrjs', OB) +
    tag('dhEvento', dataHoraUF(p.dhEvento ?? new Date(), ufDoCodigo(Number(p.chave.slice(0, 2)))), OB) +
    tag(autor.length === 11 ? 'CPFAutor' : 'CNPJAutor', autor, OB) +
    tag('chNFSe', p.chave, OB) +
    `<e101101>${tag('xDesc', 'Cancelamento de NFS-e', OB)}${tag('cMotivo', p.cMotivo, OB)}${tag('xMotivo', xMotivo, OB)}</e101101>` +
    `</infPedReg></pedRegEvento>`
  );
}

/** Assina, envia ao `POST <sefin>/nfse/{chave}/eventos` e lê o retorno. Rejeição volta como resultado. */
export async function cancelar(
  p: PedidoCancelamento, cfg: { cert: Certificado; validarXSD?: boolean; timeoutMs?: number },
): Promise<Cancelamento> {
  // Mesma declaração da DPS: sem ela, E1229. Fora de infPedReg, não muda o digest.
  const xmlPedido = '<?xml version="1.0" encoding="UTF-8"?>' + assinar(gerarPedidoCancelamento(p), 'infPedReg', cfg.cert);
  if (cfg.validarXSD) {
    const erros = await validarEvento(xmlPedido, p.tpAmb);
    if (erros.length) throw new ErroDFe('validacao', `Pedido de evento inválido no XSD:\n${erros.join('\n')}`);
  }
  const { status, json } = await requisitar({
    url: `${url('sefin', p.tpAmb)}/nfse/${p.chave}/eventos`,
    metodo: 'POST',
    cert: cfg.cert,
    corpo: { pedidoRegistroEventoXmlGZipB64: gzipSync(Buffer.from(xmlPedido, 'utf8')).toString('base64') },
    timeoutMs: cfg.timeoutMs,
  });
  return lerRetornoEvento(json, xmlPedido, status);
}

export function lerRetornoEvento(json: unknown, xmlPedido: string, status = 201): Cancelamento {
  const erros = mensagens(json, 'erros', 'erro');
  const xmlEvento = descompactar(texto(json, 'eventoXmlGZipB64'));
  if (!erros.length && !xmlEvento) {
    throw new ErroDFe('sefaz', `Resposta sem evento e sem erros (HTTP ${status}): ${JSON.stringify(json).slice(0, 500)}`);
  }
  const nSeq = xmlEvento && lerTag(xmlEvento, 'nSeqEvento');
  return {
    sucesso: !erros.length,
    xmlPedido,
    xmlEvento,
    nSeqEvento: nSeq ? Number(nSeq) : undefined,
    dhProc: (xmlEvento && lerTag(xmlEvento, 'dhProc')) ?? texto(json, 'dataHoraProcessamento'),
    alertas: mensagens(json, 'alertas'),
    erros,
  };
}
