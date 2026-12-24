import { gzipSync } from 'node:zlib';
import { assinar } from '../comum/assinar.ts';
import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { autorizadorDaChave, urlServico } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { lerTag } from '../comum/xml.ts';
import { verificar } from './avisos.ts';
import { gerarMDFe } from './gerar.ts';
import type { MDFe } from './model.ts';
import { adicionarQRCode, chaveDoXML } from './qrcode.ts';
import { cabecalhoSoap } from './soap.ts';
import { validarMDFe } from './xsd.ts';

const LIMITE_BYTES = 2048 * 1024;

export interface ConfigEnvio {
  cert: Certificado;
  /** Valida no XSD antes de enviar e lança erro com a lista de problemas. */
  validarXSD?: boolean;
  timeoutMs?: number;
  /** Chamado com o XML final logo antes do envio: daqui em diante ele pode ter chegado à SEFAZ. */
  antesDeEnviar?: (xmlAssinado: string) => void;
}

export interface Autorizacao {
  /** `retMDFe` e `protMDFe` com cStat 100. */
  autorizado: boolean;
  /** cStat do protocolo; sem protocolo, o do retorno. */
  cStat: number;
  xMotivo: string;
  nProt?: string;
  chave: string;
  /** MDF-e assinado, com QR Code, como foi enviado. */
  xmlAssinado: string;
  /** mdfeProc: o MDF-e assinado mais o protMDFe, só quando autorizado. */
  xmlProc?: string;
  /** retMDFe como veio da SEFAZ. */
  xmlRetorno: string;
  /** Problemas que não impedem o envio (regras de negócio do ACBr, CNPJ, município, chave). */
  avisos: string[];
}

/**
 * Gera, assina, envia e lê o retorno. Rejeição volta como resultado, não como exceção.
 * Recebe também o XML já assinado, com QR Code, e o envia como está (mesma chave e mesmo cMDF): é o que a
 * contingência offline e o reenvio depois de `tempo`/`conexao` usam. Só aceita o `<MDFe>` de modelo 58.
 */
export async function autorizar(mdfe: MDFe | string, cfg: ConfigEnvio): Promise<Autorizacao> {
  const xmlAssinado = typeof mdfe === 'string' ? recortarMDFe(mdfe) : gerarAssinado(mdfe, cfg.cert);
  const tpAmb = lerTag(xmlAssinado, 'tpAmb') === '1' ? '1' : '2';
  const chave = chaveDoXML(xmlAssinado);

  if (cfg.validarXSD) {
    const erros = await validarMDFe(xmlAssinado);
    if (erros.length) throw new ErroDFe('validacao', `MDF-e inválido no XSD:\n${erros.join('\n')}`);
  }

  const corpo = gzipSync(Buffer.from(xmlAssinado, 'utf8')).toString('base64');
  if (corpo.length > LIMITE_BYTES) throw new ErroDFe('validacao', `Mensagem com ${corpo.length} bytes passa do limite de ${LIMITE_BYTES}`);

  // Antes do envio: um aviso que lance não pode perder uma autorização já enviada.
  const avisos = typeof mdfe === 'string' ? [] : verificar(mdfe);
  cfg.antesDeEnviar?.(xmlAssinado);
  const xmlRetorno = await chamar({
    doc: 'mdfe',
    url: urlServico('MDFe', autorizadorDaChave(chave), tpAmb, 'MDFeRecepcaoSinc', '3.00'),
    servico: 'MDFeRecepcaoSinc',
    acao: 'mdfeRecepcao',
    corpo,
    cert: cfg.cert,
    timeoutMs: cfg.timeoutMs,
    cabecalho: cabecalhoSoap(chave.slice(0, 2)),
  });

  return lerRetorno(xmlRetorno, xmlAssinado, avisos);
}

/** Recusa, antes de qualquer envio, o que não é `<MDFe>` de modelo 58; devolve só `<MDFe …>…</MDFe>` (sem declaração XML). */
function recortarMDFe(xml: string): string {
  const t = xml.trimStart().replace(/^<\?xml[^>]*\?>\s*/, '');
  if (!t.startsWith('<MDFe ')) throw new ErroDFe('validacao', 'Só o MDF-e modelo 58 (raiz <MDFe>) vai por esta função');
  const chave = chaveDoXML(t);
  if (chave.slice(20, 22) !== '58') throw new ErroDFe('validacao', `Chave não é de MDF-e modelo 58: modelo ${chave.slice(20, 22)}`);
  const fim = t.lastIndexOf('</MDFe>');
  if (fim < 0) throw new ErroDFe('validacao', 'XML sem </MDFe>');
  return t.slice(0, fim + '</MDFe>'.length);
}

/** MDF-e assinado e com QR Code, pronto para imprimir e transmitir. */
export function gerarAssinado(mdfe: MDFe, cert: Certificado): string {
  return adicionarQRCode(assinar(gerarMDFe(mdfe), 'infMDFe', cert), cert);
}

/** Lê o retMDFe e monta o mdfeProc quando autorizado (retorno e protocolo com cStat 100). */
export function lerRetorno(xmlRetorno: string, xmlAssinado: string, avisos: string[] = []): Autorizacao {
  const protMDFe = xmlRetorno.match(/<protMDFe[\s>][\s\S]*<\/protMDFe>/)?.[0];
  const lote = protMDFe ? xmlRetorno.replace(protMDFe, '') : xmlRetorno;
  const cStatLote = Number(lerTag(lote, 'cStat'));
  const fonte = protMDFe ?? xmlRetorno;
  const cStat = Number(lerTag(fonte, 'cStat'));
  // O ACBr aceita também 110, 150, 301 e 302 no protocolo (herança do CT-e); no MDF-e só o 100 autoriza.
  const autorizado = !!protMDFe && cStatLote === 100 && cStat === 100;
  return {
    autorizado,
    cStat,
    xMotivo: lerTag(fonte, 'xMotivo') ?? '',
    nProt: protMDFe && lerTag(protMDFe, 'nProt'),
    chave: chaveDoXML(xmlAssinado),
    xmlAssinado,
    xmlProc: autorizado
      ? `<mdfeProc xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00">${xmlAssinado}${protMDFe}</mdfeProc>`
      : undefined,
    xmlRetorno,
    avisos,
  };
}
