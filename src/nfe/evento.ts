import type { Certificado } from '../comum/certificado.ts';
import { ErroDFe } from '../comum/erros.ts';
import { urlServico, type Autorizador } from '../comum/servicos.ts';
import { chamar } from '../comum/soap.ts';
import { dataHoraUF, ufDoCodigo } from '../comum/util.ts';
import { lerTag } from '../comum/xml.ts';

export const NS = 'http://www.portalfiscal.inf.br/nfe';

export interface DadosEvento {
  chave: string;
  tpAmb: '1' | '2';
  tpEvento: string;
  nSeqEvento: number;
  /** Conteúdo de `detEvento`, já montado. */
  det: string;
  /** Autor do evento. Sem ele, o CNPJ da chave. */
  cnpj?: string;
  /** Órgão que recebe. Sem ele, a UF da chave; 91 é o Ambiente Nacional. */
  cOrgao?: number;
  dhEvento?: Date;
}

export interface RetornoEvento {
  /** cStat 135 ou 136 (registrado) ou 155 (cancelamento fora de prazo) no `retEvento`. */
  sucesso: boolean;
  /** O do `retEvento`; sem ele, o do lote. 573: o evento já estava registrado. */
  cStat: number;
  xMotivo: string;
  /** Protocolo do evento. */
  nProt?: string;
  /** Registro do evento na SEFAZ, como veio. */
  dhRegEvento?: string;
  /** procEventoNFe, só com sucesso. */
  xmlProc?: string;
  xmlEvento: string;
  xmlRetorno: string;
}

/** `<evento>` sem assinatura. Assine `infEvento` antes de enviar. */
export function gerarEvento(e: DadosEvento): string {
  if (!/^\d{44}$/.test(e.chave)) throw new ErroDFe('validacao', `Chave inválida: ${e.chave}`);
  const cOrgao = e.cOrgao ?? Number(e.chave.slice(0, 2));
  const cnpj = e.cnpj?.replace(/[^0-9A-Za-z]/g, '').toUpperCase() || e.chave.slice(6, 20);
  // 90 e 91 não são UF: o ACBr usa o horário de Brasília (GetUTCUF).
  const uf = cOrgao >= 90 ? 'DF' : ufDoCodigo(cOrgao);
  return (
    `<evento xmlns="${NS}" versao="1.00">` +
    `<infEvento Id="ID${e.tpEvento}${e.chave}${String(e.nSeqEvento).padStart(2, '0')}">` +
    `<cOrgao>${cOrgao}</cOrgao><tpAmb>${e.tpAmb}</tpAmb><CNPJ>${cnpj}</CNPJ><chNFe>${e.chave}</chNFe>` +
    `<dhEvento>${dataHoraUF(e.dhEvento ?? new Date(), uf)}</dhEvento>` +
    `<tpEvento>${e.tpEvento}</tpEvento><nSeqEvento>${e.nSeqEvento}</nSeqEvento><verEvento>1.00</verEvento>` +
    `<detEvento versao="1.00">${e.det}</detEvento></infEvento></evento>`
  );
}

export interface EnvioEvento {
  tpAmb: '1' | '2';
  /** UF da chave, ou `'AN'` para os eventos do Ambiente Nacional. */
  autorizador: Autorizador;
  cert: Certificado;
  timeoutMs?: number;
}

/** Monta o `envEvento` com o evento já assinado, envia e lê o retorno. */
export async function enviarEvento(xmlAssinado: string, o: EnvioEvento): Promise<RetornoEvento> {
  const corpo = `<envEvento xmlns="${NS}" versao="1.00"><idLote>${Date.now()}</idLote>${xmlAssinado}</envEvento>`;
  const xmlRetorno = await chamar({
    doc: 'nfe',
    url: urlServico('NFe', o.autorizador, o.tpAmb, 'RecepcaoEvento'),
    servico: 'NFeRecepcaoEvento4',
    acao: 'nfeRecepcaoEvento',
    corpo,
    cert: o.cert,
    timeoutMs: o.timeoutMs,
  });
  return lerRetornoEvento(xmlRetorno, xmlAssinado);
}

/** Lê o `retEnvEvento`. O lote vem com 128; o resultado do evento está no `retEvento`. */
export function lerRetornoEvento(xmlRetorno: string, xmlEvento: string): RetornoEvento {
  const retEvento = xmlRetorno.match(/<retEvento[\s>][\s\S]*?<\/retEvento>/)?.[0];
  const fonte = retEvento ?? xmlRetorno;
  const cStat = Number(lerTag(fonte, 'cStat'));
  const sucesso = !!retEvento && [135, 136, 155].includes(cStat);
  return {
    sucesso,
    cStat,
    xMotivo: lerTag(fonte, 'xMotivo') ?? '',
    nProt: retEvento && lerTag(retEvento, 'nProt'),
    dhRegEvento: retEvento && lerTag(retEvento, 'dhRegEvento'),
    xmlProc: sucesso ? `<procEventoNFe versao="1.00" xmlns="${NS}">${xmlEvento}${retEvento}</procEventoNFe>` : undefined,
    xmlEvento,
    xmlRetorno,
  };
}
