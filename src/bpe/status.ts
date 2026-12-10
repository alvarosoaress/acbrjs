import type { Certificado } from '../comum/certificado.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import type { UF } from '../comum/util.ts';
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

/** Sem `cUF`: o XSD do BP-e não tem o campo (o ACBr também não gera). */
export const gerarConsStatServ = (tpAmb: '1' | '2'): string =>
  `<consStatServBPe xmlns="http://www.portalfiscal.inf.br/bpe" versao="1.00"><tpAmb>${tpAmb}</tpAmb><xServ>STATUS</xServ></consStatServBPe>`;

/** Lê o `retConsStatServBPe`. */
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

/** Status do serviço do BP-e (vale para o TM). */
export async function statusServico(uf: UF, tpAmb: '1' | '2', cert: Certificado, timeoutMs?: number): Promise<Status> {
  return lerStatus(await chamar({
    doc: 'bpe',
    url: urlServico('BPe', uf, tpAmb, 'BPeStatusServico', '1.00'),
    servico: 'BPeStatusServico',
    acao: 'bpeStatusServicoBP',
    corpo: gerarConsStatServ(tpAmb),
    cert,
    timeoutMs,
  }));
}
