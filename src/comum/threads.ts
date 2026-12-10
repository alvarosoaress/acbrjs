import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { ErroDFe, type TipoErro } from './erros.ts';
import { vagas } from './vagas.ts';

// Um PDF ocupa a thread por ~10 ms. Na thread principal, 96 DACTE/s com 400 CT-e na fila
// travaram o event loop por até 751 ms e a emissão caiu de 4,5 para 2,9 CT-e/s.
// Cada thread carrega o pdfmake e as fontes; o teto de 4 limita a memória.
// ponytail: tamanho fixo pelo número de núcleos; configurável se algum plano precisar de outro.
const TAMANHO = Math.max(1, Math.min(4, availableParallelism() - 1));
// .ts nos testes (Node sem compilar), .js no dist/.
const EXT = import.meta.url.slice(import.meta.url.lastIndexOf('.'));
const TRABALHADOR = new URL(`./trabalhador${EXT}`, import.meta.url);

const HEAP_MB = 96;
const livres: Worker[] = [];
const comVaga = vagas(TAMANHO);

function criar(): Worker {
  // Sem teto, cada thread deixa o heap crescer antes de coletar: 4 threads em carga contínua
  // somaram RSS de ~1 GB. Com este teto, ~350 MB estáveis e a mesma vazão (~280 DACTE/s).
  const w = new Worker(TRABALHADOR, { resourceLimits: { maxOldGenerationSizeMb: HEAP_MB, maxYoungGenerationSizeMb: 16 } });
  // Morta enquanto ociosa: sai da lista sem derrubar o processo com 'error' sem ouvinte.
  w.on('error', () => {});
  w.on('exit', () => {
    const i = livres.indexOf(w);
    if (i >= 0) livres.splice(i, 1);
  });
  return w;
}

interface Resposta { valor?: unknown; erro?: { name: string; message: string; stack?: string; tipo?: TipoErro } }

/**
 * Roda `funcao` do módulo `modulo` (a URL, `import.meta.url` de quem chama) numa worker thread.
 * Argumentos e resultado passam por cópia estruturada: Buffer chega lá como Uint8Array, e
 * Uint8Array volta como Buffer.
 */
export function naThread<T>(modulo: string, funcao: string, args: unknown[]): Promise<T> {
  return comVaga(() => new Promise<T>((resolver, rejeitar) => {
    const w = livres.pop() ?? criar();
    w.ref();
    const soltar = () => {
      w.off('message', mensagem);
      w.off('error', falha);
      w.off('exit', saida);
    };
    const mensagem = ({ valor, erro }: Resposta) => {
      soltar();
      // Ociosa não segura o processo aberto.
      w.unref();
      livres.push(w);
      if (erro) return rejeitar(reconstruir(erro));
      resolver((valor instanceof Uint8Array ? Buffer.from(valor.buffer, valor.byteOffset, valor.byteLength) : valor) as T);
    };
    // Erro fora do try do trabalhador (ex.: falta de memória): a thread morre e não volta à lista.
    const falha = (e: Error) => {
      soltar();
      rejeitar(e);
    };
    const saida = (codigo: number) => {
      soltar();
      // Falha interna, não fiscal: nenhum tipo do ErroDFe descreve uma thread que morreu.
      rejeitar(new Error(`Thread de PDF encerrou com código ${codigo}`));
    };
    w.on('message', mensagem);
    w.once('error', falha);
    w.once('exit', saida);
    w.postMessage({ modulo, funcao, args });
  }));
}

// O erro atravessa a thread como dados; volta com a mesma classe, mensagem e pilha.
function reconstruir(e: NonNullable<Resposta['erro']>): Error {
  const erro = e.tipo ? new ErroDFe(e.tipo, e.message) : new Error(e.message);
  erro.name = e.name;
  if (e.stack) erro.stack = e.stack;
  return erro;
}
