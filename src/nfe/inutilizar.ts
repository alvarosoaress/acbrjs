import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { codigoDaUF, limparTexto, type UF } from '../comum/util.ts';
import { esc, lerTag } from '../comum/xml.ts';

const NS = 'xmlns="http://www.portalfiscal.inf.br/nfe"';

export interface PedidoInutilizacao {
  uf: UF;
  tpAmb: '1' | '2';
  /** Ano com 4 ou 2 dígitos (2026 ou 26). */
  ano: number;
  cnpj: string;
  serie: number;
  nNFIni: number;
  nNFFin: number;
  /** 15 a 255 caracteres. */
  xJust: string;
}

export interface Inutilizacao {
  /** cStat 102 (inutilização homologada). */
  sucesso: boolean;
  cStat: number;
  xMotivo: string;
  nProt?: string;
  dhRecbto?: string;
  /** `ProcInutNFe`: o pedido assinado + o `retInutNFe` como veio. Só com sucesso. */
  xmlProc?: string;
  xmlInut: string;
  xmlRetorno: string;
}

const numero = (nome: string, n: number, max: number) => {
  if (!Number.isInteger(n) || n < 0 || n > max) throw new ErroDFe('validacao', `${nome} inválido: ${n}`);
  return n;
};

/** `inutNFe` sem assinatura. Id: `ID` + cUF + ano + CNPJ + modelo + série + nNFIni + nNFFin (43 caracteres). */
export function gerarInutilizacao(p: PedidoInutilizacao): string {
  const xJust = limparTexto(p.xJust);
  if (xJust.length < 15 || xJust.length > 255) throw new ErroDFe('validacao', 'xJust deve ter de 15 a 255 caracteres');
  const cnpj = p.cnpj.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (cnpj.length !== 14) throw new ErroDFe('validacao', `CNPJ inválido: ${p.cnpj}`);
  const ano = numero('ano', p.ano, 9999) % 100;
  const serie = numero('serie', p.serie, 999);
  const ini = numero('nNFIni', p.nNFIni, 999_999_999);
  const fin = numero('nNFFin', p.nNFFin, 999_999_999);
  if (ini < 1 || fin < ini) throw new ErroDFe('validacao', `Faixa inválida: ${ini} a ${fin}`);
  const cUF = codigoDaUF(p.uf);
  const z = (n: number, t: number) => String(n).padStart(t, '0');
  const id = `ID${cUF}${z(ano, 2)}${cnpj}55${z(serie, 3)}${z(ini, 9)}${z(fin, 9)}`;
  return `<inutNFe ${NS} versao="4.00"><infInut Id="${id}"><tpAmb>${p.tpAmb}</tpAmb><xServ>INUTILIZAR</xServ>` +
    `<cUF>${cUF}</cUF><ano>${z(ano, 2)}</ano><CNPJ>${cnpj}</CNPJ><mod>55</mod><serie>${serie}</serie>` +
    `<nNFIni>${ini}</nNFIni><nNFFin>${fin}</nNFFin><xJust>${esc(xJust)}</xJust></infInut></inutNFe>`;
}

/** Lê o `retInutNFe`. `xmlInut` é o pedido assinado, que entra no `ProcInutNFe`. */
export function lerRetornoInut(xmlRetorno: string, xmlInut: string): Inutilizacao {
  const cStat = Number(lerTag(xmlRetorno, 'cStat'));
  const sucesso = cStat === 102;
  const ret = xmlRetorno.match(/<retInutNFe[\s\S]*<\/retInutNFe>/)?.[0];
  return {
    sucesso,
    cStat,
    xMotivo: lerTag(xmlRetorno, 'xMotivo') ?? '',
    nProt: lerTag(xmlRetorno, 'nProt'),
    dhRecbto: lerTag(xmlRetorno, 'dhRecbto'),
    xmlProc: sucesso && ret ? `<ProcInutNFe versao="4.00" ${NS}>${xmlInut}${ret}</ProcInutNFe>` : undefined,
    xmlInut,
    xmlRetorno,
  };
}

/** Assina e envia. A inutilização é definitiva. Rejeição volta no resultado. */
export async function inutilizar(p: PedidoInutilizacao, cert: Certificado, timeoutMs?: number): Promise<Inutilizacao> {
  const xmlInut = assinar(gerarInutilizacao(p), 'infInut', cert);
  const xmlRetorno = await chamar({
    doc: 'nfe',
    url: urlServico('NFe', p.uf, p.tpAmb, 'NfeInutilizacao'),
    servico: 'NFeInutilizacao4',
    acao: 'nfeInutilizacaoNF',
    corpo: xmlInut,
    cert,
    timeoutMs,
  });
  return lerRetornoInut(xmlRetorno, xmlInut);
}
