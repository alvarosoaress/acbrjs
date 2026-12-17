import type { Certificado } from '../comum/certificado.ts';
import type { UF } from '../comum/util.ts';
import { urlServico, type Autorizador } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { codigoDaUF } from '../comum/util.ts';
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

/** Status do serviço da UF; com `autorizador` (ex.: `'SVC-SP'`), o desse servidor, ainda com o cUF da UF. */
export async function statusServico(uf: UF, tpAmb: '1' | '2', cert: Certificado, autorizador: Autorizador = uf): Promise<Status> {
  const corpo =
    `<consStatServCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">` +
    `<tpAmb>${tpAmb}</tpAmb><cUF>${codigoDaUF(uf)}</cUF><xServ>STATUS</xServ></consStatServCTe>`;
  const xml = await chamar({
    doc: 'cte',
    url: urlServico('CTe', autorizador, tpAmb, 'CTeStatusServico'),
    servico: 'CTeStatusServicoV4',
    acao: 'cteStatusServicoCT',
    corpo,
    cert,
  });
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
