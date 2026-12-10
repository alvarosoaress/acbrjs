import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { limparTexto } from '../comum/util.ts';
import { esc } from '../comum/xml.ts';
import { enviarEvento, gerarEvento, type RetornoEvento } from './evento.ts';

/** 210200 confirmação, 210210 ciência, 210220 desconhecimento, 210240 operação não realizada. */
export type TipoManifestacao = '210200' | '210210' | '210220' | '210240';

const DESCRICAO: Record<TipoManifestacao, string> = {
  '210200': 'Confirmacao da Operacao',
  '210210': 'Ciencia da Operacao',
  '210220': 'Desconhecimento da Operacao',
  '210240': 'Operacao nao Realizada',
};

export interface PedidoManifestacao {
  chave: string;
  tpAmb: '1' | '2';
  /** CNPJ do destinatário, quem manifesta. Não é o da chave. */
  cnpj: string;
  tipo: TipoManifestacao;
  /** 15 a 255 caracteres. Obrigatória em 210240, opcional em 210220, ignorada nos outros. */
  xJust?: string;
  nSeqEvento?: number;
  dhEvento?: Date;
}

/** Evento de manifestação do destinatário, sem assinatura. `cOrgao` 91 (Ambiente Nacional). */
export function gerarManifestacao(p: PedidoManifestacao): string {
  let det = `<descEvento>${DESCRICAO[p.tipo]}</descEvento>`;
  if (p.tipo === '210220' || p.tipo === '210240') {
    const xJust = limparTexto(p.xJust ?? '');
    if (xJust || p.tipo === '210240') {
      if (xJust.length < 15 || xJust.length > 255) throw new ErroDFe('validacao', 'xJust deve ter de 15 a 255 caracteres');
      det += `<xJust>${esc(xJust)}</xJust>`;
    }
  }
  if (!p.cnpj) throw new ErroDFe('validacao', 'Campo obrigatório vazio: CNPJ do destinatário');
  return gerarEvento({
    chave: p.chave, tpAmb: p.tpAmb, tpEvento: p.tipo, nSeqEvento: p.nSeqEvento ?? 1, det,
    cnpj: p.cnpj, cOrgao: 91, dhEvento: p.dhEvento,
  });
}

/** Assina e envia a manifestação ao Ambiente Nacional. Rejeição volta no resultado. */
export function manifestar(p: PedidoManifestacao, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  const xml = assinar(gerarManifestacao(p), 'infEvento', cert);
  return enviarEvento(xml, { tpAmb: p.tpAmb, autorizador: 'AN', cert, timeoutMs });
}
