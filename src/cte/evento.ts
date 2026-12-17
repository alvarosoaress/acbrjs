// Base de todos os eventos da família CT-e (57 e 67): eventoCTe, envio e leitura do retEventoCTe.
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { autorizadorDaChave, urlServico, type Autorizador } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { dataHoraUF, limparTexto, ufDoCodigo } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';
import { ErroDFe } from '../comum/erros.ts';

const NS = 'http://www.portalfiscal.inf.br/cte';

export interface RetornoEvento {
  /** cStat 135 (registrado), 134 ou 136 (registrado com ressalva). */
  sucesso: boolean;
  cStat: number;
  xMotivo: string;
  /** Protocolo do evento. */
  nProt?: string;
  /** procEventoCTe, só com sucesso. */
  xmlProc?: string;
  xmlEvento: string;
  xmlRetorno: string;
}

/**
 * eventoCTe sem assinatura. CNPJ e cOrgao vêm da chave; `det` é o conteúdo de `detEvento`.
 * `autor` (eventos do tomador): CNPJ (14 `[0-9A-Z]`) ou CPF (11 dígitos) de quem emite o evento, no lugar do da chave.
 */
export function gerarEvento(chave: string, tpAmb: '1' | '2', tpEvento: string, nSeq: number, det: string, dhEvento = new Date(), autor?: string): string {
  if (!/^\d{44}$/.test(chave)) throw new ErroDFe('validacao', `Chave inválida: ${chave}`);
  let quem = `<CNPJ>${chave.slice(6, 20)}</CNPJ>`;
  if (autor !== undefined) {
    if (/^[0-9A-Z]{14}$/.test(autor)) quem = `<CNPJ>${autor}</CNPJ>`;
    else if (/^\d{11}$/.test(autor)) quem = `<CPF>${autor}</CPF>`;
    else throw new ErroDFe('validacao', 'autor deve ter 11 (CPF) ou 14 (CNPJ) caracteres');
  }
  const cUF = chave.slice(0, 2);
  return (
    `<eventoCTe xmlns="${NS}" versao="4.00">` +
    `<infEvento Id="ID${tpEvento}${chave}${String(nSeq).padStart(3, '0')}">` +
    `<cOrgao>${cUF}</cOrgao><tpAmb>${tpAmb}</tpAmb>${quem}<chCTe>${chave}</chCTe>` +
    `<dhEvento>${dataHoraUF(dhEvento, ufDoCodigo(Number(cUF)))}</dhEvento>` +
    `<tpEvento>${tpEvento}</tpEvento><nSeqEvento>${nSeq}</nSeqEvento>` +
    `<detEvento versaoEvento="4.00">${det}</detEvento></infEvento></eventoCTe>`
  );
}

/** Assina o evento, envia à UF da chave (ou ao SVC, com `svc`) e lê o retorno. O EPEC vai a `RecepcaoEventoAN` da seção da UF. `destino` vale no lugar da UF da chave e do SVC. */
export async function enviarEvento(xml: string, chave: string, tpAmb: '1' | '2', cert: Certificado, timeoutMs?: number, svc = false, servico: 'RecepcaoEvento' | 'RecepcaoEventoAN' = 'RecepcaoEvento', destino?: Autorizador): Promise<RetornoEvento> {
  const xmlEvento = assinar(xml, 'infEvento', cert);
  const uf = destino ?? autorizadorDaChave(chave, svc);
  const xmlRetorno = await chamar({
    doc: 'cte',
    url: urlServico('CTe', uf, tpAmb, servico),
    servico: 'CTeRecepcaoEventoV4',
    acao: 'cteRecepcaoEvento',
    corpo: xmlEvento,
    cert,
    timeoutMs,
    prefixo: uf === 'MT' ? 'soap' : 'soap12',
  });
  return lerRetornoEvento(xmlRetorno, xmlEvento);
}

export function lerRetornoEvento(xmlRetorno: string, xmlEvento: string): RetornoEvento {
  const cStat = Number(lerTag(xmlRetorno, 'cStat'));
  const sucesso = [134, 135, 136].includes(cStat);
  const retEvento = xmlRetorno.match(/<retEventoCTe[\s>][\s\S]*<\/retEventoCTe>/)?.[0];
  return {
    sucesso,
    cStat,
    xMotivo: lerTag(xmlRetorno, 'xMotivo') ?? '',
    nProt: lerTag(xmlRetorno, 'nProt'),
    xmlProc: sucesso && retEvento ? `<procEventoCTe xmlns="${NS}" versao="4.00">${xmlEvento}${retEvento}</procEventoCTe>` : undefined,
    xmlEvento,
    xmlRetorno,
  };
}

/** Base dos pedidos de evento das partes 08 a 10. `nSeqEvento` padrão 1. */
export interface PedidoEvento {
  chave: string;
  tpAmb: '1' | '2';
  nSeqEvento?: number;
  dhEvento?: Date;
  /** Envia ao SVC do tpEmis da chave, enquanto ele estiver ativo. */
  svc?: boolean;
}

/** Texto do evento limpo (`limparTexto`), de `min` a `max` caracteres. */
export function textoEvento(nome: string, v: string, min: number, max: number): string {
  const t = limparTexto(v);
  if (t.length < min || t.length > max) throw new ErroDFe('validacao', `${nome} deve ter de ${min} a ${max} caracteres`);
  return t;
}

/** Número de protocolo: 15 dígitos. */
export function protocolo(nome: string, v: string): string {
  if (!/^\d{15}$/.test(v)) throw new ErroDFe('validacao', `${nome} deve ter 15 dígitos`);
  return v;
}
