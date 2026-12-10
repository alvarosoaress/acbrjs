# Parte 12: DANFE de uma página

**Objetivo:** gerar o DANFE retrato A4 em PDF para uma nota que cabe em uma página.

**Pré-requisito:** parte 09 pronta em `PROGRESSO.md` (há um `nfeProc` real em `saida/`). A parte 10 não é necessária. Um `procNFe` baixado na parte I2 também serve de entrada.

## Ler antes

- `src/cte/dacte.ts` (407 linhas): `paraObjeto` (`:28-50`), `montarDados` (`:316-388`), registro de fontes (`:393-402`), `gerarDACTE` (`:405-407`)
- `src/cte/dacteLayout.ts` (587 linhas): primitivas (`:44-226`), conversão `pt = px * 0.75` (`:38`), `banda()` (`:96`), página A4 (`:231-234`), rodapé "FOLHA n/total" (`:579-585`)
- `src/pdfmake.d.ts`
- `test/dacte.test.ts`
- `CLAUDE.md` da raiz: sintomas do DACTE (`?` no lugar de caractere, texto que invade o campo vizinho)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrNFe\DANFE\NFe\Fortes\`:
- `ACBrNFeDANFeRLRetrato.pas` (2653 linhas) e `ACBrNFeDANFeRLRetrato.dfm` (8549 linhas)

Bandas no `.dfm` (linha onde começam):

| Quadro | Banda | Linha |
|---|---|---|
| Canhoto | `rlbReciboHeader` | 7683 |
| Emitente, DANFE, chave, código de barras, natureza, protocolo, IE, CNPJ | `rlbEmitente` | 676 |
| Destinatário | `rlbDestinatario` | 1389 |
| Fatura | `rlbFaturaReal` | 6251 |
| Duplicatas | `rlbFatura` | 1847 |
| Cálculo do imposto | `rlbImposto` | 4741 |
| Transportador e volumes | `rlbTransp` | 5239 |
| Cabeçalho dos itens | `rlbCabecalhoItens` | 106 |
| Itens | `subItens` → `rlbItens` | 6485 |
| Dados adicionais | `rlbDadosAdicionais` | 1242 |

Preenchimento no `.pas`: itens em `rlbItensBeforePrint` (2047-2114), fatura em `AdicionarFaturaReal` (1656), duplicatas em `AdicionarFatura` (2391).

Colunas dos itens: código, descrição, NCM/SH, CST (ou CSOSN), CFOP, unidade, quantidade, valor unitário, valor total, desconto, base do ICMS, valor do ICMS, valor do IPI, alíquota do ICMS, alíquota do IPI.

Descrição do item: `xProd` + `infAdProd` em nova linha (`ACBrDFeDANFeReport.pas:607-616`, `:394-400`).

## Entregas

1. **`src/comum/pdf.ts`**: mover para cá as primitivas de `src/cte/dacteLayout.ts:44-226` que não dependem do CT-e (`paraWinAnsi`, `texto`, `linha`, `banda`, `celula`, Code 128, conversão de unidade). O DACTE passa a importar daqui. **O teste do DACTE precisa continuar verde.**
2. Mover também `paraObjeto` e os formatadores genéricos (`formatarNumero`, `formatarChave`, `formatarFone`) se o DANFE usar os mesmos.
3. **`src/nfe/danfe.ts`**: `montarDados(xml, opcoes)` e `gerarDANFE(xml, opcoes): Promise<Buffer>`. Aceita `nfeProc` ou `NFe` sem protocolo.
4. **`src/nfe/danfeLayout.ts`**: `documentoDANFE(dados)`, com os quadros da tabela, na ordem do `.dfm`.
5. Exportar `gerarDANFE` em `src/nfe/index.ts`.

## Fora desta parte

Mais de uma página, continuação dos dados adicionais, faixas de cancelada/denegada/contingência, retirada, entrega, quadro de pagamento, ISSQN (parte 13 ou fora do plano). Logotipo: só se o DACTE já tiver.

## Testes (`test/nfe/danfe.test.ts`)

- `montarDados` de um `NFe-Simples-*.XML` devolve emitente, destinatário, chave formatada e os itens.
- `gerarDANFE` devolve um `Buffer` que começa com `%PDF`.
- Nota sem protocolo gera o PDF sem o número do protocolo.
- `test/dacte.test.ts` continua passando.

Confira o resultado **no olho**: gere o PDF do `nfeProc` real de `saida/` e de um XML de referência, grave em `saida/` e mostre ao usuário o caminho. O teste automático não vê layout.

## Critério de pronto

`npm test` e `npm run typecheck` verdes; o usuário abriu o PDF e aceitou o layout de uma página.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: o que foi movido para `src/comum/`, diferenças de layout em relação ao Fortes.
