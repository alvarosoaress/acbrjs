import type { Certificado } from '../comum/certificado.ts';
import { gerarDistDFeInt, lerRetDistDFeInt } from '../comum/distribuicao.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { codigoDaUF, type UF } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';
import { cabecalhoSoap } from './soap.ts';

/** Sem `chave` e sem `cUFAutor`: o `distDFeInt_v1.00.xsd` do MDF-e só tem `distNSU` e `consNSU`. */
export interface PedidoDistribuicaoMDFe {
  tpAmb: '1' | '2';
  uf: UF;
  cnpjCpf: string;
  ultNSU?: string | number;
  nsu?: string | number;
}

export interface ResumoMDFe {
  CNPJ?: string; CPF?: string; xNome?: string; IE?: string; dhEmi?: string; nMDF?: string; UFIni?: string; UFFim?: string;
  digVal?: string; dhRecbto?: string; nProt?: string; cStat?: number;
}
export interface ResumoEventoMDFe { tpEvento?: string; nSeqEvento?: string; dhEvento?: string; xEvento?: string; nProt?: string }

interface Base { nsu: string; schema: string; xml: string; chave?: string }
export type DocumentoMDFe =
  | (Base & { tipo: 'procMDFe'; resumo: ResumoMDFe })
  | (Base & { tipo: 'procEventoMDFe'; resumo: ResumoEventoMDFe })
  | (Base & { tipo: 'outro' });

export interface DistribuicaoMDFe {
  cStat: number;
  xMotivo: string;
  ultNSU: string;
  maxNSU: string;
  documentos: DocumentoMDFe[];
  xml: string;
}

/** `distDFeInt` do pedido. Até 11 caracteres é CPF (zeros à esquerda); de 12 em diante, CNPJ completado a 14. */
export function gerarDistribuicaoMDFe(p: PedidoDistribuicaoMDFe): string {
  const d = p.cnpjCpf.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (d.length > 14) throw new ErroDFe('validacao', `CNPJ/CPF inválido: ${p.cnpjCpf}`);
  const cpf = d.length > 0 && d.length <= 11;
  return gerarDistDFeInt({
    ns: 'http://www.portalfiscal.inf.br/mdfe', versao: '1.00', tpAmb: p.tpAmb,
    doc: cpf ? 'CPF' : 'CNPJ', documento: d ? d.padStart(cpf ? 11 : 14, '0') : '',
    ultNSU: p.ultNSU, nsu: p.nsu, tagConsChave: 'consChMDFe', tagChave: 'chMDFe',
  });
}

/** Uma chamada só, à UF pedida (cai no SVRS pelo `.ini`, como no ACBr). */
export async function distribuicaoDFe(p: PedidoDistribuicaoMDFe, cert: Certificado, timeoutMs?: number): Promise<DistribuicaoMDFe> {
  const xml = await chamar({
    doc: 'mdfe',
    url: urlServico('MDFe', p.uf, p.tpAmb, 'MDFeDistDFeInt', '1.00'),
    servico: 'MDFeDistribuicaoDFe',
    acao: 'mdfeDistDFeInteresse',
    corpo: gerarDistribuicaoMDFe(p),
    cert,
    timeoutMs,
    cabecalho: cabecalhoSoap(codigoDaUF(p.uf), '1.00'),
  });
  return lerDistribuicaoMDFe(xml);
}

/** Lê o `retDistDFeInt` e abre cada `docZip`. */
export function lerDistribuicaoMDFe(xml: string): DistribuicaoMDFe {
  const { cStat, xMotivo, ultNSU, maxNSU, docZip } = lerRetDistDFeInt(xml);
  return { cStat, xMotivo, ultNSU, maxNSU, documentos: docZip.map((d) => lerDocumento(d.nsu, d.schema, d.xml)), xml };
}

const trecho = (xml: string, tag: string) => xml.match(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`))?.[0] ?? '';

function lerDocumento(nsu: string, schema: string, xml: string): DocumentoMDFe {
  const base = { nsu, schema, xml, chave: xml.match(/Id="MDFe(\d{44})"/)?.[1] ?? lerTag(xml, 'chMDFe') };
  switch (schema.replace(/_v[\d.]+\.xsd$/, '')) {
    case 'procMDFe': {
      const emit = trecho(xml, 'emit');
      const ide = trecho(xml, 'ide');
      const prot = trecho(xml, 'infProt');
      const cStat = lerTag(prot, 'cStat');
      return {
        ...base, tipo: 'procMDFe',
        resumo: {
          CNPJ: lerTag(emit, 'CNPJ'), CPF: lerTag(emit, 'CPF'), xNome: lerTag(emit, 'xNome'), IE: lerTag(emit, 'IE'),
          dhEmi: lerTag(ide, 'dhEmi'), nMDF: lerTag(ide, 'nMDF'), UFIni: lerTag(ide, 'UFIni'), UFFim: lerTag(ide, 'UFFim'),
          digVal: lerTag(prot, 'digVal'), dhRecbto: lerTag(prot, 'dhRecbto'), nProt: lerTag(prot, 'nProt'),
          cStat: cStat === undefined ? undefined : Number(cStat),
        },
      };
    }
    case 'procEventoMDFe': {
      // O detEvento pode trazer o nProt do MDF-e; o do evento está no retEventoMDFe.
      const ret = trecho(xml, 'retEventoMDFe') || xml;
      return {
        ...base, tipo: 'procEventoMDFe',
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
