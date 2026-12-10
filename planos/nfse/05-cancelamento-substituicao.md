# Parte 05: cancelamento e substituição

**Objetivo:** `cancelar` registra o evento 101101; a substituição sai pela DPS com `subst`.

## Ler antes

- `src/nfe/evento.ts`, `src/bpe/cancelar.ts`
- `schemas/nfse/pedRegEvento_v1.01.xsd`, `tiposEventos_v1.01.xsd` (`e101101` ~linha 130, `TE101101`)
- `PadraoNacional.Provider.pas`: `PrepararEnviarEvento :672-769` (Id `PRE` + chave + código em `:705-707`), `TratarRetornoEnviarEvento :770-879`
- `PadraoNacional.GravarXml.pas`: `GerarXMLSubstituicao :1038`

## Entregas

1. **`cancelar({ chave, cMotivo, xMotivo, nSeq? }, { cert, tpAmb })`** em `src/nfse/cancelar.ts`:
   - `<pedRegEvento versao="1.01"><infPedReg Id="PRE…">` com `tpAmb`, `verAplic`, `dhEvento`, autor (CNPJ/CPF do certificado ou informado), `chNFSe`, `nPedRegEvento`, `<e101101>`. Ordem e tamanho do Id pelo XSD.
   - Assinar `infPedReg`. Validar no XSD (opcional).
   - `POST <sefin>/nfse/{chave}/eventos` com `{"pedidoRegistroEventoXmlGZipB64": …}`.
   - Retorno: `eventoXmlGZipB64` descompactado é o documento a guardar. Rejeição é resultado.
2. **Substituição:** nada novo para enviar. `emitir` com `dps.subst = { chSubstda, cMotivo, xMotivo }`. Documentar no `README.md` (parte 08) que a Sefin cancela a substituída com o evento 105102 e que `consultarEventos(chSubstda)` mostra isso.

## Testes

`test/nfse/cancelar.test.ts`:
- Pedido válido no XSD e assinatura confere.
- Id `PRE…` no tamanho do XSD.
- Sefin simulada: sucesso devolve o evento descompactado; erro devolve `erros`.
- `emitir` com `subst` manda o grupo na DPS (já coberto pelo XSD da parte 02; aqui só um teste de ponta a ponta simulado).

## Critério de pronto

`npm test` e `npm run typecheck` verdes.
