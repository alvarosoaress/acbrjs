# Parte 06: reforma tributária (IBS, CBS, IS)

**Objetivo:** gerar os grupos da reforma tributária na NF-e.

**Pré-requisito:** parte 05 pronta em `PROGRESSO.md`.

## Ler antes

- `src/cte/gerar.ts:164-213`: `gerarIBSCBS` do CT-e
- `src/cte/model.ts`: tipo `IBSCBS`
- `CLAUDE.md` da raiz, linha "`gIBSCBS` sumiu do XML" e a pergunta em aberto sobre `gALCZFMCBS`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrDFe.RTC.XmlWriter.pas` (comum a todos os DF-e):

| Linhas | Método |
|---|---|
| 251-311 | `Gerar_IBSCBS` (só sai com CST e `cClassTrib`) |
| 382-416 | `Gerar_IBSCBSNFe`: subgrupo por CST |
| 433-454 | `Gerar_gIBSCBS` |
| 521-709 | gIBSUF, gIBSMun, gCBS, gDif, gDevTrib, gRed, gTribRegular, gTribCompraGov, gEstornoCred |
| 710-849 | `Gerar_IBSCBSTot` |
| 850-903 | `Gerar_pgtoVinc` |
| 923-974 | `Gerar_gCompraGov`, `Gerar_gPagAntecipado` |
| 975-1013 | `Gerar_ISel` (tag `IS`) |
| 1014-1310 | família monofásica (`gIBSCBSMono`) |
| 1311-1386 | gTransfCred, gAjusteCompet, crédito presumido |
| 1406-1418 | `Gerar_ISTot` |

Pontos de encaixe em `ACBrNFe\Base\ACBrNFe.XmlWriter.pas`: `ide` (517-523, 546-555, 570, 603-604), `prod` (1223, 1238-1242, 1281), `imposto` (1912-1916), `det` (1141-1144), `total` (3536, 3544-3549), `infNFe` (438), supressão de tributos (1876-1908).

Subgrupo por CST no modelo 55: 000/200/510/515/550/830 → `gIBSCBS`; 620 → `gIBSCBSMono`; 800 → `gTransfCred`; 811 → `gAjusteCompet`.

## Entregas

1. **Primeiro, comparar** o `gerarIBSCBS` do CT-e com o que a NF-e precisa. Se os subgrupos (`gIBSUF`, `gIBSMun`, `gCBS`, `gDif`, `gDevTrib`, `gRed`, `gTribRegular`, `gTribCompraGov`) saírem iguais, mova-os para `src/comum/ibscbs.ts` e use nos dois. Se não, escreva em `src/nfe/` e não toque no CT-e. O teste de igualdade do CT-e precisa continuar verde.
2. **`src/nfe/model.ts`**: `IBSCBS`, `IS`, `ISTot`, `IBSCBSTot`, `GCompraGov`, `GPagAntecipado`, `GPgtoVinc`; campos novos em `Ide` (`cMunFGIBS`, `tpNFDebito`, `tpNFCredito`), `Prod` (`vUnComLiq`, `vProdLiq`, `indBemMovelUsado`), `Det` (`vItem`), `Total` (`vProdLiqTot`, `vNFTot`).
3. **`src/nfe/gerar.ts`**: os grupos acima, nos pontos de encaixe.
4. Regras portadas:
   - `IS` só sai com CST e `vBCIS > 0`.
   - `ISTot` só sai com `vIS > 0`.
   - `IBSCBSTot` só sai se algum item gerou `IBSCBS`.
   - `gCompraGov` e `gTribCompraGov` só saem com `pRedutor > 0`.
   - `tpNFDebito` só com `finNFe` de débito; `tpNFCredito` só com crédito.
   - Supressão de ICMS/IPI/PIS/COFINS/ICMSUFDest em nota de crédito, de débito ou recebimento de pagamento governamental (`:1876-1908`).
5. **Escopo do CST:** comece por `gIBSCBS` (000, 200) e totais. A família monofásica, `gTransfCred`, `gAjusteCompet` e crédito presumido entram só se couberem na sessão; o que ficar de fora vai para pendências.

## Fora desta parte

`DFeReferenciado`, `infPAA` (o writer do ACBr não gera), `tpCredPresIBSZFM`, `gALCZFMCBS`.

## Testes (`test/nfe/gerar.test.ts`)

- Igualdade com cada `NFe-Simples-RT-*.XML`.
- XSD com `Signature` colada.
- `IBSCBSTot` some quando nenhum item tem `IBSCBS`.
- Nota de crédito não gera ICMS.

## Critério de pronto

`npm test` e `npm run typecheck` verdes, incluindo os testes do CT-e.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: CST cobertos, o que ficou pendente, e se houve extração para `src/comum/`.
