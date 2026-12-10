# Parte 03: gerador, item e ICMS do regime normal

**Objetivo:** gerar `det`, `prod` e `imposto/ICMS` para os CST do regime normal.

**Pré-requisito:** parte 02 pronta em `PROGRESSO.md`.

## Ler antes

- `src/nfe/gerar.ts` e `src/nfe/model.ts` (o que a parte 02 deixou)
- `src/cte/gerar.ts:92-121`: `gerarICMS` com `switch` sobre `i.tipo`
- `src/cte/model.ts`: `ICMS` como união discriminada

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrNFe\Base\ACBrNFe.XmlWriter.pas`:

| Linhas | Método |
|---|---|
| 1120-1150 | `GerarDet` (ordem: prod, imposto, impostoDevol, infAdProd, obsItem, vItem) |
| 1151-1333 | `GerarDetProd` |
| 1855-1918 | `GerarDetImposto` |
| 1919-1984 | início do ICMS, opções 938/906 |
| 2071-2753 | regime normal |

Dentro do regime normal: CST 00 (2090), 10 (2115), 20 (2219), 30 (2271), 40/41/50 (2317), 51 (2348), 60 (2426), 70 (2483), 90 e Part (2564), ICMSST Rep41/Rep60 (2712).

## Entregas

1. **`src/nfe/model.ts`**: `Det`, `Prod`, `Imposto`, `ICMS` (união com `tipo`: `'00' | '10' | '20' | …`).
2. **`src/nfe/gerar.ts`**: `gerarDet`, `gerarProd`, `gerarImposto`, `gerarICMS`.
3. Casas decimais: `vUnCom` e `vUnTrib` com 10; `qCom` e `qTrib` com 4; alíquotas com 4; valores com 2.
4. Regras portadas:
   - `cEAN` e `cEANTrib` vazios viram `SEM GTIN` (`:1165-1167`, `:1245-1247`)
   - `CEST` só sai com dígitos; `indEscala` e `CNPJFab` só saem junto com `CEST` (`:1201-1209`)
   - `nItem` é o atributo de `det`, de 1 em diante
   - `vTotTrib` opcional em `imposto`
5. **Opções 938 e 906** (`ForcarGerarTagRejeicao938/906`): o padrão do ACBr é `fgtNunca`. Não portar; registrar como fora do escopo em `PROGRESSO.md`.

## Fora desta parte

Grupos específicos de produto (`:1334-1854`): DI, NVE, detExport, rastro, veicProd, med, arma, comb, nRECOPI. CSOSN, monofásico, IPI, PIS, COFINS (parte 04). II e ISSQN (fora do plano). Campos da reforma em `prod` (parte 06).

## Testes (`test/nfe/gerar.test.ts`)

- O bloco `<det>…</det>` gerado é igual ao de `NFe-Simples-CST00.XML`, `-CST20`, `-CST40` e `-CST60`, **limitado a `prod` e `ICMS`**. Como PIS e COFINS só chegam na parte 04, compare por trecho (`<prod>…</prod>` e `<ICMS>…</ICMS>`).
- Um teste por CST sem referência (10, 30, 51, 70, 90) validando a ordem das tags contra o XSD: o fragmento isolado não valida sozinho, então guarde esses casos para a validação completa da parte 05 e deixe aqui só a comparação de string com o esperado escrito à mão a partir do `.pas`.
- `cEAN` vazio gera `SEM GTIN`.

## Critério de pronto

`npm test` e `npm run typecheck` verdes.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md` os CST cobertos e as diferenças encontradas.
