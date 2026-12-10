import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { ufDoCodigo } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';

export interface Consulta {
  /** 100 autorizado, 101 cancelado; outros são erro da consulta. */
  cStat: number;
  xMotivo: string;
  nProt?: string;
  protBPe?: string;
  /** procEventoBPe como vieram, por exemplo o do cancelamento. */
  eventos: string[];
  xml: string;
}

export const gerarConsSit = (chave: string, tpAmb: '1' | '2'): string =>
  `<consSitBPe xmlns="http://www.portalfiscal.inf.br/bpe" versao="1.00"><tpAmb>${tpAmb}</tpAmb><xServ>CONSULTAR</xServ><chBPe>${chave}</chBPe></consSitBPe>`;

/** Consulta a situação do BP-e TM. A UF vem da chave. */
export async function consultar(chave: string, tpAmb: '1' | '2', cert: Certificado, timeoutMs?: number): Promise<Consulta> {
  if (!/^\d{44}$/.test(chave)) throw new ErroDFe('validacao', `Chave inválida: ${chave}`);
  return lerConsulta(await chamar({
    doc: 'bpe',
    url: urlServico('BPeTM', ufDoCodigo(Number(chave.slice(0, 2))), tpAmb, 'BPeConsultaProtocolo', '1.00'),
    servico: 'BPeConsulta',
    acao: 'bpeConsultaBP',
    corpo: gerarConsSit(chave, tpAmb),
    cert,
    timeoutMs,
  }));
}

export function lerConsulta(xml: string): Consulta {
  const protBPe = xml.match(/<protBPe[\s>][\s\S]*?<\/protBPe>/)?.[0];
  // O cStat da consulta vem antes do protBPe e dos eventos: lerTag pega o primeiro.
  return {
    cStat: Number(lerTag(xml, 'cStat')),
    xMotivo: lerTag(xml, 'xMotivo') ?? '',
    nProt: protBPe && lerTag(protBPe, 'nProt'),
    protBPe,
    eventos: xml.match(/<procEventoBPe[\s>][\s\S]*?<\/procEventoBPe>/g) ?? [],
    xml,
  };
}
