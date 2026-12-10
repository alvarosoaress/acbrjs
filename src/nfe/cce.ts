import { autorizadorDaChave } from '../comum/servicos.ts';
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { limparTexto } from '../comum/util.ts';
import { esc } from '../comum/xml.ts';
import { enviarEvento, gerarEvento, type RetornoEvento } from './evento.ts';

// Texto exigido pelo XSD (leiauteCCe_v1.00.xsd), na versão sem acento. Igual ao de ACBrNFe.EventoClass.pas:917-926.
const COND_USO =
  'A Carta de Correcao e disciplinada pelo paragrafo 1o-A do art. 7o do Convenio S/N, de 15 de dezembro de 1970 e ' +
  'pode ser utilizada para regularizacao de erro ocorrido na emissao de documento fiscal, desde que o erro nao esteja ' +
  'relacionado com: I - as variaveis que determinam o valor do imposto tais como: base de calculo, aliquota, diferenca ' +
  'de preco, quantidade, valor da operacao ou da prestacao; II - a correcao de dados cadastrais que implique mudanca ' +
  'do remetente ou do destinatario; III - a data de emissao ou de saida.';

export interface PedidoCCe {
  chave: string;
  tpAmb: '1' | '2';
  /** 1 na primeira carta; cada nova carta da mesma chave soma 1 (até 20). A última substitui as anteriores. */
  nSeqEvento: number;
  /** Texto livre, 15 a 1000 caracteres. */
  xCorrecao: string;
  dhEvento?: Date;
  /** Envia ao SVC do tpEmis da chave, enquanto ele estiver ativo. O `cOrgao` continua o da UF. */
  svc?: boolean;
}

/** Evento da carta de correção (110110), sem assinatura. */
export function gerarCCe(p: PedidoCCe): string {
  const xCorrecao = limparTexto(p.xCorrecao);
  if (xCorrecao.length < 15 || xCorrecao.length > 1000) throw new ErroDFe('validacao', 'xCorrecao deve ter de 15 a 1000 caracteres');
  const det = `<descEvento>Carta de Correcao</descEvento><xCorrecao>${esc(xCorrecao)}</xCorrecao><xCondUso>${COND_USO}</xCondUso>`;
  return gerarEvento({ chave: p.chave, tpAmb: p.tpAmb, tpEvento: '110110', nSeqEvento: p.nSeqEvento, det, dhEvento: p.dhEvento });
}

/** Assina e envia à UF da chave. Sucesso: 135. Rejeição volta no resultado. */
export function cartaCorrecao(p: PedidoCCe, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  const xml = assinar(gerarCCe(p), 'infEvento', cert);
  return enviarEvento(xml, { tpAmb: p.tpAmb, autorizador: autorizadorDaChave(p.chave, p.svc), cert, timeoutMs });
}
