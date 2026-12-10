# Parte 06: acabamento

**Objetivo:** documentação e build prontos para a camada usar `acbrjs/bpe`.

## Entregas

1. `npm run build`: `dist/bpe/index.js` e `.d.ts` gerados.
2. `CLAUDE.md` da raiz: BP-e TM no "O que é", estrutura (`src/bpe/`, `schemas/bpe/`, `data/ACBrBPeServicos.ini`), fluxo da autorização, sintomas novos no guia de diagnóstico, chave reservada em "O que NUNCA fazer", variáveis `BPE_*`.
3. `src/CLAUDE.md`, `test/CLAUDE.md`, `schemas/CLAUDE.md`, `data/CLAUDE.md`: o BP-e em cada tabela.
4. `README.md`: exemplo de ponta a ponta do BP-e TM (gerar, autorizar, consultar, cancelar, DABPe).
5. `PROGRESSO.md` do BP-e TM fechado: partes, desvios, documentos emitidos, pendências.

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes. A rota na camada de regras do cliente é outro trabalho.
