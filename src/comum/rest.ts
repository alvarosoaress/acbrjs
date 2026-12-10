import type { Certificado } from './certificado.ts';
import { ErroDFe } from './erros.ts';
import { comVagaDoCertificado, enviarHttps } from './soap.ts';

export interface Requisicao {
  url: string;
  metodo: 'GET' | 'POST';
  cert: Certificado;
  /** Vai como JSON. */
  corpo?: unknown;
  timeoutMs?: number;
}

/**
 * REST com JSON e certificado do cliente, na mesma fila por certificado do SOAP.
 * 2xx e 4xx com JSON voltam como resultado: o 400 traz os erros, quem lê é o serviço.
 * 5xx, corpo que não é JSON, tempo e rede lançam `ErroDFe`.
 */
export function requisitar(r: Requisicao): Promise<{ status: number; json: unknown }> {
  return comVagaDoCertificado(r.cert, async () => {
    const { status, texto } = await enviarHttps({
      url: r.url,
      metodo: r.metodo,
      cert: r.cert,
      cabecalhos: { 'Content-Type': 'application/json', Accept: 'application/json' },
      corpo: r.corpo === undefined ? undefined : JSON.stringify(r.corpo),
      timeoutMs: r.timeoutMs,
    });
    if (status >= 500) throw new ErroDFe('sefaz', `HTTP ${status} em ${r.url}: ${texto.slice(0, 500)}`);
    try {
      return { status, json: JSON.parse(texto) as unknown };
    } catch {
      throw new ErroDFe('sefaz', `Resposta sem JSON (HTTP ${status}) em ${r.url}: ${texto.slice(0, 500)}`);
    }
  });
}
