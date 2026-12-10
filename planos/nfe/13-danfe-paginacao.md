# Parte 13: DANFE com várias páginas

**Objetivo:** fazer o DANFE continuar em novas páginas quando os itens ou os dados adicionais não cabem, e completar os quadros que faltam.

**Pré-requisito:** parte 12 pronta em `PROGRESSO.md`.

## Ler antes

- `src/nfe/danfe.ts`, `src/nfe/danfeLayout.ts` (parte 12)
- `src/cte/dacteLayout.ts:579-585`: "FOLHA n/total" pelo `footer` do pdfmake
- Documentação do pdfmake para `header`/`footer` como função de `(currentPage, pageCount)` e para tabela com `headerRows` (repete o cabeçalho em cada página)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrNFe\DANFE\NFe\`:

| Arquivo e linhas | O quê |
|---|---|
| `Fortes\ACBrNFeDANFeRLRetrato.pas:794-808` | canhoto só na página 1 |
| `…RLRetrato.pas:819-835` | nas páginas seguintes: sem ISSQN e sem dados adicionais; título "CONTINUAÇÃO DOS DADOS DO PRODUTO / SERVIÇOS" |
| `…RLRetrato.pas:1595-1628` | corte dos dados adicionais na última palavra que cabe |
| `…RLRetrato.pas:810-817` | continuação dos dados adicionais |
| `…RLRetrato.pas:2447` | quadro de pagamento |
| `…RLRetrato.pas:929` | faixa de cancelada ou denegada |
| `FPDF\ACBrNFeDANFeFPDF.pas:2221-2235` | altura de cada item pelo número de linhas da descrição |
| `FPDF\ACBrNFeDANFeFPDF.pas:2244-2493` | laço que para quando a altura estoura e continua na página seguinte |
| `FPDF\ACBrNFeDANFeFPDF.pas:2710-2727` | ordem das bandas e o que é cabeçalho e rodapé de página |

Bandas no `.dfm`: retirada (7336), entrega (6989), pagamento (7860), faixa cancelada/denegada (6461), continuação dos dados adicionais (33).

## Entregas

1. **Itens em várias páginas.** Caminho mais simples: a tabela de itens do pdfmake com `headerRows: 1` quebra sozinha e repete o cabeçalho. O bloco do emitente e da chave vai no `header` da página; os dados adicionais vão no `footer` só da primeira página. Se o pdfmake não der conta (altura do rodapé variável), calcule a quebra à mão, como o FPDF faz.
2. **Página 2 em diante:** sem canhoto, sem destinatário, sem imposto, sem transporte; só emitente, chave e itens.
3. **"FOLHA n/total"** correto em todas as páginas.
4. **Dados adicionais longos:** cortar na última palavra que cabe e levar o resto para um quadro de continuação depois dos itens.
5. **Quadros que faltavam:** retirada, entrega, pagamento.
6. **Faixas:** "SEM VALOR FISCAL" em homologação; "CANCELADA" quando o chamador informa o cancelamento (opção); nota sem protocolo indicada como não autorizada.
7. Descrição longa do item quebra em várias linhas e aumenta a altura da linha.

## Fora desta parte

DANFE paisagem, simplificado, de evento, de inutilização; segundo código de barras de contingência; ISSQN; canhoto no rodapé; opções de layout do ACBr (`ExibeInforAdicProduto` etc.).

## Testes (`test/nfe/danfe.test.ts`)

- Nota com 60 itens gera PDF com mais de 1 página (conte `/Type /Page` no buffer, ou use o que `test/dacte.test.ts` já usa).
- O total de páginas informado no rodapé é igual ao número real de páginas.
- Nota de 1 item continua com 1 página.
- Dados adicionais com 5000 caracteres não lançam erro e geram o quadro de continuação.
- `test/dacte.test.ts` continua passando.

Confira **no olho** três PDFs gravados em `saida/`: 1 item, 60 itens, dados adicionais longos. Mostre os caminhos ao usuário.

## Critério de pronto

`npm test` e `npm run typecheck` verdes; o usuário aceitou os três PDFs.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: como a quebra foi feita (pdfmake ou cálculo próprio), limites conhecidos do layout.
