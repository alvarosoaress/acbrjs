import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { autorizadorDaChave, urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { dataHoraUF, limparTexto, ufDoCodigo } from '../comum/util.ts';
import { esc, lerTag } from '../comum/xml.ts';
import { ErroDFe } from '../comum/erros.ts';

const NS = 'http://www.portalfiscal.inf.br/cte';

export interface PedidoCancelamento {
  chave: string;
  /** Protocolo de autorização do CT-e OS. */
  nProt: string;
  /** 15 a 255 caracteres. */
  xJust: string;
  tpAmb: '1' | '2';
  nSeqEvento?: number;
  dhEvento?: Date;
  /** Envia ao SVC do tpEmis da chave, enquanto ele estiver ativo. */
  svc?: boolean;
}

export interface Cancelamento {
  /** cStat 135 (registrado), 134 ou 136 (registrado com ressalva). */
  sucesso: boolean;
  cStat: number;
  xMotivo: string;
  /** Protocolo do evento. */
  nProt?: string;
  /** procEventoCTe, só com sucesso. */
  xmlProc?: string;
  xmlEvento: string;
  xmlRetorno: string;
}

/** eventoCTe sem assinatura. CNPJ e cOrgao vêm da chave; `det` é o conteúdo de `detEvento`. */
export function gerarEvento(chave: string, tpAmb: '1' | '2', tpEvento: string, nSeq: number, det: string, dhEvento = new Date()): string {
  if (!/^\d{44}$/.test(chave)) throw new ErroDFe('validacao', `Chave inválida: ${chave}`);
  const cUF = chave.slice(0, 2);
  return (
    `<eventoCTe xmlns="${NS}" versao="4.00">` +
    `<infEvento Id="ID${tpEvento}${chave}${String(nSeq).padStart(3, '0')}">` +
    `<cOrgao>${cUF}</cOrgao><tpAmb>${tpAmb}</tpAmb><CNPJ>${chave.slice(6, 20)}</CNPJ><chCTe>${chave}</chCTe>` +
    `<dhEvento>${dataHoraUF(dhEvento, ufDoCodigo(Number(cUF)))}</dhEvento>` +
    `<tpEvento>${tpEvento}</tpEvento><nSeqEvento>${nSeq}</nSeqEvento>` +
    `<detEvento versaoEvento="4.00">${det}</detEvento></infEvento></eventoCTe>`
  );
}

/** eventoCTe de cancelamento, sem assinatura. */
export function gerarEventoCancelamento(p: PedidoCancelamento): string {
  const xJust = limparTexto(p.xJust);
  if (xJust.length < 15 || xJust.length > 255) throw new ErroDFe('validacao', 'xJust deve ter de 15 a 255 caracteres');
  const det = `<evCancCTe><descEvento>Cancelamento</descEvento><nProt>${esc(p.nProt)}</nProt><xJust>${esc(xJust)}</xJust></evCancCTe>`;
  return gerarEvento(p.chave, p.tpAmb, '110111', p.nSeqEvento ?? 1, det, p.dhEvento);
}

/** Assina o evento, envia à UF da chave (ou ao SVC, com `svc`) e lê o retorno. */
export async function enviarEvento(xml: string, chave: string, tpAmb: '1' | '2', cert: Certificado, timeoutMs?: number, svc = false): Promise<Cancelamento> {
  const xmlEvento = assinar(xml, 'infEvento', cert);
  const uf = autorizadorDaChave(chave, svc);
  const xmlRetorno = await chamar({
    doc: 'cte',
    url: urlServico('CTeOS', uf, tpAmb, 'RecepcaoEvento'),
    servico: 'CTeRecepcaoEventoV4',
    acao: 'cteRecepcaoEvento',
    corpo: xmlEvento,
    cert,
    timeoutMs,
    prefixo: uf === 'MT' ? 'soap' : 'soap12',
  });
  return lerRetornoEvento(xmlRetorno, xmlEvento);
}

export function cancelar(p: PedidoCancelamento, cert: Certificado, timeoutMs?: number): Promise<Cancelamento> {
  return enviarEvento(gerarEventoCancelamento(p), p.chave, p.tpAmb, cert, timeoutMs, p.svc);
}

export function lerRetornoEvento(xmlRetorno: string, xmlEvento: string): Cancelamento {
  const cStat = Number(lerTag(xmlRetorno, 'cStat'));
  const sucesso = [134, 135, 136].includes(cStat);
  const retEvento = xmlRetorno.match(/<retEventoCTe[\s>][\s\S]*<\/retEventoCTe>/)?.[0];
  return {
    sucesso,
    cStat,
    xMotivo: lerTag(xmlRetorno, 'xMotivo') ?? '',
    nProt: lerTag(xmlRetorno, 'nProt'),
    xmlProc: sucesso && retEvento ? `<procEventoCTe xmlns="${NS}" versao="4.00">${xmlEvento}${retEvento}</procEventoCTe>` : undefined,
    xmlEvento,
    xmlRetorno,
  };
}
