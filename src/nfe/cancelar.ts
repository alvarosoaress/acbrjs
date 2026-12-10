import { autorizadorDaChave } from '../comum/servicos.ts';
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { limparTexto } from '../comum/util.ts';
import { esc } from '../comum/xml.ts';
import { enviarEvento, gerarEvento, type RetornoEvento } from './evento.ts';

export interface PedidoCancelamento {
  chave: string;
  /** Protocolo de autorização da NF-e. */
  nProt: string;
  /** 15 a 255 caracteres. */
  xJust: string;
  tpAmb: '1' | '2';
  nSeqEvento?: number;
  dhEvento?: Date;
  /** Envia ao SVC do tpEmis da chave, enquanto ele estiver ativo. O `cOrgao` continua o da UF. */
  svc?: boolean;
}

/** Evento de cancelamento (110111), sem assinatura. */
export function gerarCancelamento(p: PedidoCancelamento): string {
  const xJust = limparTexto(p.xJust);
  if (xJust.length < 15 || xJust.length > 255) throw new ErroDFe('validacao', 'xJust deve ter de 15 a 255 caracteres');
  if (!/^\d{15}$/.test(p.nProt)) throw new ErroDFe('validacao', `nProt inválido: ${p.nProt}`);
  const det = `<descEvento>Cancelamento</descEvento><nProt>${p.nProt}</nProt><xJust>${esc(xJust)}</xJust>`;
  return gerarEvento({ chave: p.chave, tpAmb: p.tpAmb, tpEvento: '110111', nSeqEvento: p.nSeqEvento ?? 1, det, dhEvento: p.dhEvento });
}

/** Assina e envia à UF da chave. Sucesso: 135 ou 155 (fora de prazo). Rejeição volta no resultado. */
export function cancelar(p: PedidoCancelamento, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  const xml = assinar(gerarCancelamento(p), 'infEvento', cert);
  return enviarEvento(xml, { tpAmb: p.tpAmb, autorizador: autorizadorDaChave(p.chave, p.svc), cert, timeoutMs });
}
