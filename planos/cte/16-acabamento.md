# Parte 16: acabamento e 3.0.0

**Objetivo:** documentação fechada e a versão 3.0.0 pronta para publicar, com o CT-e modelo 57 completo em `acbrjs/cte` e o OS em `acbrjs/cteos`.

**Pré-requisito:** partes 01 a 15 prontas em `planos/cte/PROGRESSO.md`, inclusive as aprovações dos PDF (13, 14, 15).

## Ler antes

- `planos/cte/PROGRESSO.md` inteiro: desvios, pendências, CT-e emitidos
- `CLAUDE.md` §Publicar nova versão (passos 1 a 6) e o comando `/publicar`
- `planos/bpetm/06-acabamento.md` e `planos/nfse/08-acabamento.md`: o que um acabamento já cobriu

## Interfaces

- **Consome:** a API pública de `src/cte/index.ts` e `src/cte/os/index.ts` como as partes 01 a 15 deixaram.
- **Produz:** nada de código novo.

## Entregas

1. **Conferência da API:** `test/cte/entradas.test.ts` (parte 01) passa a listar todos os nomes de valor de `acbrjs/cte` (partes 02 a 15) e de `acbrjs/cteos` (13 da parte 01 + o que as partes 08 a 15 reexportaram para o 67). Nome que existe sem estar no teste falha o teste.
2. **`CLAUDE.md` da raiz:**
   - "O que é": o CT-e modelo 57 e o Simplificado.
   - Estrutura: `src/cte/` família + 57, `src/cte/os/`, `test/cte/`, `test/cteos/`.
   - "Como funciona": o fluxo da autorização do 57 (`CTeRecepcaoSincV4`, `cteProc`) e do Simplificado.
   - "Regras de ouro": a regra de import entre `src/cte/` e `src/cte/os/`.
   - Guia de diagnóstico: os sintomas novos anotados em `PROGRESSO.md`.
   - "O que NUNCA fazer": `CTE_*` e `CTEOS_*` reais em loop, distribuição e cadastro em produção.
   - Glossário: `toma3`/`toma4`, `infCTeNorm`, `docAnt`, modais, EPEC do CT-e, Simplificado.
   - "Perguntas em aberto": as pendências de teste real.
3. **`src/CLAUDE.md`, `test/CLAUDE.md`, `schemas/CLAUDE.md`, `data/CLAUDE.md`:** o modelo 57 em cada tabela. Em `src/CLAUDE.md`, a tabela de serviços do 57, com chave do `.ini`, namespace e ação, como as da NF-e e do BP-e.
4. **`README.md`:**
   - exemplo de ponta a ponta do 57: gerar, autorizar, consultar, cancelar, DACTE;
   - um evento de entrega e a distribuição;
   - a seção do OS já com `acbrjs/cteos`;
   - as rotas `/cte/*` do servidor.

   Os exemplos passam no `tsc`.
5. **`.claude/skills/atualizar-acbr/SKILL.md`:** escopo do CT-e 57 (arquivos do ACBr e do acbrjs), tirando "modais além do `rodoOS`" e "EPEC" da lista de fora.
6. **`CHANGELOG.md`:** a seção `## [Não publicado]` da parte 01 vira `## [3.0.0] - AAAA-MM-DD`. Na ordem:
   - `### Quebras`: o passo a passo de migração do OS e das variáveis;
   - `### Novidades`: o 57, o Simplificado, os eventos, a distribuição, o cadastro, os DACTE e as rotas;
   - `### Correções`, se houver.

   Comportamento visto por quem usa, não refatoração.
7. **`planos/cte/PROGRESSO.md` fechado:** partes, desvios, CT-e emitidos (chave e protocolo ficam em `saida/`, não no arquivo), pendências.

## Testes

- `test/cte/entradas.test.ts` ampliado (entrega 1).
- `npm test`, `npm run typecheck`, `npm run build`; `dist/cte/index.js` e `dist/cte/os/index.js` com os `.d.ts`.
- `npm pack --dry-run`: o pacote leva `schemas/cte/` com os XSD novos e nenhum arquivo de `test/` ou `saida/`.

## Passos

- [ ] Ampliar `test/cte/entradas.test.ts`; rodar e corrigir o que faltar exportar.
- [ ] Entregas 2 a 5 (documentação).
- [ ] `npm test`, `npm run typecheck`, `npm run build`, `npm pack --dry-run`.
- [ ] Entrega 6 (`CHANGELOG`) e entrega 7 (`PROGRESSO.md`).
- [ ] `git diff --cached` sem dado real (regra 15). Commit: `docs: acabamento do CT-e modelo 57`.
- [ ] **Parar e pedir ao usuário** para rodar `/publicar` (ou autorizar `npm version major`, `npm publish`, `git push --follow-tags` e o release). Versão publicada é imutável; nada vai ao npm sem o ok dele.

## Fora desta parte

Código novo; rotas HTTP além das do `00`; GTV-e.

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes; documentação e `CHANGELOG` prontos; o usuário avisado para publicar a 3.0.0.
