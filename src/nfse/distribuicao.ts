import { ErroDFe } from '../comum/erros.ts';
import { requisitar } from '../comum/rest.ts';
import type { ConfigConsulta } from './consultar.ts';
import { campo, descompactar, mensagens, texto, type Mensagem } from './emitir.ts';
import { url } from './servicos.ts';

export interface PedidoDistribuicao {
  /** Último NSU recebido: vêm os maiores que ele. Zero traz desde o primeiro. */
  nsu: number;
  /**
   * CNPJ do interessado. Sem ele, a ADN usa a inscrição do certificado, e na produção restrita
   * isso voltou `REJEICAO` sem erro (2026-12-03).
   */
  cnpjConsulta?: string;
}

export interface DocumentoNFSe {
  nsu: number;
  /** `NFSE` ou `EVENTO`, como a ADN manda. */
  tipo: string;
  /** Só no evento, em texto: `CANCELAMENTO`. O código está no `Id` do XML. */
  tipoEvento?: string;
  /** Chave da NFS-e (do evento, a da nota a que ele se refere). */
  chave?: string;
  /** NFS-e ou evento descompactado, como veio. */
  xml: string;
}

export interface Distribuicao {
  /** `DOCUMENTOS_LOCALIZADOS`, `NENHUM_DOCUMENTO_LOCALIZADO` (404, E2220) ou `REJEICAO`. */
  status: string;
  /** Maior NSU do lote; sem documentos, o pedido. É o `nsu` da próxima consulta. */
  ultNSU: number;
  documentos: DocumentoNFSe[];
  alertas: Mensagem[];
  erros: Mensagem[];
}

/**
 * NFS-e e eventos da ADN em que o CNPJ aparece: `GET <adn>/contribuintes/DFe/{nsu}[?cnpjConsulta=…]`.
 * Uma chamada só: quem chama guarda o `ultNSU` e decide quando voltar. Sem limite de consumo
 * documentado; trate como a NF-e e não consulte em laço depois de `NENHUM_DOCUMENTO_LOCALIZADO`.
 */
export async function distribuicaoDFe(p: PedidoDistribuicao, cfg: ConfigConsulta): Promise<Distribuicao> {
  if (!Number.isSafeInteger(p.nsu) || p.nsu < 0) throw new ErroDFe('validacao', `NSU inválido: ${p.nsu}`);
  const filtro = p.cnpjConsulta ? `?cnpjConsulta=${encodeURIComponent(p.cnpjConsulta.replace(/[^0-9A-Za-z]/g, ''))}` : '';
  const { status, json } = await requisitar({
    url: `${url('adn', cfg.tpAmb)}/contribuintes/DFe/${p.nsu}${filtro}`, metodo: 'GET', cert: cfg.cert, timeoutMs: cfg.timeoutMs,
  });
  return lerDistribuicao(json, p.nsu, status);
}

export function lerDistribuicao(json: unknown, nsu: number, status = 200): Distribuicao {
  const situacao = texto(json, 'StatusProcessamento');
  if (!situacao) throw new ErroDFe('sefaz', `Resposta fora do formato (HTTP ${status}): ${JSON.stringify(json).slice(0, 500)}`);
  const documentos = [campo(json, 'LoteDFe') ?? []].flat().map((d): DocumentoNFSe => {
    const xml = descompactar(texto(d, 'ArquivoXml'));
    if (!xml) throw new ErroDFe('sefaz', `Documento sem ArquivoXml: ${JSON.stringify(d).slice(0, 500)}`);
    return { nsu: Number(texto(d, 'NSU')), tipo: texto(d, 'TipoDocumento') ?? '', tipoEvento: texto(d, 'TipoEvento'), chave: texto(d, 'ChaveAcesso'), xml };
  });
  return {
    status: situacao,
    ultNSU: Math.max(nsu, ...documentos.map((d) => d.nsu)),
    documentos,
    alertas: mensagens(json, 'Alertas'),
    erros: mensagens(json, 'Erros'),
  };
}
