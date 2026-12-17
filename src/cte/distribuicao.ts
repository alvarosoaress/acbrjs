import type { Certificado } from '../comum/certificado.ts';
import { gerarDistDFeInt, lerRetDistDFeInt } from '../comum/distribuicao.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { codigoDaUF, type UF } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';

/**
 * Pedido de distribuição DF-e do CT-e (Ambiente Nacional). Informe um só entre `ultNSU`, `nsu` e `chave`; sem nenhum, `ultNSU` zero.
 * Quem chama guarda o `ultNSU` e espera 1 hora quando `ultNSU` = `maxNSU` ou cStat 137: sem a espera, 656 (consumo indevido).
 */
export interface PedidoDistribuicaoCTe {
  tpAmb: '1' | '2';
  /** UF do interessado (`cUFAutor`); opcional. */
  ufAutor?: UF;
  /** CNPJ (12 ou mais dígitos) ou CPF (até 11) do interessado. */
  cnpjCpf: string;
  ultNSU?: string | number;
  nsu?: string | number;
  chave?: string;
}

export interface ResumoCTe {
  CNPJ?: string;
  CPF?: string;
  xNome?: string;
  IE?: string;
  dhEmi?: string;
  vTPrest?: number;
  digVal?: string;
  dhRecbto?: string;
  nProt?: string;
  cStat?: number;
}

export interface ResumoEventoCTe {
  tpEvento?: string;
  nSeqEvento?: string;
  dhEvento?: string;
  xEvento?: string;
  nProt?: string;
}

type Base = { nsu: string; schema: string; xml: string; chave?: string };
export type DocumentoCTe =
  | (Base & { tipo: 'procCTe' | 'procCTeOS' | 'procCTeSimp' | 'procGTVe'; resumo: ResumoCTe })
  | (Base & { tipo: 'procEventoCTe'; resumo: ResumoEventoCTe })
  | (Base & { tipo: 'outro' });

export interface DistribuicaoCTe {
  /** 137 nenhum documento, 138 documentos localizados. Outro valor é rejeição. */
  cStat: number;
  xMotivo: string;
  ultNSU: string;
  maxNSU: string;
  documentos: DocumentoCTe[];
  xml: string;
}

/** `distDFeInt` do pedido. */
export function gerarDistribuicaoCTe(p: PedidoDistribuicaoCTe): string {
  const d = p.cnpjCpf.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (d.length > 14) throw new ErroDFe('validacao', `CNPJ/CPF inválido: ${p.cnpjCpf}`);
  const cpf = d.length > 0 && d.length <= 11;
  return gerarDistDFeInt({
    ns: 'http://www.portalfiscal.inf.br/cte', versao: '1.00', tpAmb: p.tpAmb,
    cUFAutor: p.ufAutor ? codigoDaUF(p.ufAutor) : undefined,
    doc: cpf ? 'CPF' : 'CNPJ', documento: d ? d.padStart(cpf ? 11 : 14, '0') : '',
    ultNSU: p.ultNSU, nsu: p.nsu, chave: p.chave, tagConsChave: 'consChCTe', tagChave: 'chCTe',
  });
}

/** Consulta o Ambiente Nacional. Uma chamada só. */
export async function distribuicaoDFe(p: PedidoDistribuicaoCTe, cert: Certificado, timeoutMs?: number): Promise<DistribuicaoCTe> {
  const xml = await chamar({
    doc: 'cte',
    url: urlServico('CTe', 'AN', p.tpAmb, 'CTeDistribuicaoDFe', '1.00'),
    servico: 'CTeDistribuicaoDFe',
    acao: 'cteDistDFeInteresse',
    corpo: gerarDistribuicaoCTe(p),
    cert,
    timeoutMs,
    embrulhar: true,
  });
  return lerDistribuicaoCTe(xml);
}

/** Lê o `retDistDFeInt` e abre cada `docZip`. */
export function lerDistribuicaoCTe(xml: string): DistribuicaoCTe {
  const { cStat, xMotivo, ultNSU, maxNSU, docZip } = lerRetDistDFeInt(xml);
  return { cStat, xMotivo, ultNSU, maxNSU, documentos: docZip.map((d) => lerDocumento(d.nsu, d.schema, d.xml)), xml };
}

const trecho = (xml: string, tag: string) => xml.match(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`))?.[0] ?? '';

function lerDocumento(nsu: string, schema: string, xml: string): DocumentoCTe {
  const base = { nsu, schema, xml, chave: xml.match(/Id="CTe(\d{44})"/)?.[1] ?? lerTag(xml, 'chCTe') };
  const tipo = schema.replace(/_v[\d.]+\.xsd$/, '');
  switch (tipo) {
    case 'procCTe':
    case 'procCTeOS':
    case 'procCTeSimp':
    case 'procGTVe': {
      const emit = trecho(xml, 'emit');
      const prot = trecho(xml, 'infProt');
      const vTPrest = lerTag(trecho(xml, 'vPrest'), 'vTPrest');
      const cStat = lerTag(prot, 'cStat');
      return {
        ...base, tipo,
        resumo: {
          CNPJ: lerTag(emit, 'CNPJ'), CPF: lerTag(emit, 'CPF'), xNome: lerTag(emit, 'xNome'), IE: lerTag(emit, 'IE'),
          dhEmi: lerTag(xml, 'dhEmi'),
          vTPrest: vTPrest === undefined ? undefined : Number(vTPrest),
          digVal: lerTag(prot, 'digVal'), dhRecbto: lerTag(prot, 'dhRecbto'), nProt: lerTag(prot, 'nProt'),
          cStat: cStat === undefined ? undefined : Number(cStat),
        },
      };
    }
    case 'procEventoCTe': {
      // O detEvento pode trazer o nProt do CT-e; o do evento está no retEventoCTe.
      const ret = trecho(xml, 'retEventoCTe') || xml;
      return {
        ...base, tipo,
        resumo: {
          tpEvento: lerTag(xml, 'tpEvento'), nSeqEvento: lerTag(xml, 'nSeqEvento'), dhEvento: lerTag(xml, 'dhEvento'),
          xEvento: lerTag(ret, 'xEvento') ?? lerTag(xml, 'descEvento'), nProt: lerTag(ret, 'nProt'),
        },
      };
    }
    default:
      return { ...base, tipo: 'outro' };
  }
}
