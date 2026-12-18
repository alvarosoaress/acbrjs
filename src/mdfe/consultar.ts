import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { autorizadorDaChave, urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { lerTag } from '../comum/xml.ts';
import { cabecalhoSoap } from './soap.ts';

export interface Consulta {
  /** 100 autorizado, 101 cancelado, 132 encerrado; outros são erro da consulta. */
  cStat: number;
  xMotivo: string;
  nProt?: string;
  protMDFe?: string;
  /** procEventoMDFe como vieram. */
  eventos: string[];
  xml: string;
}

/** Consulta a situação do MDF-e na UF da chave. */
export async function consultar(chave: string, tpAmb: '1' | '2', cert: Certificado): Promise<Consulta> {
  if (!/^\d{44}$/.test(chave)) throw new ErroDFe('validacao', `Chave inválida: ${chave}`);
  const xml = await chamar({
    doc: 'mdfe',
    url: urlServico('MDFe', autorizadorDaChave(chave), tpAmb, 'MDFeConsultaProtocolo', '3.00'),
    servico: 'MDFeConsulta',
    acao: 'mdfeConsultaMDF',
    corpo:
      `<consSitMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00">` +
      `<tpAmb>${tpAmb}</tpAmb><xServ>CONSULTAR</xServ><chMDFe>${chave}</chMDFe></consSitMDFe>`,
    cert,
    cabecalho: cabecalhoSoap(chave.slice(0, 2)),
  });
  return lerConsulta(xml);
}

export function lerConsulta(xml: string): Consulta {
  const protMDFe = xml.match(/<protMDFe[\s>][\s\S]*?<\/protMDFe>/)?.[0];
  return {
    cStat: Number(lerTag(xml, 'cStat')),
    xMotivo: lerTag(xml, 'xMotivo') ?? '',
    nProt: protMDFe && lerTag(protMDFe, 'nProt'),
    protMDFe,
    eventos: xml.match(/<procEventoMDFe[\s>][\s\S]*?<\/procEventoMDFe>/g) ?? [],
    xml,
  };
}
