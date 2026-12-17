import type { Certificado } from '../comum/certificado.ts';
import { limparTexto } from '../comum/util.ts';
import { esc } from '../comum/xml.ts';
import { ErroDFe } from '../comum/erros.ts';
import { enviarEvento, gerarEvento, type RetornoEvento } from './evento.ts';

export interface PedidoCancelamento {
  chave: string;
  /** Protocolo de autorização do CT-e. */
  nProt: string;
  /** 15 a 255 caracteres. */
  xJust: string;
  tpAmb: '1' | '2';
  nSeqEvento?: number;
  dhEvento?: Date;
  /** Envia ao SVC do tpEmis da chave, enquanto ele estiver ativo. */
  svc?: boolean;
}

export type Cancelamento = RetornoEvento;

/** eventoCTe de cancelamento, sem assinatura. */
export function gerarEventoCancelamento(p: PedidoCancelamento): string {
  const xJust = limparTexto(p.xJust);
  if (xJust.length < 15 || xJust.length > 255) throw new ErroDFe('validacao', 'xJust deve ter de 15 a 255 caracteres');
  const det = `<evCancCTe><descEvento>Cancelamento</descEvento><nProt>${esc(p.nProt)}</nProt><xJust>${esc(xJust)}</xJust></evCancCTe>`;
  return gerarEvento(p.chave, p.tpAmb, '110111', p.nSeqEvento ?? 1, det, p.dhEvento);
}

export function cancelar(p: PedidoCancelamento, cert: Certificado, timeoutMs?: number): Promise<Cancelamento> {
  return enviarEvento(gerarEventoCancelamento(p), p.chave, p.tpAmb, cert, timeoutMs, p.svc);
}
