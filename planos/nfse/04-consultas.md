# Parte 04: consultas

**Objetivo:** achar uma NFS-e pela chave ou pela DPS, e saber se foi cancelada ou substituída.

## Ler antes

- `src/nfse/emitir.ts` (parte 03)
- `PadraoNacional.Provider.pas`: `PrepararConsultaNFSeporRps :504`, `TratarRetornoConsultaNFSeporRps :522`, `PrepararConsultaNFSeporChave :558`, `TratarRetornoConsultaNFSeporChave :578`, `PrepararConsultarEvento :880-916`, `TratarRetornoConsultarEvento :919`

## Entregas

Em `src/nfse/consultar.ts`:

| Função | Chamada | Devolve |
|---|---|---|
| `consultar(chave, { cert, tpAmb })` | `GET <sefin>/nfse/{chave}` | `{ encontrada, xmlNFSe, nNFSe, dhProc }` |
| `consultarDPS(idDPS, { cert, tpAmb })` | `GET <sefin>/dps/{id}` | `{ encontrada, chave }`. É a consulta a fazer depois de `tempo`/`conexao` em `emitir` |
| `consultarEventos(chave, { cert, tpAmb, tipo? })` | `GET <sefin>/nfse/{chave}/eventos[/{tipo}]` | lista de `{ tipo, nSeq, xmlEvento }` descompactados |

- 404 é resultado (`encontrada: false`), não exceção. Confirmar no ACBr o que ele faz com 404.
- `consultarDPS` aceita o objeto `DPS` também, e calcula o Id com `idDPS` da parte 02.

## Testes

`test/nfse/consultar.test.ts`, Sefin simulada: encontrada, 404, erros no JSON, URL e método corretos em cada função, eventos descompactados.

## Critério de pronto

`npm test` e `npm run typecheck` verdes.
