import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { esc, lerTag } from '../comum/xml.ts';
import { enviarEvento, gerarEvento, type RetornoEvento } from './evento.ts';
import { chaveDoXML } from './gerar.ts';

export interface OpcoesEPEC {
  /** Versão do aplicativo que registra o EPEC. Sem ela, o `verProc` da nota. */
  verAplic?: string;
  dhEvento?: Date;
}

const grupoDe = (xml: string, nome: string) => xml.match(new RegExp(`<${nome}>[\\s\\S]*?</${nome}>`))?.[0] ?? '';

function exigir(valor: string | undefined, campo: string): string {
  if (!valor) throw new ErroDFe('validacao', `Campo obrigatório vazio no EPEC: ${campo}`);
  return valor;
}

/**
 * Evento EPEC (110140) sem assinatura, tirado da própria NF-e (tpEmis 4), para os valores baterem
 * com a nota transmitida depois. `cOrgao` 91 e `tpAutor` 1 (`Gerar_Evento_EPEC` do ACBr).
 */
export function gerarEPEC(xmlNFe: string, opcoes: OpcoesEPEC = {}): string {
  const chave = chaveDoXML(xmlNFe);
  if (chave[34] !== '4') throw new ErroDFe('validacao', `EPEC só para NF-e com tpEmis 4; a chave tem ${chave[34]}`);
  const ide = grupoDe(xmlNFe, 'ide');
  const emit = grupoDe(xmlNFe, 'emit');
  const dest = grupoDe(xmlNFe, 'dest');
  const tot = grupoDe(xmlNFe, 'ICMSTot');
  if (!dest) throw new ErroDFe('validacao', 'O EPEC exige o destinatário da NF-e');
  const ufDest = exigir(lerTag(dest, 'UF'), 'dest/UF');
  const idEstrangeiro = lerTag(dest, 'idEstrangeiro');
  const cnpj = lerTag(dest, 'CNPJ');
  const documento = idEstrangeiro !== undefined || ufDest === 'EX'
    ? `<idEstrangeiro>${esc(idEstrangeiro ?? '')}</idEstrangeiro>`
    : cnpj ? `<CNPJ>${cnpj}</CNPJ>` : `<CPF>${exigir(lerTag(dest, 'CPF'), 'dest/CPF')}</CPF>`;
  const ieDest = lerTag(dest, 'IE');
  const det =
    '<descEvento>EPEC</descEvento>' +
    `<cOrgaoAutor>${chave.slice(0, 2)}</cOrgaoAutor><tpAutor>1</tpAutor>` +
    `<verAplic>${esc(opcoes.verAplic ?? exigir(lerTag(ide, 'verProc'), 'verProc'))}</verAplic>` +
    `<dhEmi>${exigir(lerTag(ide, 'dhEmi'), 'dhEmi')}</dhEmi><tpNF>${exigir(lerTag(ide, 'tpNF'), 'tpNF')}</tpNF>` +
    `<IE>${exigir(lerTag(emit, 'IE'), 'emit/IE')}</IE>` +
    `<dest><UF>${ufDest}</UF>${documento}${ieDest ? `<IE>${ieDest}</IE>` : ''}` +
    `<vNF>${exigir(lerTag(tot, 'vNF'), 'vNF')}</vNF><vICMS>${exigir(lerTag(tot, 'vICMS'), 'vICMS')}</vICMS>` +
    `<vST>${exigir(lerTag(tot, 'vST'), 'vST')}</vST></dest>`;
  return gerarEvento({
    chave, tpAmb: lerTag(ide, 'tpAmb') === '1' ? '1' : '2', tpEvento: '110140', nSeqEvento: 1, det, cOrgao: 91, dhEvento: opcoes.dhEvento,
  });
}

/**
 * Registra o EPEC no Ambiente Nacional. Com sucesso, imprima o DANFE com `epec: { nProt, dhRegEvento }`
 * e transmita a mesma NF-e com `autorizar(xmlNFe, …)` quando a UF voltar.
 */
export function enviarEPEC(xmlNFe: string, cert: Certificado, opcoes: OpcoesEPEC & { timeoutMs?: number } = {}): Promise<RetornoEvento> {
  const xml = assinar(gerarEPEC(xmlNFe, opcoes), 'infEvento', cert);
  return enviarEvento(xml, { tpAmb: lerTag(xml, 'tpAmb') === '1' ? '1' : '2', autorizador: 'AN', cert, timeoutMs: opcoes.timeoutMs });
}
