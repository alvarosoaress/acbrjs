import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { limparTexto } from '../comum/util.ts';
import { esc, lerTag } from '../comum/xml.ts';
import { grupoDe, tomadorDoXML } from './contingencia.ts';
import { enviarEvento, gerarEvento, type RetornoEvento } from './evento.ts';
import { chaveDoXML } from './qrcode.ts';

export interface OpcoesEPEC {
  /** 15 a 255 caracteres. */
  xJust: string;
  dhEvento?: Date;
  timeoutMs?: number;
}

const exigir = (v: string | undefined, campo: string): string => {
  if (!v) throw new ErroDFe('validacao', `Campo obrigatório vazio no EPEC: ${campo}`);
  return v;
};

/**
 * Evento EPEC (110113) sem assinatura, tirado do próprio CT-e (tpEmis 4), para os valores baterem com o
 * CT-e transmitido depois. Ordem do `evEPECCTe_v4.00.xsd` e de `Gerar_Evento_EPEC` do ACBr.
 */
export function gerarEPEC(xmlCTe: string, opcoes: OpcoesEPEC): string {
  const chave = chaveDoXML(xmlCTe);
  if (chave[34] !== '4') throw new ErroDFe('validacao', `EPEC só para CT-e com tpEmis 4; a chave tem ${chave[34]}`);
  const ide = grupoDe(xmlCTe, 'ide');
  const tpCTe = lerTag(ide, 'tpCTe');
  if (tpCTe !== '0') throw new ErroDFe('validacao', `EPEC só para CT-e normal (tpCTe 0); o CT-e tem ${tpCTe}`);
  const xJust = limparTexto(opcoes.xJust);
  if (xJust.length < 15 || xJust.length > 255) throw new ErroDFe('validacao', 'xJust deve ter de 15 a 255 caracteres');

  const t = tomadorDoXML(xmlCTe);
  const documento = t.CNPJ ? `<CNPJ>${t.CNPJ}</CNPJ>` : t.CPF ? `<CPF>${t.CPF}</CPF>` : '<CNPJ>00000000000000</CNPJ>';
  const icms = ['ICMS00', 'ICMS20', 'ICMS90'].map((g) => lerTag(grupoDe(xmlCTe, g), 'vICMS')).find(Boolean)
    ?? lerTag(grupoDe(xmlCTe, 'ICMSOutraUF'), 'vICMSOutraUF') ?? '0.00';
  const det =
    `<descEvento>EPEC</descEvento><xJust>${esc(xJust)}</xJust>` +
    `<vICMS>${icms}</vICMS><vICMSST>${lerTag(grupoDe(xmlCTe, 'ICMS60'), 'vICMSSTRet') ?? '0.00'}</vICMSST>` +
    `<vTPrest>${exigir(lerTag(grupoDe(xmlCTe, 'vPrest'), 'vTPrest'), 'vTPrest')}</vTPrest>` +
    `<vCarga>${lerTag(grupoDe(xmlCTe, 'infCarga'), 'vCarga') ?? '0.00'}</vCarga>` +
    `<toma4><toma>${t.toma}</toma><UF>${t.UF}</UF>${documento}${t.IE ? `<IE>${t.IE}</IE>` : ''}</toma4>` +
    `<modal>${exigir(lerTag(ide, 'modal'), 'modal')}</modal><UFIni>${exigir(lerTag(ide, 'UFIni'), 'UFIni')}</UFIni>` +
    `<UFFim>${exigir(lerTag(ide, 'UFFim'), 'UFFim')}</UFFim><tpCTe>0</tpCTe><dhEmi>${exigir(lerTag(ide, 'dhEmi'), 'dhEmi')}</dhEmi>`;
  const tpAmb = lerTag(ide, 'tpAmb') === '1' ? '1' : '2';
  return gerarEvento(chave, tpAmb, '110113', 1, `<evEPECCTe>${det}</evEPECCTe>`, opcoes.dhEvento);
}

/**
 * Registra o EPEC no `RecepcaoEventoAN` da UF da chave. Com sucesso, transmita depois o mesmo XML com
 * `autorizar(xmlCTe, …)`, que vai à UF (o tpEmis 4 não é SVC).
 */
export function enviarEPEC(xmlCTe: string, cert: Certificado, opcoes: OpcoesEPEC): Promise<RetornoEvento> {
  const evento = gerarEPEC(xmlCTe, opcoes);
  return enviarEvento(evento, chaveDoXML(xmlCTe), lerTag(evento, 'tpAmb') === '1' ? '1' : '2', cert, opcoes.timeoutMs, false, 'RecepcaoEventoAN');
}
