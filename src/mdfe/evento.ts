// Base dos eventos do MDF-e: eventoMDFe 3.00, envio ao RecepcaoEvento e leitura do retEventoMDFe.
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { autorizadorDaChave, urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { dataHoraUF, limparTexto, ufDoCodigo } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';
import { cabecalhoSoap } from './soap.ts';

const NS = 'http://www.portalfiscal.inf.br/mdfe';

export interface RetornoEvento {
  /** cStat 135 ou 136 (o CT-e aceita também 134). */
  sucesso: boolean;
  cStat: number;
  xMotivo: string;
  /** Protocolo do evento. */
  nProt?: string;
  /** procEventoMDFe, só com sucesso. */
  xmlProc?: string;
  xmlEvento: string;
  xmlRetorno: string;
}

/**
 * eventoMDFe sem assinatura. `Id` com `nSeq` de 2 dígitos (1 a 99). Documento: CNPJ da chave; série 910 a 969
 * (emitente pessoa física), o CPF (do 4º ao 14º dígito do campo da chave).
 */
export function gerarEvento(chave: string, tpAmb: '1' | '2', tpEvento: string, nSeq: number, det: string, dhEvento = new Date()): string {
  if (!/^\d{44}$/.test(chave)) throw new ErroDFe('validacao', `Chave inválida: ${chave}`);
  if (!Number.isInteger(nSeq) || nSeq < 1 || nSeq > 99) throw new ErroDFe('validacao', 'nSeqEvento deve ser de 1 a 99');
  const serie = Number(chave.slice(22, 25));
  const quem = serie >= 910 && serie <= 969 ? `<CPF>${chave.slice(9, 20)}</CPF>` : `<CNPJ>${chave.slice(6, 20)}</CNPJ>`;
  const cUF = chave.slice(0, 2);
  return (
    `<eventoMDFe xmlns="${NS}" versao="3.00">` +
    `<infEvento Id="ID${tpEvento}${chave}${String(nSeq).padStart(2, '0')}">` +
    `<cOrgao>${cUF}</cOrgao><tpAmb>${tpAmb}</tpAmb>${quem}<chMDFe>${chave}</chMDFe>` +
    `<dhEvento>${dataHoraUF(dhEvento, ufDoCodigo(Number(cUF)))}</dhEvento>` +
    `<tpEvento>${tpEvento}</tpEvento><nSeqEvento>${nSeq}</nSeqEvento>` +
    `<detEvento versaoEvento="3.00">${det}</detEvento></infEvento></eventoMDFe>`
  );
}

/** Assina o evento, envia ao RecepcaoEvento da UF da chave e lê o retorno. */
export async function enviarEvento(xml: string, chave: string, tpAmb: '1' | '2', cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  const xmlEvento = assinar(xml, 'infEvento', cert);
  const xmlRetorno = await chamar({
    doc: 'mdfe',
    url: urlServico('MDFe', autorizadorDaChave(chave), tpAmb, 'RecepcaoEvento', '3.00'),
    servico: 'MDFeRecepcaoEvento',
    acao: 'mdfeRecepcaoEvento',
    corpo: xmlEvento,
    cabecalho: cabecalhoSoap(chave.slice(0, 2)),
    cert,
    timeoutMs,
  });
  return lerRetornoEvento(xmlRetorno, xmlEvento);
}

export function lerRetornoEvento(xmlRetorno: string, xmlEvento: string): RetornoEvento {
  const cStat = Number(lerTag(xmlRetorno, 'cStat'));
  const sucesso = cStat === 135 || cStat === 136;
  const retEvento = xmlRetorno.match(/<retEventoMDFe[\s>][\s\S]*<\/retEventoMDFe>/)?.[0];
  return {
    sucesso,
    cStat,
    xMotivo: lerTag(xmlRetorno, 'xMotivo') ?? '',
    nProt: lerTag(xmlRetorno, 'nProt'),
    xmlProc: sucesso && retEvento ? `<procEventoMDFe xmlns="${NS}" versao="3.00">${xmlEvento}${retEvento}</procEventoMDFe>` : undefined,
    xmlEvento,
    xmlRetorno,
  };
}

/** Base dos pedidos de evento. `nSeqEvento` padrão 1. */
export interface PedidoEvento {
  chave: string;
  tpAmb: '1' | '2';
  nSeqEvento?: number;
  dhEvento?: Date;
}

/** Texto do evento limpo (`limparTexto`), de `min` a `max` caracteres. */
export function textoEvento(nome: string, v: string, min: number, max: number): string {
  const t = limparTexto(v ?? '');
  if (t.length < min || t.length > max) throw new ErroDFe('validacao', `${nome} deve ter de ${min} a ${max} caracteres`);
  return t;
}

/** Número de protocolo: 15 dígitos. */
export function protocolo(nome: string, v: string): string {
  if (!/^\d{15}$/.test(v)) throw new ErroDFe('validacao', `${nome} deve ter 15 dígitos`);
  return v;
}
