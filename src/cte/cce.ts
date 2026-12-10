import type { Certificado } from '../comum/certificado.ts';
import { enviarEvento, gerarEvento, type Cancelamento } from './cancelar.ts';
import { grupo, tag } from '../comum/xml.ts';
import { ErroDFe } from '../comum/erros.ts';

// Texto literal exigido pelo XSD (evCCeCTe_v4.00.xsd), na versão sem acento.
const COND_USO =
  'A Carta de Correcao e disciplinada pelo Art. 58-B do CONVENIO/SINIEF 06/89: Fica permitida a utilizacao de carta de correcao, para regularizacao de erro ocorrido na emissao de documentos fiscais relativos a prestacao de servico de transporte, desde que o erro nao esteja relacionado com: I - as variaveis que determinam o valor do imposto tais como: base de calculo, aliquota, diferenca de preco, quantidade, valor da prestacao;II - a correcao de dados cadastrais que implique mudanca do emitente, tomador, remetente ou do destinatario;III - a data de emissao ou de saida.';

const OB = { obrigatorio: true };

export interface Correcao {
  /** Grupo do CT-e, por exemplo `ide`. Até 20 caracteres. */
  grupoAlterado: string;
  campoAlterado: string;
  /** Até 500 caracteres. */
  valorAlterado: string;
  /** Índice do item, a partir de 1, quando o campo está numa lista. */
  nroItemAlterado?: number;
}

export interface PedidoCCe {
  chave: string;
  tpAmb: '1' | '2';
  /** 1 na primeira carta; cada nova carta da mesma chave soma 1. */
  nSeqEvento: number;
  correcoes: Correcao[];
  dhEvento?: Date;
  /** Envia ao SVC do tpEmis da chave, enquanto ele estiver ativo. */
  svc?: boolean;
}

/** eventoCTe da Carta de Correção (110110), sem assinatura. */
export function gerarEventoCCe(p: PedidoCCe): string {
  if (!p.correcoes.length) throw new ErroDFe('validacao', 'Informe ao menos uma correção');
  const infCorrecao = p.correcoes.map((c) =>
    grupo('infCorrecao', [
      tag('grupoAlterado', c.grupoAlterado, OB),
      tag('campoAlterado', c.campoAlterado, OB),
      tag('valorAlterado', c.valorAlterado, OB),
      tag('nroItemAlterado', c.nroItemAlterado ? String(c.nroItemAlterado).padStart(2, '0') : undefined),
    ]),
  );
  const det = `<evCCeCTe><descEvento>Carta de Correcao</descEvento>${infCorrecao.join('')}<xCondUso>${COND_USO}</xCondUso></evCCeCTe>`;
  return gerarEvento(p.chave, p.tpAmb, '110110', p.nSeqEvento, det, p.dhEvento);
}

/** Envia a CC-e. cStat 135 é sucesso; rejeição volta no resultado. */
export function cartaCorrecao(p: PedidoCCe, cert: Certificado, timeoutMs?: number): Promise<Cancelamento> {
  return enviarEvento(gerarEventoCCe(p), p.chave, p.tpAmb, cert, timeoutMs, p.svc);
}
