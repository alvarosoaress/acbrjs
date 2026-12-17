// Eventos do emitente do CT-e modelo 57: registro multimodal (110160), GTV (110170), vinculação de pagamento (110300) e o cancelamento dela (110301).
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { grupo, tag } from '../comum/xml.ts';
import { enviarEvento, gerarEvento, protocolo, textoEvento, type PedidoEvento, type RetornoEvento } from './evento.ts';
import { alfanum, doc, ie, OB, OB4, V2 } from './grupos.ts';
import type { DataISO, Documento, Pgto, UF } from './tipos.ts';

export interface PedidoRegistroMultimodal extends PedidoEvento {
  /** 15 a 1000 caracteres. */
  xRegistro: string;
  /** Só dígitos, 1 a 44 (o ACBr diz 43; vale o XSD). */
  nDoc?: string;
}

export type ParteGTV = Documento & { IE?: string; UF: UF; xNome: string };

export interface InfGTV {
  /** 1 a 20 caracteres. */
  nDoc: string;
  /** 1 a 20 caracteres: AIDF ou identificador interno. */
  id: string;
  /** 1 a 3 caracteres. */
  serie?: string;
  subserie?: string;
  dEmi: DataISO;
  /** Um dígito. */
  nDV: string;
  /** Volumes ou malotes, 4 casas. */
  qCarga: number;
  /** 1 numerário, 2 cheque, 3 moeda, 4 outros. */
  infEspecie: { tpEspecie: '1' | '2' | '3' | '4'; vEspecie?: number }[];
  rem: ParteGTV;
  dest: ParteGTV;
  placa?: string;
  UF?: UF;
  /** 8 dígitos ou `ISENTO` (o ACBr aceita 6 a 8; vale o XSD). */
  RNTRC?: string;
}

export interface PedidoGTV extends PedidoEvento { infGTV: InfGTV[] }
export interface PedidoVinculacaoPagamento extends PedidoEvento { nProt: string; pgto: Pgto }
export interface PedidoCancelamentoVinculacao extends PedidoEvento {
  nProt: string;
  /** Protocolo do evento de vinculação a cancelar. */
  nProtVincPgto: string;
}

const padrao = (nome: string, v: string, re: RegExp, descricao: string): string => {
  if (!re.test(v)) throw new ErroDFe('validacao', `${nome} deve ${descricao}`);
  return v;
};

const evento = (p: PedidoEvento, tpEvento: string, ev: string, conteudo: string) =>
  gerarEvento(p.chave, p.tpAmb, tpEvento, p.nSeqEvento ?? 1, `<${ev}>${conteudo}</${ev}>`, p.dhEvento);

/** eventoCTe do registro multimodal (110160), sem assinatura. */
export function gerarEventoRegistroMultimodal(p: PedidoRegistroMultimodal): string {
  return evento(p, '110160', 'evRegMultimodal', [
    '<descEvento>Registro Multimodal</descEvento>',
    tag('xRegistro', textoEvento('xRegistro', p.xRegistro, 15, 1000), OB),
    tag('nDoc', p.nDoc === undefined ? undefined : padrao('nDoc', p.nDoc, /^\d{1,44}$/, 'ter de 1 a 44 dígitos')),
  ].join(''));
}

const parte = (nome: string, x: ParteGTV) => grupo(nome, [
  doc(x),
  ie(x.IE),
  tag('UF', x.UF, OB),
  tag('xNome', textoEvento(`${nome}/xNome`, x.xNome, 2, 60), OB),
]);

const infGTV = (g: InfGTV) => {
  if (g.infEspecie.length === 0) throw new ErroDFe('validacao', 'infGTV exige ao menos um infEspecie');
  const opc = (nome: string, v: string | undefined) => v === undefined ? undefined : textoEvento(nome, v, 1, 3);
  return grupo('infGTV', [
    tag('nDoc', textoEvento('nDoc', g.nDoc, 1, 20), OB),
    tag('id', textoEvento('id', g.id, 1, 20), OB),
    tag('serie', opc('serie', g.serie)),
    tag('subserie', opc('subserie', g.subserie)),
    tag('dEmi', padrao('dEmi', g.dEmi, /^\d{4}-\d{2}-\d{2}$/, 'ser AAAA-MM-DD'), OB),
    tag('nDV', padrao('nDV', g.nDV, /^\d$/, 'ter um dígito'), OB),
    tag('qCarga', g.qCarga, OB4),
    ...g.infEspecie.map((e) => {
      if (!['1', '2', '3', '4'].includes(e.tpEspecie)) throw new ErroDFe('validacao', `tpEspecie inválido: ${e.tpEspecie}`);
      return grupo('infEspecie', [tag('tpEspecie', e.tpEspecie, OB), tag('vEspecie', e.vEspecie, V2)]);
    }),
    parte('rem', g.rem),
    parte('dest', g.dest),
    tag('placa', g.placa === undefined ? undefined : padrao('placa', g.placa, /^([A-Z]{2,3}\d{4}|[A-Z]{3,4}\d{3}|[A-Z0-9]{7})$/, 'seguir o padrão de placa')),
    tag('UF', g.UF),
    tag('RNTRC', g.RNTRC === undefined ? undefined : padrao('RNTRC', g.RNTRC, /^(\d{8}|ISENTO)$/, 'ter 8 dígitos ou ISENTO')),
  ]);
};

/** eventoCTe das informações da GTV (110170), sem assinatura. */
export function gerarEventoGTV(p: PedidoGTV): string {
  if (p.infGTV.length === 0) throw new ErroDFe('validacao', 'evGTV exige ao menos um infGTV');
  return evento(p, '110170', 'evGTV', '<descEvento>Informacoes da GTV</descEvento>' + p.infGTV.map(infGTV).join(''));
}

/** eventoCTe da vinculação de pagamento (110300), sem assinatura. */
export function gerarEventoVinculacaoPagamento(p: PedidoVinculacaoPagamento): string {
  const g = p.pgto;
  if (!Number.isInteger(g.nPag) || g.nPag < 1 || g.nPag > 990) throw new ErroDFe('validacao', 'nPag deve ir de 1 a 990');
  return evento(p, '110300', 'evVincPgto', [
    '<descEvento>Vinculacao do Pagamento</descEvento>',
    tag('nProt', protocolo('nProt', p.nProt), OB),
    grupo('pgto', [
      tag('tpMeioPgto', padrao('tpMeioPgto', g.tpMeioPgto, /^\d{2}$/, 'ter 2 dígitos'), OB),
      tag('CNPJReceb', padrao('CNPJReceb', alfanum(g.CNPJReceb) ?? '', /^[0-9A-Z]{12}\d{2}$/, 'ter 14 caracteres'), OB),
      tag('CNPJBasePSP', padrao('CNPJBasePSP', alfanum(g.CNPJBasePSP) ?? '', /^[0-9A-Z]{8}$/, 'ter 8 caracteres'), OB),
    ], { nPag: String(g.nPag), idTransacao: textoEvento('idTransacao', g.idTransacao, 2, 35) }),
  ].join(''));
}

/** eventoCTe do cancelamento da vinculação (110301), sem assinatura. */
export function gerarEventoCancelamentoVinculacao(p: PedidoCancelamentoVinculacao): string {
  return evento(p, '110301', 'evCancVincPgto', [
    '<descEvento>Cancelamento da vinculacao do pagamento</descEvento>',
    tag('nProt', protocolo('nProt', p.nProt), OB),
    tag('nProtVincPgto', protocolo('nProtVincPgto', p.nProtVincPgto), OB),
  ].join(''));
}

const enviar = (xml: string, p: PedidoEvento, cert: Certificado, timeoutMs?: number) =>
  enviarEvento(xml, p.chave, p.tpAmb, cert, timeoutMs, p.svc);

// `async`: a recusa de validação vira rejeição da promessa, como nas demais.
export async function registroMultimodal(p: PedidoRegistroMultimodal, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return enviar(gerarEventoRegistroMultimodal(p), p, cert, timeoutMs);
}
export async function informacoesGTV(p: PedidoGTV, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return enviar(gerarEventoGTV(p), p, cert, timeoutMs);
}
export async function vincularPagamento(p: PedidoVinculacaoPagamento, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return enviar(gerarEventoVinculacaoPagamento(p), p, cert, timeoutMs);
}
export async function cancelarVinculacaoPagamento(p: PedidoCancelamentoVinculacao, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return enviar(gerarEventoCancelamentoVinculacao(p), p, cert, timeoutMs);
}
