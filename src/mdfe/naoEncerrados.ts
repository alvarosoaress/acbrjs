import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { codigoDaUF, type UF } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';
import { cabecalhoSoap } from './soap.ts';

/** Exatamente um entre `CNPJ` e `CPF`. */
export interface PedidoNaoEncerrados { uf: UF; tpAmb: '1' | '2'; CNPJ?: string; CPF?: string }

export interface NaoEncerrados {
  cStat: number;
  xMotivo: string;
  mdfes: { chave: string; nProt: string }[];
}

/** `consMDFeNaoEnc`. O documento limpo tem 14 caracteres (CNPJ) ou 11 (CPF); o ACBr emite `CPF` com qualquer tamanho, o XSD recusaria. */
export function gerarConsNaoEnc(p: PedidoNaoEncerrados): string {
  if ((p.CNPJ === undefined) === (p.CPF === undefined)) throw new ErroDFe('validacao', 'Informe só um entre CNPJ e CPF');
  const bruto = (p.CNPJ ?? p.CPF)!;
  const d = bruto.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  const doc = d.length === 14 ? 'CNPJ' : d.length === 11 ? 'CPF' : undefined;
  if (!doc || (p.CNPJ === undefined) === (doc === 'CNPJ')) throw new ErroDFe('validacao', `CNPJ/CPF inválido: ${bruto}`);
  return (
    `<consMDFeNaoEnc xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><tpAmb>${p.tpAmb}</tpAmb>` +
    `<xServ>CONSULTAR NÃO ENCERRADOS</xServ><${doc}>${d}</${doc}></consMDFeNaoEnc>`
  );
}

/** Lista os MDF-e abertos do CNPJ ou CPF. 111 (há) e 112 (não há) são sucesso; outro `cStat` volta como resultado. */
export async function consultarNaoEncerrados(p: PedidoNaoEncerrados, cert: Certificado, timeoutMs?: number): Promise<NaoEncerrados> {
  const xml = await chamar({
    doc: 'mdfe',
    url: urlServico('MDFe', p.uf, p.tpAmb, 'MDFeConsNaoEnc', '3.00'),
    servico: 'MDFeConsNaoEnc',
    acao: 'mdfeConsNaoEnc',
    corpo: gerarConsNaoEnc(p),
    cert,
    timeoutMs,
    cabecalho: cabecalhoSoap(codigoDaUF(p.uf)),
  });
  return lerNaoEncerrados(xml);
}

export function lerNaoEncerrados(xml: string): NaoEncerrados {
  const mdfes = [...xml.matchAll(/<infMDFe\b[^>]*>([\s\S]*?)<\/infMDFe>/g)].map(([, i]) => ({
    chave: lerTag(i!, 'chMDFe') ?? '',
    nProt: lerTag(i!, 'nProt') ?? '',
  }));
  return { cStat: Number(lerTag(xml, 'cStat')), xMotivo: lerTag(xml, 'xMotivo') ?? '', mdfes };
}
