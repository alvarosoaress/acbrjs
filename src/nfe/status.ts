import type { Certificado } from '../comum/certificado.ts';
import { urlServico, type Autorizador } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { codigoDaUF, type UF } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';

export interface Status {
  /** cStat 107 (em operação). */
  emOperacao: boolean;
  cStat: number;
  xMotivo: string;
  tMed?: number;
  dhRecbto?: string;
  xObs?: string;
  xml: string;
}

export const gerarConsStatServ = (uf: UF, tpAmb: '1' | '2'): string =>
  `<consStatServ xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">` +
  `<tpAmb>${tpAmb}</tpAmb><cUF>${codigoDaUF(uf)}</cUF><xServ>STATUS</xServ></consStatServ>`;

/** Lê o `retConsStatServ`. */
export function lerStatus(xml: string): Status {
  const cStat = Number(lerTag(xml, 'cStat'));
  const tMed = lerTag(xml, 'tMed');
  return {
    emOperacao: cStat === 107,
    cStat,
    xMotivo: lerTag(xml, 'xMotivo') ?? '',
    tMed: tMed ? Number(tMed) : undefined,
    dhRecbto: lerTag(xml, 'dhRecbto'),
    xObs: lerTag(xml, 'xObs'),
    xml,
  };
}

/** Status do serviço da UF; com `autorizador` (ex.: `'SVC-AN'`), o desse servidor, ainda com o cUF da UF. */
export async function statusServico(uf: UF, tpAmb: '1' | '2', cert: Certificado, autorizador: Autorizador = uf): Promise<Status> {
  return lerStatus(await chamar({
    doc: 'nfe',
    url: urlServico('NFe', autorizador, tpAmb, 'NfeStatusServico'),
    servico: 'NFeStatusServico4',
    acao: 'nfeStatusServicoNF',
    corpo: gerarConsStatServ(uf, tpAmb),
    cert,
  }));
}
