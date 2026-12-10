import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { dataHoraUF, limparTexto, ufDoCodigo } from '../comum/util.ts';
import { esc, lerTag } from '../comum/xml.ts';

const NS = 'http://www.portalfiscal.inf.br/bpe';

export interface PedidoCancelamento {
  chave: string;
  /** Protocolo de autorização do BP-e TM. */
  nProt: string;
  /** 15 a 255 caracteres. */
  xJust: string;
  tpAmb: '1' | '2';
  /** Autor do evento. Sem ele, o CNPJ da chave. */
  cnpj?: string;
  nSeqEvento?: number;
  dhEvento?: Date;
}

export interface Cancelamento {
  /** cStat 135 ou 136 (evento registrado). */
  sucesso: boolean;
  cStat: number;
  xMotivo: string;
  /** Protocolo do evento. */
  nProt?: string;
  /** procEventoBPe, só com sucesso. */
  xmlProc?: string;
  xmlEvento: string;
  xmlRetorno: string;
}

/** eventoBPe de cancelamento (110111), sem assinatura. */
export function gerarEventoCancelamento(p: PedidoCancelamento): string {
  if (!/^\d{44}$/.test(p.chave)) throw new ErroDFe('validacao', `Chave inválida: ${p.chave}`);
  const xJust = limparTexto(p.xJust);
  if (xJust.length < 15 || xJust.length > 255) throw new ErroDFe('validacao', 'xJust deve ter de 15 a 255 caracteres');
  const cUF = p.chave.slice(0, 2);
  const nSeq = p.nSeqEvento ?? 1;
  const cnpj = p.cnpj?.replace(/\D/g, '') || p.chave.slice(6, 20);
  return (
    `<eventoBPe xmlns="${NS}" versao="1.00">` +
    `<infEvento Id="ID110111${p.chave}${String(nSeq).padStart(2, '0')}">` +
    `<cOrgao>${Number(cUF)}</cOrgao><tpAmb>${p.tpAmb}</tpAmb><CNPJ>${cnpj}</CNPJ><chBPe>${p.chave}</chBPe>` +
    `<dhEvento>${dataHoraUF(p.dhEvento ?? new Date(), ufDoCodigo(Number(cUF)))}</dhEvento>` +
    `<tpEvento>110111</tpEvento><nSeqEvento>${nSeq}</nSeqEvento>` +
    `<detEvento versaoEvento="1.00"><evCancBPe><descEvento>Cancelamento</descEvento>` +
    `<nProt>${esc(p.nProt)}</nProt><xJust>${esc(xJust)}</xJust></evCancBPe></detEvento></infEvento></eventoBPe>`
  );
}

/** Assina, envia à UF da chave e lê o retorno. Rejeição volta como resultado. */
export async function cancelar(p: PedidoCancelamento, cert: Certificado, timeoutMs?: number): Promise<Cancelamento> {
  const xmlEvento = assinar(gerarEventoCancelamento(p), 'infEvento', cert);
  const xmlRetorno = await chamar({
    doc: 'bpe',
    url: urlServico('BPeTM', ufDoCodigo(Number(p.chave.slice(0, 2))), p.tpAmb, 'BPeRecepcaoEvento', '1.00'),
    servico: 'BPeRecepcaoEvento',
    acao: 'bpeRecepcaoEvento',
    corpo: xmlEvento,
    cert,
    timeoutMs,
  });
  return lerRetornoEvento(xmlRetorno, xmlEvento);
}

export function lerRetornoEvento(xmlRetorno: string, xmlEvento: string): Cancelamento {
  const retEvento = xmlRetorno.match(/<retEventoBPe[\s>][\s\S]*<\/retEventoBPe>/)?.[0];
  const cStat = Number(lerTag(xmlRetorno, 'cStat'));
  const sucesso = !!retEvento && [135, 136].includes(cStat);
  return {
    sucesso,
    cStat,
    xMotivo: lerTag(xmlRetorno, 'xMotivo') ?? '',
    nProt: retEvento && lerTag(retEvento, 'nProt'),
    xmlProc: sucesso ? `<procEventoBPe xmlns="${NS}" versao="1.00">${xmlEvento}${retEvento}</procEventoBPe>` : undefined,
    xmlEvento,
    xmlRetorno,
  };
}
