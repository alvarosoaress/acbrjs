import type { Certificado } from '../comum/certificado.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { codigoDaUF, type UF } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';
import { cabecalhoSoap } from './soap.ts';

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

/** Status do serviço. O `cUF` vai só no header SOAP; o corpo não o tem. */
export async function statusServico(uf: UF, tpAmb: '1' | '2', cert: Certificado): Promise<Status> {
  const xml = await chamar({
    doc: 'mdfe',
    url: urlServico('MDFe', uf, tpAmb, 'MDFeStatusServico', '3.00'),
    servico: 'MDFeStatusServico',
    acao: 'mdfeStatusServicoMDF',
    corpo: `<consStatServMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><tpAmb>${tpAmb}</tpAmb><xServ>STATUS</xServ></consStatServMDFe>`,
    cert,
    cabecalho: cabecalhoSoap(codigoDaUF(uf)),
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
