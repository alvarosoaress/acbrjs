// Eventos do MDF-e: cancelamento, encerramento, inclusão de condutor e de DF-e.
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { dataHoraUF, ufDoCodigo } from '../comum/util.ts';
import { grupo, tag } from '../comum/xml.ts';
import { limite, OB } from './grupos.ts';
import { enviarEvento, gerarEvento, protocolo, textoEvento, type PedidoEvento, type RetornoEvento } from './evento.ts';
import { gerarInfPag } from './modais.ts';
import type { DataISO } from './model.ts';
import type { InfPag } from './modelModais.ts';

const exato = (nome: string, v: string, n: number) => {
  if (!new RegExp(`^\\d{${n}}$`).test(v)) throw new ErroDFe('validacao', `${nome} deve ter ${n} dígitos`);
  return v;
};

// ---- Cancelamento (110111) ----
export interface PedidoCancelamento extends PedidoEvento { nProt: string; xJust: string }

export function gerarEventoCancelamento(p: PedidoCancelamento): string {
  const det = grupo('evCancMDFe', [
    tag('descEvento', 'Cancelamento', OB), tag('nProt', protocolo('nProt', p.nProt), OB), tag('xJust', textoEvento('xJust', p.xJust, 15, 255), OB),
  ]);
  return gerarEvento(p.chave, p.tpAmb, '110111', 1, det, p.dhEvento);
}

export const cancelar = (p: PedidoCancelamento, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> =>
  enviarEvento(gerarEventoCancelamento(p), p.chave, p.tpAmb, cert, timeoutMs);

// ---- Encerramento (110112) ----
export interface PedidoEncerramento extends PedidoEvento {
  nProt: string;
  /** Padrão: hoje no fuso da UF da chave. */
  dtEnc?: DataISO;
  cUF: string;
  cMun: string;
  indEncPorTerceiro?: '1';
}

export function gerarEventoEncerramento(p: PedidoEncerramento): string {
  if (!/^\d{44}$/.test(p.chave)) throw new ErroDFe('validacao', `Chave inválida: ${p.chave}`);
  const uf = ufDoCodigo(Number(p.chave.slice(0, 2)));
  const dtEnc = p.dtEnc ?? dataHoraUF(p.dhEvento ?? new Date(), uf).slice(0, 10);
  const det = grupo('evEncMDFe', [
    tag('descEvento', 'Encerramento', OB), tag('nProt', protocolo('nProt', p.nProt), OB), tag('dtEnc', dtEnc, OB),
    tag('cUF', exato('cUF', p.cUF, 2), OB), tag('cMun', exato('cMun', p.cMun, 7), OB),
    p.indEncPorTerceiro === '1' && tag('indEncPorTerceiro', '1'),
  ]);
  return gerarEvento(p.chave, p.tpAmb, '110112', 1, det, p.dhEvento);
}

export const encerrar = (p: PedidoEncerramento, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> =>
  enviarEvento(gerarEventoEncerramento(p), p.chave, p.tpAmb, cert, timeoutMs);

// ---- Inclusão de condutor (110114) ----
export interface PedidoInclusaoCondutor extends PedidoEvento { condutor: { xNome: string; CPF: string } }

export function gerarEventoInclusaoCondutor(p: PedidoInclusaoCondutor): string {
  const det = grupo('evIncCondutorMDFe', [
    tag('descEvento', 'Inclusao Condutor', OB),
    grupo('condutor', [tag('xNome', textoEvento('xNome', p.condutor.xNome, 2, 60), OB), tag('CPF', exato('CPF', p.condutor.CPF, 11), OB)]),
  ]);
  return gerarEvento(p.chave, p.tpAmb, '110114', p.nSeqEvento ?? 1, det, p.dhEvento);
}

export const incluirCondutor = (p: PedidoInclusaoCondutor, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> =>
  enviarEvento(gerarEventoInclusaoCondutor(p), p.chave, p.tpAmb, cert, timeoutMs);

// ---- Inclusão de DF-e (110115) ----
export interface PedidoInclusaoDFe extends PedidoEvento {
  nProt: string;
  cMunCarrega: string;
  xMunCarrega: string;
  /** Pelo menos 1 (o XSD não tem teto; o 990 do ACBr é só alerta). */
  infDoc: { cMunDescarga: string; xMunDescarga: string; chNFe: string }[];
}

export function gerarEventoInclusaoDFe(p: PedidoInclusaoDFe): string {
  limite('infDoc', p.infDoc, 1, Infinity);
  const det = grupo('evIncDFeMDFe', [
    tag('descEvento', 'Inclusao DF-e', OB), tag('nProt', protocolo('nProt', p.nProt), OB),
    tag('cMunCarrega', exato('cMunCarrega', p.cMunCarrega, 7), OB), tag('xMunCarrega', textoEvento('xMunCarrega', p.xMunCarrega, 2, 60), OB),
    ...p.infDoc.map((d) => grupo('infDoc', [
      tag('cMunDescarga', exato('cMunDescarga', d.cMunDescarga, 7), OB), tag('xMunDescarga', textoEvento('xMunDescarga', d.xMunDescarga, 2, 60), OB),
      tag('chNFe', exato('chNFe', d.chNFe, 44), OB),
    ])),
  ]);
  return gerarEvento(p.chave, p.tpAmb, '110115', p.nSeqEvento ?? 1, det, p.dhEvento);
}

export const incluirDFe = (p: PedidoInclusaoDFe, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> =>
  enviarEvento(gerarEventoInclusaoDFe(p), p.chave, p.tpAmb, cert, timeoutMs);

// ---- Eventos de pagamento (110116, 110117, 110118) ----
/** O `infPag` do `rodo` sem `indAltoDesemp`: os XSD dos eventos não o têm. */
export type InfPagEvento = Omit<InfPag, 'indAltoDesemp'>;

/** Pelo menos 1 (o XSD é unbounded; o 990 do ACBr é só alerta). Recusa `indAltoDesemp`, que o XSD do evento não tem. */
function infPagEvento(lista: InfPagEvento[]): string {
  limite('infPag', lista, 1, Infinity);
  if (lista.some((x) => (x as InfPag).indAltoDesemp !== undefined)) throw new ErroDFe('validacao', 'indAltoDesemp não existe no evento de pagamento');
  return gerarInfPag(lista);
}

const cinco = (nome: string, n: number) => {
  if (!Number.isInteger(n) || n < 1 || n > 99999) throw new ErroDFe('validacao', `${nome} deve ser um inteiro de 1 a 99999`);
  return String(n).padStart(5, '0');
};

export interface PedidoPagamentoOperacao extends PedidoEvento {
  nProt: string;
  infViagens: { qtdViagens: number; nroViagem: number };
  infPag: InfPagEvento[];
}

export function gerarEventoPagamentoOperacao(p: PedidoPagamentoOperacao): string {
  const det = grupo('evPagtoOperMDFe', [
    tag('descEvento', 'Pagamento Operacao MDF-e', OB), tag('nProt', protocolo('nProt', p.nProt), OB),
    grupo('infViagens', [tag('qtdViagens', cinco('qtdViagens', p.infViagens.qtdViagens), OB), tag('nroViagem', cinco('nroViagem', p.infViagens.nroViagem), OB)]),
    infPagEvento(p.infPag),
  ]);
  return gerarEvento(p.chave, p.tpAmb, '110116', p.nSeqEvento ?? 1, det, p.dhEvento);
}

export const pagamentoOperacao = (p: PedidoPagamentoOperacao, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> =>
  enviarEvento(gerarEventoPagamentoOperacao(p), p.chave, p.tpAmb, cert, timeoutMs);

export interface PedidoConfirmacaoServico extends PedidoEvento { nProt: string }

export function gerarEventoConfirmacaoServico(p: PedidoConfirmacaoServico): string {
  const det = grupo('evConfirmaServMDFe', [tag('descEvento', 'Confirmacao Servico Transporte', OB), tag('nProt', protocolo('nProt', p.nProt), OB)]);
  return gerarEvento(p.chave, p.tpAmb, '110117', p.nSeqEvento ?? 1, det, p.dhEvento);
}

export const confirmarServico = (p: PedidoConfirmacaoServico, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> =>
  enviarEvento(gerarEventoConfirmacaoServico(p), p.chave, p.tpAmb, cert, timeoutMs);

export interface PedidoAlteracaoPagamento extends PedidoEvento { nProt: string; infPag: InfPagEvento[] }

export function gerarEventoAlteracaoPagamento(p: PedidoAlteracaoPagamento): string {
  const det = grupo('evAlteracaoPagtoServMDFe', [
    tag('descEvento', 'Alteracao Pagamento Servico MDFe', OB), tag('nProt', protocolo('nProt', p.nProt), OB), infPagEvento(p.infPag),
  ]);
  return gerarEvento(p.chave, p.tpAmb, '110118', p.nSeqEvento ?? 1, det, p.dhEvento);
}

export const alterarPagamento = (p: PedidoAlteracaoPagamento, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> =>
  enviarEvento(gerarEventoAlteracaoPagamento(p), p.chave, p.tpAmb, cert, timeoutMs);
