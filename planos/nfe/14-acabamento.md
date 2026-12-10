# Parte 14: acabamento

**Objetivo:** deixar a NF-e documentada e utilizável por uma camada de cliente a partir do `dist/`.

**Pré-requisito:** partes 01 a 13 prontas em `PROGRESSO.md` (ou as pendentes anotadas como fora).

## Ler antes

- `planos/nfe/PROGRESSO.md` inteiro: desvios e pendências acumulados
- `README.md`, `CLAUDE.md` da raiz, `src/CLAUDE.md`, `test/CLAUDE.md`, `schemas/CLAUDE.md`, `data/CLAUDE.md`
- `PLANO.md`, parte 8 (acabamento do CT-e)

## Entregas

1. **Mensagens de erro:** revisar cada `throw` de `src/nfe/`. Todos usam `ErroDFe` com `tipo`; a mensagem diz o campo e o que fazer.
2. **`avisos`:** conferir que `verificar(nfe)` cobre CNPJ/CPF do emitente e do destinatário, município e soma dos itens contra `ICMSTot/vProd`. Só o que vale para qualquer emitente.
3. **`src/nfe/index.ts`:** conferir que exporta tudo o que uma camada usa: `gerarNFe`, `autorizar`, `statusServico`, `consultar`, `cancelar`, `cartaCorrecao`, `inutilizar`, `manifestar`, `distribuicaoDFe`, `gerarDANFE`, `validarNFe`, `chaveDoXML`, os tipos do modelo.
4. **`README.md`:** seção da NF-e com exemplo de ponta a ponta (emitir, consultar, cancelar, DANFE), tabela de resultados e erros, e a seção de importação por NSU, que a parte I2 já escreveu (conferir).
5. **`CLAUDE.md` da raiz:**
   - "O que é" e "Estrutura": incluir `src/nfe/`, `schemas/nfe/`, `data/ACBrNFeServicos.ini`, `planos/nfe/`
   - fluxo da autorização da NF-e
   - sintomas novos na tabela de diagnóstico (os cStat vistos nas partes 08 a 11)
   - "Nunca sem aprovação": `NFE_EMITIR`, `NFE_CANCELAR`, `NFE_INUTILIZAR`, `NFE_MANIFESTAR`, `NFE_DISTRIBUICAO`, e a chave da NF-e reservada para consulta
   - glossário: `nfeProc`, `enviNFe`, NSU, Ambiente Nacional
   - perguntas em aberto vindas de `planos/nfe/PROGRESSO.md`
6. **`src/CLAUDE.md` e `test/CLAUDE.md`:** mapa dos módulos da NF-e e as variáveis `NFE_*`.
7. **`PROGRESSO.md` da raiz:** uma seção curta apontando para `planos/nfe/PROGRESSO.md`.
8. **Build:** `npm run build` e conferir que `dist/nfe/index.js` e `dist/nfe/index.d.ts` existem.

## Fora desta parte

Rotas da NF-e em `src/servidor.ts`. Camada de regras de cliente (fica num repositório à parte).

## Testes

- `npm test`, `npm run typecheck`, `npm run build`.
- Um script temporário fora de `src/` importa `acbrjs/nfe` pelo `dist/` e chama `gerarNFe` com a referência. Apague o script depois.
- Os testes do CT-e continuam todos verdes.

## Critério de pronto

Suíte inteira verde. Critério final do plano atingido: uma NF-e emitida, consultada e cancelada em homologação (série 888) só pelo código Node, com DANFE gerado do `nfeProc`.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md` a data de conclusão e a lista final de pendências.
