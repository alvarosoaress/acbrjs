import { gunzipSync } from 'node:zlib';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { codigoDaUF, type UF } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';
import { NS } from './evento.ts';

/**
 * Pedido de distribuição DF-e. Informe um só entre `ultNSU`, `nsu` e `chave`; sem nenhum, `ultNSU` zero.
 *
 * Regras de uso (quem chama cuida delas; a biblioteca não faz laço nem guarda NSU):
 * - guarde o `ultNSU` devolvido e mande-o na próxima consulta. Com zero, vêm os últimos 90 dias;
 * - `ultNSU` menor que `maxNSU`: há mais lotes, pode consultar em seguida;
 * - `ultNSU` igual a `maxNSU`, ou cStat 137: espere 1 hora antes de consultar de novo.
 *   Sem a espera, a SEFAZ rejeita com 656 (consumo indevido) e bloqueia o CNPJ por um tempo.
 */
export interface PedidoDistribuicao {
  tpAmb: '1' | '2';
  /** UF do interessado (`cUFAutor`). */
  ufAutor: UF;
  /** CNPJ do interessado. */
  cnpj: string;
  /** Último NSU recebido: traz o lote seguinte. */
  ultNSU?: string | number;
  /** Um NSU específico, para preencher uma lacuna. */
  nsu?: string | number;
  /** Uma NF-e pela chave; o XML completo sai depois da manifestação. */
  chave?: string;
}

export interface ResumoNFe {
  CNPJ?: string;
  CPF?: string;
  xNome?: string;
  IE?: string;
  dhEmi?: string;
  /** 0 entrada, 1 saída. */
  tpNF?: string;
  vNF?: number;
  digVal?: string;
  dhRecbto?: string;
  nProt?: string;
  /** 1 autorizada, 2 denegada, 3 cancelada. */
  cSitNFe?: string;
}

export interface ResumoEvento {
  tpEvento?: string;
  nSeqEvento?: string;
  dhEvento?: string;
  /** `xEvento` ou, sem ele, `descEvento`. */
  xEvento?: string;
  /** Protocolo do evento. */
  nProt?: string;
}

type Base = { nsu: string; schema: string; xml: string; chave?: string };
export type DocumentoDFe =
  | (Base & { tipo: 'resNFe'; resumo: ResumoNFe })
  | (Base & { tipo: 'resEvento' | 'procEventoNFe'; resumo: ResumoEvento })
  | (Base & { tipo: 'procNFe' | 'outro' });

export interface Distribuicao {
  /** 137 nenhum documento, 138 documentos localizados. Outro valor é rejeição. */
  cStat: number;
  xMotivo: string;
  ultNSU: string;
  maxNSU: string;
  documentos: DocumentoDFe[];
  xml: string;
}

const nsu15 = (v: string | number) => {
  const s = String(v).trim();
  if (!/^\d{1,15}$/.test(s)) throw new ErroDFe('validacao', `NSU inválido: ${v}`);
  return s.padStart(15, '0');
};

/** `distDFeInt` do pedido. */
export function gerarDistribuicao(p: PedidoDistribuicao): string {
  const informados = [p.ultNSU, p.nsu, p.chave].filter((v) => v !== undefined).length;
  if (informados > 1) throw new ErroDFe('validacao', 'Informe só um entre ultNSU, nsu e chave');
  let consulta: string;
  if (p.chave !== undefined) {
    if (!/^\d{44}$/.test(p.chave)) throw new ErroDFe('validacao', `Chave inválida: ${p.chave}`);
    consulta = `<consChNFe><chNFe>${p.chave}</chNFe></consChNFe>`;
  } else if (p.nsu !== undefined) consulta = `<consNSU><NSU>${nsu15(p.nsu)}</NSU></consNSU>`;
  else consulta = `<distNSU><ultNSU>${nsu15(p.ultNSU ?? 0)}</ultNSU></distNSU>`;
  const cnpj = p.cnpj.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (!cnpj) throw new ErroDFe('validacao', 'Campo obrigatório vazio: CNPJ');
  return (
    `<distDFeInt xmlns="${NS}" versao="1.01"><tpAmb>${p.tpAmb}</tpAmb><cUFAutor>${codigoDaUF(p.ufAutor)}</cUFAutor>` +
    `<CNPJ>${cnpj}</CNPJ>${consulta}</distDFeInt>`
  );
}

/** Consulta o Ambiente Nacional. Uma chamada só: ver as regras de uso em `PedidoDistribuicao`. */
export async function distribuicaoDFe(p: PedidoDistribuicao, cert: Certificado, timeoutMs?: number): Promise<Distribuicao> {
  const xml = await chamar({
    doc: 'nfe',
    url: urlServico('NFe', 'AN', p.tpAmb, 'NFeDistribuicaoDFe', '1.01'),
    servico: 'NFeDistribuicaoDFe',
    acao: 'nfeDistDFeInteresse',
    corpo: gerarDistribuicao(p),
    cert,
    timeoutMs,
    embrulhar: true,
  });
  return lerDistribuicao(xml);
}

/** Lê o `retDistDFeInt` e abre cada `docZip` (base64 + gzip). */
export function lerDistribuicao(xml: string): Distribuicao {
  const documentos = [...xml.matchAll(/<docZip\b([^>]*)>([^<]*)<\/docZip>/g)].map(([, attrs, b64]) => {
    const attr = (nome: string) => attrs!.match(new RegExp(`\\b${nome}="([^"]*)"`))?.[1] ?? '';
    return lerDocumento(attr('NSU'), attr('schema'), gunzipSync(Buffer.from(b64!, 'base64')).toString('utf8'));
  });
  return {
    cStat: Number(lerTag(xml, 'cStat')),
    xMotivo: lerTag(xml, 'xMotivo') ?? '',
    ultNSU: lerTag(xml, 'ultNSU') ?? '',
    maxNSU: lerTag(xml, 'maxNSU') ?? '',
    documentos,
    xml,
  };
}

function lerDocumento(nsu: string, schema: string, xml: string): DocumentoDFe {
  const base = { nsu, schema, xml, chave: xml.match(/Id="NFe(\d{44})"/)?.[1] ?? lerTag(xml, 'chNFe') };
  const t = (nome: string, de = xml) => lerTag(de, nome);
  const tipo = schema.replace(/_v[\d.]+\.xsd$/, '');
  switch (tipo) {
    case 'resNFe': {
      const vNF = t('vNF');
      return {
        ...base, tipo,
        resumo: {
          CNPJ: t('CNPJ'), CPF: t('CPF'), xNome: t('xNome'), IE: t('IE'), dhEmi: t('dhEmi'), tpNF: t('tpNF'),
          vNF: vNF === undefined ? undefined : Number(vNF),
          digVal: t('digVal'), dhRecbto: t('dhRecbto'), nProt: t('nProt'), cSitNFe: t('cSitNFe'),
        },
      };
    }
    case 'resEvento':
    case 'procEventoNFe': {
      // No procEventoNFe o detEvento pode trazer o nProt da nota; o do evento está no retEvento.
      const ret = xml.match(/<retEvento[\s>][\s\S]*<\/retEvento>/)?.[0] ?? xml;
      return {
        ...base, tipo,
        resumo: {
          tpEvento: t('tpEvento'), nSeqEvento: t('nSeqEvento'), dhEvento: t('dhEvento'),
          xEvento: t('xEvento') ?? t('descEvento'), nProt: t('nProt', ret),
        },
      };
    }
    case 'procNFe':
      return { ...base, tipo };
    default:
      return { ...base, tipo: 'outro' };
  }
}
