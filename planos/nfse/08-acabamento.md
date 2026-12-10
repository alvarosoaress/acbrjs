# Parte 08: acabamento

**Objetivo:** documentação, build e testes reais prontos para ligar.

## Entregas

1. **Testes reais desligados:** `test/nfse/real.test.ts` com `NFSE_EMITIR`, `NFSE_CANCELAR`, `NFSE_CHAVE`, `NFSE_PFX`, `NFSE_PFX_SENHA`, `NFSE_CMUN`, `NFSE_IM`. Só produção restrita (`tpAmb 2`). Pulam sem as variáveis. Documentar em `test/CLAUDE.md`.
2. **`README.md`:** seção NFS-e: emitir, tratar `erros`, consultar a DPS depois de `tempo`/`conexao`, cancelar, substituir, distribuição, DANFSe.
3. **`CLAUDE.md` da raiz:** o que é, fluxo, estrutura (`src/nfse/`, `schemas/nfse/`), sintomas novos no guia de diagnóstico, termos novos no glossário (DPS, Sefin Nacional, ADN, produção restrita), o "nunca fazer" da NFS-e (produção, distribuição em loop).
4. **`src/CLAUDE.md`, `schemas/CLAUDE.md`:** mapa dos módulos e pastas.
5. `npm run build` e conferir `dist/nfse/` e o `exports`.
6. `PROGRESSO.md`: partes, desvios, pendências. Pendência principal: primeira emissão real.

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes. Versão nova (`minor`) só quando o usuário pedir a publicação.
