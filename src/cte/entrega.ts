// Eventos de entrega do CT-e modelo 57: comprovante (110180) e insucesso (110190), com os cancelamentos (110181, 110191).
import { createHash } from 'node:crypto';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { dataHoraUF, ufDoCodigo, type UF } from '../comum/util.ts';
import { grupo, tag } from '../comum/xml.ts';
import { enviarEvento, gerarEvento, protocolo, textoEvento, type PedidoEvento, type RetornoEvento } from './evento.ts';

const OB = { obrigatorio: true };

export interface PedidoComprovanteEntrega extends PedidoEvento {
  /** Protocolo de autorização do CT-e (15 dígitos). */
  nProt: string;
  dhEntrega: Date;
  /** 2 a 20 caracteres. */
  nDoc: string;
  /** 2 a 60 caracteres. */
  xNome: string;
  latitude?: number;
  longitude?: number;
  /** `hashEntrega(chave, imagem)`. */
  hashEntrega: string;
  dhHashEntrega: Date;
  /** Chaves das NF-e entregues, até 2000. */
  infEntrega?: string[];
  /** UF do fuso das datas; sem ela, a da chave. */
  ufEntrega?: UF;
}

export interface PedidoCancelamentoComprovante extends PedidoEvento {
  nProt: string;
  /** Protocolo do evento de comprovante a cancelar. */
  nProtCE: string;
}

export interface PedidoInsucessoEntrega extends PedidoEvento {
  nProt: string;
  dhTentativaEntrega: Date;
  /** 1 a 999. */
  nTentativa?: number;
  /** 1 não encontrado, 2 recusa, 3 endereço inexistente, 4 outro (exige `xJustMotivo`). */
  tpMotivo: '1' | '2' | '3' | '4';
  /** 15 a 256 caracteres; só sai com `tpMotivo` 4. */
  xJustMotivo?: string;
  latitude?: number;
  longitude?: number;
  /** Com `dhHashTentativaEntrega`: os dois ou nenhum. */
  hashTentativaEntrega?: string;
  dhHashTentativaEntrega?: Date;
  infEntrega?: string[];
  ufEntrega?: UF;
}

export interface PedidoCancelamentoInsucesso extends PedidoEvento {
  nProt: string;
  /** Protocolo do evento de insucesso a cancelar. */
  nProtIE: string;
}

/** SHA-1 em base64 de `chave + base64(arquivo)` (`CalcularHashDados` do ACBr): 28 caracteres. */
export function hashEntrega(chave: string, arquivo: Uint8Array): string {
  return createHash('sha1').update(chave + Buffer.from(arquivo).toString('base64')).digest('base64');
}

const coordenada = (nome: string, v: number | undefined, limite: number): string | undefined => {
  if (v === undefined) return undefined;
  if (!Number.isFinite(v) || Math.abs(v) > limite) throw new ErroDFe('validacao', `${nome} deve estar entre -${limite} e ${limite}`);
  return v.toFixed(6); // texto antes de tag(): ele descartaria o 0
};

const hash = (nome: string, v: string): string => {
  if (!/^[A-Za-z0-9+/]{27}=$/.test(v)) throw new ErroDFe('validacao', `${nome} deve ter 28 caracteres base64`);
  return v;
};

const chavesNFe = (lista: string[] = []) => {
  if (lista.length > 2000) throw new ErroDFe('validacao', 'infEntrega aceita até 2000 chaves');
  return lista.map((c) => {
    if (!/^\d{44}$/.test(c)) throw new ErroDFe('validacao', `chNFe deve ter 44 dígitos: ${c}`);
    return grupo('infEntrega', [tag('chNFe', c, OB)]);
  });
};

const fuso = (p: { chave: string; ufEntrega?: UF }) => p.ufEntrega ?? ufDoCodigo(Number(p.chave.slice(0, 2)));

const evento = (p: PedidoEvento, tpEvento: string, ev: string, conteudo: string) =>
  gerarEvento(p.chave, p.tpAmb, tpEvento, p.nSeqEvento ?? 1, `<${ev}>${conteudo}</${ev}>`, p.dhEvento);

/** eventoCTe do comprovante de entrega (110180), sem assinatura. */
export function gerarEventoComprovanteEntrega(p: PedidoComprovanteEntrega): string {
  const uf = fuso(p);
  return evento(p, '110180', 'evCECTe', [
    '<descEvento>Comprovante de Entrega do CT-e</descEvento>',
    tag('nProt', protocolo('nProt', p.nProt), OB),
    tag('dhEntrega', dataHoraUF(p.dhEntrega, uf), OB),
    tag('nDoc', textoEvento('nDoc', p.nDoc, 2, 20), OB),
    tag('xNome', textoEvento('xNome', p.xNome, 2, 60), OB),
    tag('latitude', coordenada('latitude', p.latitude, 90)),
    tag('longitude', coordenada('longitude', p.longitude, 180)),
    tag('hashEntrega', hash('hashEntrega', p.hashEntrega), OB),
    tag('dhHashEntrega', dataHoraUF(p.dhHashEntrega, uf), OB),
    ...chavesNFe(p.infEntrega),
  ].join(''));
}

/** eventoCTe do cancelamento do comprovante (110181), sem assinatura. */
export function gerarEventoCancelamentoComprovante(p: PedidoCancelamentoComprovante): string {
  return evento(p, '110181', 'evCancCECTe', [
    '<descEvento>Cancelamento do Comprovante de Entrega do CT-e</descEvento>',
    tag('nProt', protocolo('nProt', p.nProt), OB),
    tag('nProtCE', protocolo('nProtCE', p.nProtCE), OB),
  ].join(''));
}

/** eventoCTe do insucesso na entrega (110190), sem assinatura. */
export function gerarEventoInsucessoEntrega(p: PedidoInsucessoEntrega): string {
  const uf = fuso(p);
  if (!['1', '2', '3', '4'].includes(p.tpMotivo)) throw new ErroDFe('validacao', `tpMotivo inválido: ${p.tpMotivo}`);
  if (p.nTentativa !== undefined && (!Number.isInteger(p.nTentativa) || p.nTentativa < 1 || p.nTentativa > 999)) {
    throw new ErroDFe('validacao', 'nTentativa deve ir de 1 a 999');
  }
  if ((p.hashTentativaEntrega === undefined) !== (p.dhHashTentativaEntrega === undefined)) {
    throw new ErroDFe('validacao', 'hashTentativaEntrega e dhHashTentativaEntrega saem juntos');
  }
  return evento(p, '110190', 'evIECTe', [
    '<descEvento>Insucesso na Entrega do CT-e</descEvento>',
    tag('nProt', protocolo('nProt', p.nProt), OB),
    tag('dhTentativaEntrega', dataHoraUF(p.dhTentativaEntrega, uf), OB),
    tag('nTentativa', p.nTentativa === undefined ? undefined : String(p.nTentativa).padStart(3, '0')),
    tag('tpMotivo', p.tpMotivo, OB),
    p.tpMotivo === '4' ? tag('xJustMotivo', textoEvento('xJustMotivo', p.xJustMotivo ?? '', 15, 256), OB) : '',
    tag('latitude', coordenada('latitude', p.latitude, 90)),
    tag('longitude', coordenada('longitude', p.longitude, 180)),
    tag('hashTentativaEntrega', p.hashTentativaEntrega === undefined ? undefined : hash('hashTentativaEntrega', p.hashTentativaEntrega)),
    tag('dhHashTentativaEntrega', p.dhHashTentativaEntrega && dataHoraUF(p.dhHashTentativaEntrega, uf)),
    ...chavesNFe(p.infEntrega),
  ].join(''));
}

/** eventoCTe do cancelamento do insucesso (110191), sem assinatura. */
export function gerarEventoCancelamentoInsucesso(p: PedidoCancelamentoInsucesso): string {
  return evento(p, '110191', 'evCancIECTe', [
    '<descEvento>Cancelamento do Insucesso de Entrega do CT-e</descEvento>',
    tag('nProt', protocolo('nProt', p.nProt), OB),
    tag('nProtIE', protocolo('nProtIE', p.nProtIE), OB),
  ].join(''));
}

const enviar = (xml: string, p: PedidoEvento, cert: Certificado, timeoutMs?: number) =>
  enviarEvento(xml, p.chave, p.tpAmb, cert, timeoutMs, p.svc);

// As funções são `async`: a recusa de validação vira rejeição da promessa, como nas demais.
export async function comprovanteEntrega(p: PedidoComprovanteEntrega, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return enviar(gerarEventoComprovanteEntrega(p), p, cert, timeoutMs);
}
export async function cancelarComprovanteEntrega(p: PedidoCancelamentoComprovante, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return enviar(gerarEventoCancelamentoComprovante(p), p, cert, timeoutMs);
}
export async function insucessoEntrega(p: PedidoInsucessoEntrega, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return enviar(gerarEventoInsucessoEntrega(p), p, cert, timeoutMs);
}
export async function cancelarInsucessoEntrega(p: PedidoCancelamentoInsucesso, cert: Certificado, timeoutMs?: number): Promise<RetornoEvento> {
  return enviar(gerarEventoCancelamentoInsucesso(p), p, cert, timeoutMs);
}
