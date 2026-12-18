import { readFileSync } from 'node:fs';
import { Agent, request } from 'node:https';
import { getCACertificates } from 'node:tls';
import type { Certificado } from './certificado.ts';
import { ErroDFe } from './erros.ts';
import { vagas } from './vagas.ts';

/** Documento: define o namespace do WSDL e o elemento `<doc>DadosMsg`. */
export type Doc = 'cte' | 'nfe' | 'bpe' | 'mdfe';

const nsWsdl = (doc: Doc, servico: string) => `http://www.portalfiscal.inf.br/${doc}/wsdl/${servico}`;

export interface Chamada {
  doc: Doc;
  url: string;
  /** Nome do serviço no namespace, ex.: `CTeStatusServicoV4`. */
  servico: string;
  /** Operação, ex.: `cteStatusServicoCT`. */
  acao: string;
  /** XML de dados, sem declaração. */
  corpo: string;
  cert: Certificado;
  timeoutMs?: number;
  /** Prefixo do envelope. O MT recusa `soap12` no evento e exige `soap`, com o mesmo namespace. */
  prefixo?: 'soap12' | 'soap';
  /** Põe `<doc>DadosMsg` dentro de um elemento com o nome da ação, como pede a distribuição DF-e. */
  embrulhar?: boolean;
  /** Conteúdo interno do header SOAP (`<doc>CabecMsg`), ex.: `<cUF>…</cUF><versaoDados>…</versaoDados>`. Sem ele, o envelope não tem header. */
  cabecalho?: string;
}

// Boa parte das SEFAZ (SP, SVRS, PR, MT…) usa a raiz ICP-Brasil v10, que não vem no Node nem no
// Linux. Ela vai junto em data/ (SHA-1 6C155ED7…B290, conferida com a do ITI). 'default' inclui
// NODE_EXTRA_CA_CERTS, para uma raiz nova sem publicar versão; 'system' traz as do Windows.
const ICP_BRASIL_V10 = readFileSync(new URL('../../data/icp-brasil-v10.pem', import.meta.url), 'ascii');
// A homologação do Ambiente Nacional (hom1.nfe.fazenda.gov.br) manda só o certificado do servidor,
// sem esta intermediária; o Node não a busca pela URL do emissor, como o Windows faz.
const SERPRO_AR46 = readFileSync(new URL('../../data/serpro-ar46-ov-tls-ca-2025.pem', import.meta.url), 'ascii');
const CAS = [...getCACertificates('default'), ...getCACertificates('system'), ICP_BRASIL_V10, SERPRO_AR46];

/**
 * Envelope SOAP 1.2, sem header como o ACBr monta para a versão 4.00; com `cabecalho`, o header `<doc>CabecMsg`.
 * Com `acao`, o corpo vai em `<acao xmlns="…"><docDadosMsg>…</docDadosMsg></acao>`.
 */
export function envelope(doc: Doc, servico: string, corpo: string, p: 'soap12' | 'soap' = 'soap12', acao?: string, cabecalho?: string): string {
  const ns = `xmlns="${nsWsdl(doc, servico)}"`;
  const dados = acao
    ? `<${acao} ${ns}><${doc}DadosMsg>${corpo}</${doc}DadosMsg></${acao}>`
    : `<${doc}DadosMsg ${ns}>${corpo}</${doc}DadosMsg>`;
  return (
    `<${p}:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ` +
    `xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:${p}="http://www.w3.org/2003/05/soap-envelope">` +
    (cabecalho ? `<${p}:Header><${doc}CabecMsg ${ns}>${cabecalho}</${doc}CabecMsg></${p}:Header>` : '') +
    `<${p}:Body>${dados}</${p}:Body></${p}:Envelope>`
  );
}

/**
 * Conteúdo de `<acaoResult>` (CT-e, distribuição) ou de `<…ResultMsg>` (NF-e 4.00, BP-e).
 * O evento do Ambiente Nacional responde `<nfeRecepcaoEventoNFResult>`: aceita sufixo antes de `Result`.
 * A autorização do BP-e TM responde `<bpeResultTMMsg>`: aceita sufixo entre `Result` e `Msg`.
 */
export function extrairResultado(resposta: string, acao: string): string {
  const m = resposta.match(new RegExp(`<(?:\\w+:)?(${acao}\\w*Result|\\w+Result\\w*Msg)[^>]*>([\\s\\S]*?)</(?:\\w+:)?\\1>`));
  if (!m) throw new ErroDFe('sefaz', `Resposta sem ${acao}Result: ${resposta.slice(0, 500)}`);
  return m[2]!;
}

// Teste de carga em MG homologação: a SEFAZ atende ~5,5 CT-e/s por emitente. Acima disso a
// resposta passa de 30 s e o documento fica sem retorno. O certificado identifica o emitente.
// ponytail: fila na memória e sem teto; fila persistente se houver várias instâncias ou picos longos.
export const ENVIOS_POR_CERTIFICADO = 5;
const porCertificado = new Map<string, ReturnType<typeof vagas>>();

export function comVagaDoCertificado<T>(cert: Certificado, fn: () => Promise<T>): Promise<T> {
  let comVaga = porCertificado.get(cert.certPEM);
  if (!comVaga) porCertificado.set(cert.certPEM, (comVaga = vagas(ENVIOS_POR_CERTIFICADO)));
  return comVaga(fn);
}

/**
 * Envia por HTTPS com o certificado do cliente e devolve o conteúdo de `<…Result>`.
 * No máximo `ENVIOS_POR_CERTIFICADO` por vez; o tempo limite só conta depois de sair da fila.
 */
export function chamar(c: Chamada): Promise<string> {
  return comVagaDoCertificado(c.cert, () => enviar(c));
}

async function enviar(c: Chamada): Promise<string> {
  const { status, texto } = await enviarHttps({
    url: c.url,
    metodo: 'POST',
    cert: c.cert,
    cabecalhos: {
      'Content-Type': 'application/soap+xml; charset=utf-8',
      SOAPAction: `"${nsWsdl(c.doc, c.servico)}/${c.acao}"`,
    },
    corpo: envelope(c.doc, c.servico, c.corpo, c.prefixo, c.embrulhar ? c.acao : undefined, c.cabecalho),
    timeoutMs: c.timeoutMs,
  });
  if (status !== 200) throw new ErroDFe('sefaz', `HTTP ${status} em ${c.url}: ${texto.slice(0, 500)}`);
  return extrairResultado(texto, c.acao);
}

export interface Envio {
  url: string;
  metodo: 'GET' | 'POST';
  cert: Certificado;
  cabecalhos: Record<string, string>;
  corpo?: string;
  timeoutMs?: number;
}

/** HTTPS com o certificado do cliente, sem fila. Devolve qualquer status; tempo e rede lançam `ErroDFe`. */
export function enviarHttps(e: Envio): Promise<{ status: number; texto: string }> {
  const corpo = e.corpo === undefined ? undefined : Buffer.from(e.corpo, 'utf8');
  // Chave e certificado em PEM: o OpenSSL 3 do Node pode recusar o PFX original com cifra antiga.
  const agent = new Agent({
    key: e.cert.chavePEM,
    cert: e.cert.certPEM,
    minVersion: 'TLSv1.2',
    ca: CAS,
  });
  const timeout = e.timeoutMs ?? 30_000;
  const headers = corpo ? { ...e.cabecalhos, 'Content-Length': corpo.length } : e.cabecalhos;
  return new Promise((resolve, reject) => {
    const req = request(e.url, { method: e.metodo, agent, headers, timeout }, (res) => {
      const partes: Buffer[] = [];
      res.on('data', (p: Buffer) => partes.push(p));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, texto: Buffer.concat(partes).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new ErroDFe('tempo', `Tempo esgotado (${timeout} ms) em ${e.url}`)));
    req.on('error', (err: NodeJS.ErrnoException) => {
      if (err instanceof ErroDFe) return reject(err);
      const dica = err.code === 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY' || err.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE'
        ? ' A cadeia do servidor não fecha com as CAs confiáveis (ICP-Brasil v10 e SERPRO AR46 já vão em data/); aponte NODE_EXTRA_CA_CERTS para o PEM da raiz ou intermediária que faltou.'
        : '';
      reject(new ErroDFe('conexao', `Falha de conexão com ${e.url} (${err.code ?? err.message}).${dica}`, { cause: err }));
    });
    req.end(corpo);
  });
}
