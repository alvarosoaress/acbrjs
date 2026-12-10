import type { Certificado } from '../comum/certificado.ts';
import { autorizadorDaChave, urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { lerTag } from '../comum/xml.ts';
import { ErroDFe } from '../comum/erros.ts';

export interface Consulta {
  /** 100 autorizado, 101 cancelado, 110 denegado; outros são erro da consulta. */
  cStat: number;
  xMotivo: string;
  nProt?: string;
  protCTe?: string;
  /** procEventoCTe como vieram, por exemplo o do cancelamento. */
  eventos: string[];
  xml: string;
}

/** Consulta a situação do CT-e OS na UF da chave; com `svc`, no SVC do tpEmis dela. */
export async function consultar(chave: string, tpAmb: '1' | '2', cert: Certificado, svc = false): Promise<Consulta> {
  if (!/^\d{44}$/.test(chave)) throw new ErroDFe('validacao', `Chave inválida: ${chave}`);
  const xml = await chamar({
    doc: 'cte',
    url: urlServico('CTeOS', autorizadorDaChave(chave, svc), tpAmb, 'CTeConsultaProtocolo'),
    servico: 'CTeConsultaV4',
    acao: 'cteConsultaCT',
    corpo:
      `<consSitCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">` +
      `<tpAmb>${tpAmb}</tpAmb><xServ>CONSULTAR</xServ><chCTe>${chave}</chCTe></consSitCTe>`,
    cert,
  });
  return lerConsulta(xml);
}

export function lerConsulta(xml: string): Consulta {
  const protCTe = xml.match(/<protCTe[\s>][\s\S]*?<\/protCTe>/)?.[0];
  return {
    cStat: Number(lerTag(xml, 'cStat')),
    xMotivo: lerTag(xml, 'xMotivo') ?? '',
    nProt: protCTe && lerTag(protCTe, 'nProt'),
    protCTe,
    eventos: xml.match(/<procEventoCTe[\s>][\s\S]*?<\/procEventoCTe>/g) ?? [],
    xml,
  };
}
