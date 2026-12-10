/** Roda no máximo `limite` tarefas por vez; as demais esperam em ordem de chegada. */
export function vagas(limite: number) {
  let ativas = 0;
  const fila: (() => void)[] = [];
  return async function comVaga<T>(fn: () => Promise<T>): Promise<T> {
    // Quem libera passa a vaga direto ao próximo da fila, sem decrementar.
    if (ativas < limite) ativas++;
    else await new Promise<void>((r) => fila.push(r));
    try {
      return await fn();
    } finally {
      const proximo = fila.shift();
      if (proximo) proximo();
      else ativas--;
    }
  };
}
