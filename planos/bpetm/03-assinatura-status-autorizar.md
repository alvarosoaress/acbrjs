# Parte 03: assinatura, status e autorização

**Objetivo:** emitir um BP-e TM em homologação e guardar o `bpeTMProc`.

**Pré-requisito:** parte 02 pronta.

## Ler antes

- `src/cte/autorizar.ts` (gzip + base64, leitura do retorno), `src/cte/status.ts`
- `src/nfe/status.ts`, `test/nfe/apoio.ts` (`simularSefaz`)
- `test/CLAUDE.md`: variáveis dos testes reais
- ACBr: `ACBrBPeWebServices.pas:419-423` (status), `579-773` (recepção e retorno), `ACBrBPeBilhetes.pas:292-295`

## Entregas

1. **Assinatura:** `assinar(gerarBPeTM(bpe), 'infBPe', cert)` sem mudar `src/comum/assinar.ts`.
2. **`src/bpe/status.ts`:** `statusServico(uf, tpAmb, cert)`. Serviço `BPeStatusServico`, ação `bpeStatusServicoBP`, corpo `consStatServBPe` versão 1.00. Sucesso é 107. Use o modelo `'BPe'` do `.ini`.
3. **`src/bpe/autorizar.ts`:** `autorizarTM(bpe, { cert, validarXSD? })`:
   - gera, assina, valida (opcional), `<BPeTM>` → gzip → base64 → `chamar` em `BPeRecepcaoTM`, ação `bpeRecepcaoTM`;
   - recusa base64 acima de 500 KB com `ErroDFe validacao`;
   - lê `retBPe` (`cStat`, `xMotivo`, `protBPe`). Autorizado = 100;
   - `xmlProc` = `<bpeTMProc versao="1.00" xmlns="…/bpe">` + BPe TM assinado + `protBPe` como veio.
   - Mesmo formato de resultado do CT-e: `{ autorizado, cStat, xMotivo, nProt, chave, xmlProc, avisos }`. `avisos` fica vazio se não houver regra do ACBr para portar.
4. Exportar em `src/bpe/index.ts`.

## Testes

- `test/bpe/assinar.test.ts`: assinatura verificável e XML assinado válido no XSD.
- `test/bpe/autorizar.test.ts` com `simularSefaz`: corpo enviado descompacta para o `<BPeTM>` assinado; retorno 100 monta `bpeTMProc` válido em `bpe/procBPeTM_v1.00.xsd`; rejeição devolve resultado, não exceção.
- **Real**, `CTE_PFX` + `CTE_PFX_SENHA`: `statusServico(BPE_UF ?? 'MG', '2', cert)` devolve 107.
- **Real**, `BPE_EMITIR=1`: emite 1 BP-e TM em homologação MG, série 888, e grava o `bpeTMProc` em `saida/`. Nunca em loop.

A senha do certificado não está no repositório: peça ao usuário.

## Critério de pronto

Status real 107 e um BP-e TM autorizado em homologação. Registre chave, protocolo e data em `PROGRESSO.md`. Rejeição de credenciamento: pare e pergunte ao usuário.
