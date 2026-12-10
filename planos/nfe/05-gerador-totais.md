# Parte 05: gerador, totais e fechamento

**Objetivo:** gerar `total`, `transp`, `cobr`, `pag`, `infIntermed`, `infAdic`, `compra` e `infRespTec`, e fechar o contrato "gera o mesmo XML do ACBr".

**Pré-requisito:** parte 04 pronta em `PROGRESSO.md`.

## Ler antes

- `src/nfe/gerar.ts`, `test/nfe/apoio.ts`, `test/nfe/gerar.test.ts`
- `test/gerar.test.ts:7-13`: o teste de igualdade do CT-e
- `test/apoio.ts:69-73`: `comAssinatura` (o XSD exige `Signature`)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrNFe\Base\ACBrNFe.XmlWriter.pas`:

| Linhas | Método |
|---|---|
| 3532-3551 | `GerarTotal` |
| 3552-3598 | `ICMSTot` |
| 3630-3651 | `retTrib` |
| 3652-3714 | `Cobr`, `Fat`, `Dup` |
| 3715-3776 | `Gerarpag` |
| 3777-3935 | `Transp`, transporta, retTransp, veicTransp, reboque, vol, lacres |
| 3936-4043 | `InfAdic`, obsCont, obsFisco, procRef |
| 4044-4059 | `InfIntermed` |
| 4088-4099 | `Compra` |
| 4168-4187 | `infRespTec` |

## Entregas

1. **`src/nfe/model.ts`**: `Total`, `ICMSTot`, `RetTrib`, `Transp`, `Vol`, `Cobr`, `Pag`, `DetPag`, `InfIntermed`, `InfAdic`, `Compra`, `InfRespTec`.
2. **`src/nfe/gerar.ts`**: uma função por grupo; `gerarNFe` completo.
3. Regras portadas:
   - Todo o `ICMSTot` sai com `0.00` quando zerado (ocorrência 1).
   - O gerador **não calcula totais**: usa o que vem no objeto.
   - `cobr` só sai se `fat` ou `dup` tiver conteúdo (`:3658`).
   - `nFat`, `vOrig`, `vDesc`, `vLiq` são obrigatórios dentro de `fat` (`CamposFatObrigatorios = True`, `:3683-3686`).
   - `pag` sempre sai na versão 4, mesmo sem `detPag`.
   - `pesoL` e `pesoB` com 3 casas.
   - `retTrib`, `infAdic`, `compra`, `infIntermed` saem só com conteúdo; `infRespTec` só com CNPJ.
   - `hashCSRT`/`idCSRT` (`:4179-4184`): não gerar. Mesma pendência do CT-e; registrar.
4. **`test/nfe/apoio.ts`**: `referencia(nome)` cobrindo todos os `NFe-Simples-*` sem `-RT`; `comAssinatura` para a NF-e.

## Fora desta parte

`ISSQNtot` (`:3599`), `exporta` (`:4060`), `cana` (`:4100`). `ISTot`, `IBSCBSTot`, `vNFTot`, `gPgtoVinc` (parte 06).

## Testes (`test/nfe/gerar.test.ts`)

- **"gera o mesmo XML do ACBr":** para cada `NFe-Simples-*.XML` sem `-RT`, `gerarNFe(referencia(nome))` é igual ao arquivo sem a declaração `<?xml?>`. Este é o contrato do gerador da NF-e.
- O XML gerado, com `Signature` colada, passa em `validarXSD(xml, 'nfe/nfe_v4.00.xsd')`.
- Os CST sem referência da parte 03 (10, 30, 51, 70, 90) também passam no XSD.
- `cobr` some sem fatura e sem duplicata.

Se um arquivo de referência reprovar no XSD (como o do CT-e reprova em 2 campos), troque só o valor ofensivo no teste e anote.

## Critério de pronto

`npm test` e `npm run typecheck` verdes, com o teste de igualdade passando para todos os arquivos sem `-RT`.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: arquivos cobertos pelo teste de igualdade, desvios, campos que reprovam no XSD.
