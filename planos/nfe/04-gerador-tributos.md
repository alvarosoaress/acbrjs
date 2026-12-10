# Parte 04: gerador, demais tributos do item

**Objetivo:** completar `imposto`: ICMS do Simples Nacional e monofásico, IPI, PIS, COFINS, `ICMSUFDest`, e os filhos restantes de `det`.

**Pré-requisito:** parte 03 pronta em `PROGRESSO.md`.

## Ler antes

- `src/nfe/gerar.ts`: `gerarICMS` e `gerarImposto` da parte 03

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrNFe\Base\ACBrNFe.XmlWriter.pas`:

| Linhas | Método |
|---|---|
| 1985-2068 | ICMS monofásico: CST 02, 15, 53, 61 |
| 2754-2962 | Simples Nacional: CSOSN 101 (2772), 102/103/300/400 (2780), 201 (2787), 202/203 (2825), 500 (2859), 900 (2900) |
| 2975-3058 | IPI |
| 3078-3203 | PIS, PISST |
| 3204-3243 | `GerarDetObsItem` |
| 3244-3377 | COFINS, COFINSST |
| 3451-3462 | `impostoDevol` |
| 3463-3487 | `gCred` |
| 3488-3531 | `ICMSUFDest` |
| 1855-1918 | `GerarDetImposto` (quais grupos saem e em que ordem) |

## Entregas

1. **`src/nfe/model.ts`**: variantes CSOSN e monofásicas em `ICMS`; `IPI`, `PIS`, `PISST`, `COFINS`, `COFINSST`, `ICMSUFDest`, `ImpostoDevol`, `ObsItem`, `GCred`.
2. **`src/nfe/gerar.ts`**: uma função por grupo.
3. Regras portadas:
   - IPI não sai quando o CST não é 00/49/50/99 e os campos estão no padrão, se a opção `GerarTagIPIparaNaoTributado` estiver desligada (`:2989-2997`). O padrão do ACBr é **ligada**: gere o IPI sempre que informado.
   - `ICMSUFDest` só sai com `pICMSInterPart > 0`.
   - `impostoDevol` só sai com `pDevol > 0`.
   - `gCred`: no máximo 4.
   - Ordem em `imposto`: `vTotTrib`, ICMS, IPI, PIS, PISST, COFINS, COFINSST, ICMSUFDest.
   - A supressão de ICMS/IPI/PIS/COFINS por nota de crédito, de débito ou compra governamental (`:1876-1908`) depende de campos da reforma: fica para a parte 06.

## Fora desta parte

II (`:3059`) e ISSQN (`:3378`). Totais (parte 05). `vItem` e `DFeReferenciado` (parte 06).

## Testes (`test/nfe/gerar.test.ts`)

- O bloco `<det>…</det>` inteiro é igual ao de cada `NFe-Simples-*.XML` sem `-RT`: CST00, CST15, CST20, CST40, CST60, CSOSN101, CSOSN201, CSOSN500, CSOSN900.
- `ICMSUFDest` some com `pICMSInterPart` zero.
- `impostoDevol` some com `pDevol` zero.

## Critério de pronto

`npm test` e `npm run typecheck` verdes.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`. Se algum `NFe-Simples-*` usar grupo fora do escopo, anote qual arquivo ficou sem teste de igualdade e por quê.
