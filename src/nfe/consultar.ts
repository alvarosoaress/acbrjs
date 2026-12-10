import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { autorizadorDaChave, urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { lerTag } from '../comum/xml.ts';
import { NS } from './evento.ts';

export interface Consulta {
  /** Autorizada: 100, 120 ou 150. Cancelada: 101, 135, 151 ou 155. Outros são erro da consulta. */
  cStat: number;
  xMotivo: string;
  nProt?: string;
  protNFe?: string;
  /** procEventoNFe como vieram, por exemplo o do cancelamento. */
  eventos: string[];
  xml: string;
}

export const gerarConsSitNFe = (chave: string, tpAmb: '1' | '2'): string =>
  `<consSitNFe xmlns="${NS}" versao="4.00"><tpAmb>${tpAmb}</tpAmb><xServ>CONSULTAR</xServ><chNFe>${chave}</chNFe></consSitNFe>`;

/** Consulta a situação da NF-e na UF da chave; com `svc`, no SVC do tpEmis dela. */
export async function consultar(chave: string, tpAmb: '1' | '2', cert: Certificado, timeoutMs?: number, svc = false): Promise<Consulta> {
  if (!/^\d{44}$/.test(chave)) throw new ErroDFe('validacao', `Chave inválida: ${chave}`);
  return lerConsulta(await chamar({
    doc: 'nfe',
    url: urlServico('NFe', autorizadorDaChave(chave, svc), tpAmb, 'NfeConsultaProtocolo'),
    servico: 'NFeConsultaProtocolo4',
    acao: 'nfeConsultaNF',
    corpo: gerarConsSitNFe(chave, tpAmb),
    cert,
    timeoutMs,
  }));
}

/** Lê o `retConsSitNFe`. O `cStat` é o da raiz, que vem antes do `protNFe`. */
export function lerConsulta(xml: string): Consulta {
  const protNFe = xml.match(/<protNFe[\s>][\s\S]*?<\/protNFe>/)?.[0];
  return {
    cStat: Number(lerTag(xml, 'cStat')),
    xMotivo: lerTag(xml, 'xMotivo') ?? '',
    nProt: protNFe && lerTag(protNFe, 'nProt'),
    protNFe,
    eventos: xml.match(/<procEventoNFe[\s>][\s\S]*?<\/procEventoNFe>/g) ?? [],
    xml,
  };
}
