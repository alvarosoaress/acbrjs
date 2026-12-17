// Eventos do tomador do CT-e modelo 57: prestação em desacordo (610110, 610111) e crédito presumido (211110, 211111).
// O autor do evento é o tomador (CNPJ ou CPF), não o emitente da chave.
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { esc, grupo, tag } from '../comum/xml.ts';
import { enviarEvento, gerarEvento, protocolo, textoEvento, type PedidoEvento, type RetornoEvento } from './evento.ts';
import { OB, OB2, OB4 } from './grupos.ts';

export interface PedidoEventoTomador extends PedidoEvento {
  /** CNPJ (14 caracteres, letras maiúsculas e dígitos) ou CPF (11 dígitos) do tomador, só dígitos e letras. */
  autor: string;
}

export interface PedidoDesacordo extends PedidoEventoTomador {
  /** 15 a 255 caracteres. */
  xObs: string;
}

export interface PedidoCancelamentoDesacordo extends PedidoEventoTomador {
  /** Protocolo do evento de desacordo a cancelar. */
  nProtEvPrestDes: string;
}

export interface GrupoCredito {
  /** 4 casas. */
  pCredPres: number;
  vCredPres: number;
}

export interface PedidoApropriacaoCredito extends PedidoEventoTomador {
  vBCCredPres: number;
  /** 2 dígitos (o ACBr só aceita `01` a `13`; vale o XSD). */
  cCredPres: string;
  /** Só sai com `pCredPres` e `vCredPres` diferentes de 0, como no ACBr. */
  gIBSCredPres?: GrupoCredito;
  gCBSCredPres?: GrupoCredito;
  /** Põe a declaração de pagamento (`xDecPag`). */
  declaracaoPagamento?: boolean;
}

export interface PedidoEstornoApropriacao extends PedidoEventoTomador {
  /** Protocolo de autorização do CT-e. */
  nProt: string;
  /** Protocolo do evento de apropriação a estornar. */
  nProtApropCredPres: string;
  /** `nSeqEvento` do evento de apropriação, para o `idEvento` padrão; 1 se omitido. */
  nSeqApropriacao?: number;
  /** 53 caracteres; padrão `211110${chave}${nSeqApropriacao com 3 dígitos}`. */
  idEvento?: string;
  vCredPresIBS: number;
  vCredPresCBS: number;
}

// Segunda enumeração de `xDecPag` (sem acento) em evApropriaCredPres_v4.00.xsd, literal: não passa por `limparTexto` (tem U+2013).
const X_DEC_PAG =
  'Declaro, para fins de apropriacao do credito presumido solicitado, relativo a operacao registrada no documento fiscal eletronico a que se refere este evento: ' +
  'I \u2013 ja ter efetuado o pagamento integral do valor da prestacao do servico ao transportador, nos termos do art. 126, paragrafo 5o, II, da Lei Complementar no 214, de 16 de janeiro de 2025; ' +
  'II \u2013 estar ciente de que a prestacao de declaracao falsa sujeita-me as penalidades administrativas e sancoes penais previstas na legislacao, sem prejuizo do estorno do credito indevidamente apropriado com os acrescimos legais.';

const evento = (p: PedidoEventoTomador, tpEvento: string, ev: string, conteudo: string) =>
  gerarEvento(p.chave, p.tpAmb, tpEvento, p.nSeqEvento ?? 1, `<${ev}>${conteudo}</${ev}>`, p.dhEvento, p.autor);

/** eventoCTe da prestação do serviço em desacordo (610110), sem assinatura. */
export function gerarEventoDesacordo(p: PedidoDesacordo): string {
  return evento(p, '610110', 'evPrestDesacordo', [
    '<descEvento>Prestacao do Servico em Desacordo</descEvento>',
    '<indDesacordoOper>1</indDesacordoOper>',
    tag('xObs', textoEvento('xObs', p.xObs, 15, 255), OB),
  ].join(''));
}

/** eventoCTe do cancelamento da prestação em desacordo (610111), sem assinatura. */
export function gerarEventoCancelamentoDesacordo(p: PedidoCancelamentoDesacordo): string {
  return evento(p, '610111', 'evCancPrestDesacordo', [
    '<descEvento>Cancelamento Prestacao do Servico em Desacordo</descEvento>',
    tag('nProtEvPrestDes', protocolo('nProtEvPrestDes', p.nProtEvPrestDes), OB),
  ].join(''));
}

const credito = (nome: string, g?: GrupoCredito) =>
  g && g.pCredPres !== 0 && g.vCredPres !== 0 ? grupo(nome, [tag('pCredPres', g.pCredPres, OB4), tag('vCredPres', g.vCredPres, OB2)]) : '';

/** eventoCTe da apropriação de crédito presumido (211110), sem assinatura. */
export function gerarEventoApropriacaoCredito(p: PedidoApropriacaoCredito): string {
  if (!/^\d{2}$/.test(p.cCredPres)) throw new ErroDFe('validacao', 'cCredPres deve ter 2 dígitos');
  return evento(p, '211110', 'evApropriaCredPres', [
    '<descEvento>Apropriacao Credito Presumido</descEvento>',
    tag('vBCCredPres', p.vBCCredPres, OB2),
    tag('cCredPres', p.cCredPres, OB),
    credito('gIBSCredPres', p.gIBSCredPres),
    credito('gCBSCredPres', p.gCBSCredPres),
    p.declaracaoPagamento ? `<xDecPag>${esc(X_DEC_PAG)}</xDecPag>` : '',
  ].join(''));
}

/** eventoCTe do estorno da apropriação do crédito presumido (211111), sem assinatura. */
export function gerarEventoEstornoApropriacao(p: PedidoEstornoApropriacao): string {
  const idEvento = p.idEvento ?? `211110${p.chave}${String(p.nSeqApropriacao ?? 1).padStart(3, '0')}`;
  if (!/^[0-9]{12}[A-Z0-9]{12}[0-9]{29}$/.test(idEvento)) throw new ErroDFe('validacao', 'idEvento deve ter 53 caracteres (tpEvento, chave e nSeqEvento)');
  return evento(p, '211111', 'evEstornoApropCredPres', [
    '<descEvento>Estorno da Apropriacao do Credito Presumido</descEvento>',
    tag('nProt', protocolo('nProt', p.nProt), OB),
    tag('nProtApropCredPres', protocolo('nProtApropCredPres', p.nProtApropCredPres), OB),
    tag('idEvento', idEvento, OB),
    tag('vCredPresIBS', p.vCredPresIBS, OB2),
    tag('vCredPresCBS', p.vCredPresCBS, OB2),
  ].join(''));
}

// 610110/610111 vão à UF da chave; 211110/211111 ao SVRS (como o ACBr). Funções `async`: a validação vira rejeição da promessa.
const aUF = (xml: string, p: PedidoEventoTomador, cert: Certificado, timeoutMs?: number) =>
  enviarEvento(xml, p.chave, p.tpAmb, cert, timeoutMs, p.svc);
const aoSVRS = (xml: string, p: PedidoEventoTomador, cert: Certificado, timeoutMs?: number) =>
  enviarEvento(xml, p.chave, p.tpAmb, cert, timeoutMs, false, 'RecepcaoEvento', 'SVRS');

export async function prestacaoEmDesacordo(p: PedidoDesacordo, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return aUF(gerarEventoDesacordo(p), p, cert, timeoutMs);
}
export async function cancelarPrestacaoEmDesacordo(p: PedidoCancelamentoDesacordo, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return aUF(gerarEventoCancelamentoDesacordo(p), p, cert, timeoutMs);
}
export async function apropriarCreditoPresumido(p: PedidoApropriacaoCredito, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return aoSVRS(gerarEventoApropriacaoCredito(p), p, cert, timeoutMs);
}
export async function estornarApropriacaoCreditoPresumido(p: PedidoEstornoApropriacao, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return aoSVRS(gerarEventoEstornoApropriacao(p), p, cert, timeoutMs);
}
