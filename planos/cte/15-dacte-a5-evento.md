# Parte 15: DACTE A5 e PDF de evento

**Objetivo:** `gerarDACTE(xml, { leiaute: 'a5' })` para o CT-e 57 (também em `POST /cte/dacte?leiaute=a5`) e `gerarPDFEvento` do CT-e (57 e 67), exportado por `acbrjs/cte` e por `acbrjs/cteos`.

**Pré-requisito:** parte 14 **aprovada pelo usuário no olho** e parte 10 pronta (todos os eventos existem, com XML de `procEventoCTe` nos testes).

## Ler antes

- `planos/cte/00-visao-geral.md`: §Eventos, §Critério de pronto (PDF para e espera o usuário)
- `planos/cte/13-dacte-retrato.md`, `14-dacte-modais.md` e o que deixaram em `PROGRESSO.md`
- `src/cte/dacte.ts`, `src/cte/dacteLayout.ts`, `src/cte/dacteBase.ts`
- `src/nfe/danfeEvento.ts`: `OpcoesEvento`, `montarDadosEvento`, `documentoEvento`, `gerarPDFEvento`/`desenharPDFEvento` (`naThread`); é o molde do PDF de evento do CT-e
- `src/comum/pdf.ts`, `pdfDados.ts`, `threads.ts` (`naThread` lista as funções que a thread chama pelo nome)
- `src/cte/os/index.ts` (parte 01): onde `gerarPDFEvento` é reexportado
- Os `procEventoCTe` que as partes 08 a 10 e a CC-e/cancelamento (parte 01) deixaram em `test/cte/` e `test/cteos/`

## Referência no ACBr

Base: `<acbr>\Fontes\ACBrDFe\ACBrCTe\DACTE\Fortes\`.

**A5**, `ACBrCTeDACTeRLRetratoA5.pas` e `.dfm` (só o modelo 57; o ACBr não tem A5 do OS):

| Linhas (`.pas`) | O quê | Banda no `.dfm` |
|---|---|---|
| 537-544 | página A5 de 210 x 148 mm (largura maior que a altura, ou seja, **paisagem**) | |
| 546-760 | `Itens`: documentos em registros de dois, como o A4 | |
| 770-790 | recibo no cabeçalho (`PosCanhoto = prCabecalho`) só em `tpCTe` normal; aéreo usa `rlb_01_Recibo_Aereo` | 178, 4248 |
| 791-1195 | cabeçalho e `rlb_03_DadosDACTe` (bandas menores que as do A4) | 885, 1515 |
| 1196-1261 | `rlb_04_DadosNotaFiscal`, `rlb_05_Complemento`, `rlb_06_ValorPrestacao` | 2189, 2913, 3054 |
| 1262-1289, 1612-1622 | `rlb_08_Itens`: **3 registros por página** (`Linhas > 3` abre outra), só `tpCTe` normal | 22 |
| 1290-1409 | `rlb_09_Obs` | 582 |
| 1410-1541, 1572-1611 | modais: rodoviário 108, aéreo 97, aquaviário/ferroviário/dutoviário 0 | 4505, 3389 |
| 1623-1633 | `rlb_03_DadosRedespachoExpedidor` (65 px): exped e receb, só se houver `xNome` | 5255 |
| 1551-1571 | `rlb_18_Recibo` (rodapé): só com `PosCanhoto = prRodape` | 4979 |

As larguras de banda do `.dfm` (926) não são a do papel: o Fortes alinha a banda à página. Meça pela soma `Left + Width` dos filhos mais à direita, como no A4 (742).

**PDF de evento**, `ACBrCTeDAEventoRLRetrato.pas` e `.dfm`, com `ACBrCTeDAEventoRL.pas`:

| Linhas (`.pas`) | O quê | Banda no `.dfm` |
|---|---|---|
| 241-285 | `rlb_01_Titulo`: título por `tpEvento` e as duas frases ("Não possui valor fiscal…", "CONSULTE A AUTENTICIDADE…") | 138 |
| 287-306 | `rlb_02_Documento` (modelo, série, número, emissão, chave, código de barras), **só com o CT-e** | 1559 |
| 307-367 | `rlb_05_Evento`: órgão, ambiente, emissão, tipo, descrição, sequência, status (`cStat - xMotivo`), protocolo | 263 |
| 369-396, 397-500 | emitente e tomador (modelo 57: `toma3`/`toma4`; modelo 67: `toma`), só com o CT-e | 601, 932 |
| 501-649 | `rlb_06_Condicoes`: as linhas de cada evento | 1273 |
| 650-676 | `rlb_07_Correcao`: grupo, campo, valor e item das correções da CC-e | 1348 |
| 693-701 | `rlb_10_Sistema` ("DATA E HORA DA IMPRESSÃO", sistema) | 220 |

Títulos e eventos impressos: 110110, 110111, 110113, 110160, 610110, 610111, 110170, 110180, 110181, 110190, 110191. **Sem título e sem condições no ACBr:** 110300, 110301, 211110, 211111.

## Interfaces

- **Consome:** `montarDados`/`documentoDACTE` (partes 13 e 14), `dacteBase.ts`, `lerRaiz`/`valor`/`dataHora` de `pdfDados.ts`, `gerarPdf`, `naThread`; `lerTag` de `src/comum/xml.ts`.
- **Produz:**
  - `src/cte/dacteA5.ts`: `documentoDACTEA5(dados: DadosDACTE57): No`. `dacte.ts` chama este com `opcoes.leiaute === 'a5'`; `montarDados` é o mesmo do A4 (acrescente `exped`/`receb` e o que o A5 usa a mais, se faltar).
  - `src/cte/pdfEvento.ts`: `interface OpcoesPDFEvento { logo?; sistema?; cte?: string }` (`cte` é o `cteProc` ou `cteOSProc`, para os quadros de documento, emitente e tomador), `montarDadosEvento`, `documentoEvento`, `gerarPDFEvento(xmlEvento, opcoes): Promise<Buffer>` (`naThread`), `desenharPDFEvento`.
  - `src/cte/index.ts` e `src/cte/os/index.ts`: `gerarPDFEvento`, `type OpcoesPDFEvento`.
  - `POST /cte/dacte`: `leiaute=a5` no JSON ou na query.

## Entregas

1. **A5.** Página 210 x 148 mm em paisagem (`pageSize: { width, height }` do pdfmake). Bandas do quadro acima, na ordem do `Top` do `.dfm`; recibo e redespacho na 1ª página. Documentos originários 3 registros por página (as continuações repetem o cabeçalho de documentos), sem `rlb_08_Itens` fora de `tpCTe` 0 (o A5 não imprime documentos de complementar nem de substituto). `rlb_18_Recibo` e `PosCanhoto = prRodape` ficam fora. Outros modais: rodoviário (108 px, o mesmo vazio do 4.00: ver parte 13), aéreo (97); os demais sem banda, como o A4. Modelo 67 e Simplificado: `ErroDFe('validacao')` ("A5 só existe para o CT-e 57").
2. **PDF de evento.** `montarDadosEvento` lê `procEventoCTe` ou `eventoCTe`; recusa evento sem `infEvento` e `tpEvento` fora da lista acima (110300, 110301, 211110, 211111 com `ErroDFe('validacao', …)`, desvio: o ACBr imprime o PDF sem título). Título, as 2 frases, quadro do evento (`ambiente 2` imprime "HOMOLOGAÇÃO - SEM VALOR FISCAL"), `cStat - xMotivo` e protocolo de `retEventoCTe`. As condições por tipo seguem `rlb_06_Condicoes`: CC-e (condições de uso fixas) e quadro de correções (`infCorrecao`); cancelamento (protocolo, motivo `xJust`, chave); EPEC (motivo, `vICMS`, `vTPrest`/`vCarga`); multimodal (registro, documento); prestação em desacordo e cancelamento (`xObs`); GTV (documento, identificador); comprovante de entrega (documento, nome, latitude e longitude com 6 casas) e cancelamento (protocolo do evento cancelado); insucesso (protocolo, data/hora, tentativa, coordenadas, motivo por `tpMotivo` ou `xJustMotivo`). Quadros de documento, emitente e tomador **só com `opcoes.cte`**, como o `fpCTe <> nil`. O quadro de condições some em evento que o ACBr não lista, salvo homologação (`:520-531`).
3. **Reexportação.** `acbrjs/cteos` exporta o mesmo `gerarPDFEvento` (para o OS o quadro do tomador lê `toma`). `src/cte/os/` pode importar de `src/cte/`, nunca o contrário.
4. **Servidor.** `leiaute=a5` em `/cte/dacte` com a mesma regra do JSON e da query; `/dacte` (OS) não ganha o parâmetro. Evento fora do servidor (decisão do 00).
5. **Threads.** `desenharDACTE` e `desenharPDFEvento` continuam as funções que a thread chama; confira que `naThread` acha `desenharPDFEvento` em `src/cte/pdfEvento.ts` (cada arquivo cuida da sua).

## Testes

- A5: `montarDados` do 57 igual ao do A4; PDF tem 1 página com 3 documentos e 2 com 4 (`REF` com N `infNFe`); `/MediaBox` do PDF é 595 x 420 pt (A5 paisagem); recusa modelo 67 e `CTeSimp` com `ErroDFe('validacao')`; `tpCTe` 1 e 3 imprimem sem recibo e sem documentos (no A5, recibo e `rlb_08_Itens` são só do `tpCTe` 0).
- Evento: um `procEventoCTe` por tipo (CC-e, cancelamento, EPEC, multimodal, desacordo, GTV, comprovante, insucesso e seus cancelamentos) gera `%PDF-`, título certo e linhas de condição certas em `montarDadosEvento`; com `cte` traz modelo, série, número e chave; sem `cte` não traz. O evento do OS (cancelamento de `XMLCompleto_CTeOS_400`) sai de `acbrjs/cteos`.
- Tipos sem leiaute (110300 e 211110) lançam `ErroDFe('validacao')`.
- Rota: `leiaute=a5` devolve PDF A5; `leiaute` desconhecido volta 422.
- Contrato do OS e testes das partes 13 e 14 verdes.

## Passos

- [ ] Escrever os testes de A5 e de evento; ver falhar.
- [ ] Entrega 1 (A5); testes passam.
- [ ] Entregas 2 e 3 (evento e reexportação); testes passam.
- [ ] Entregas 4 e 5 (servidor e threads); testes passam.
- [ ] `npm test`, `npm run typecheck` e `npm run build` verdes.
- [ ] Gravar em `saida/`: `dacte57-a5.pdf`, `dacte57-a5-aereo.pdf`, `dacte57-a5-docs.pdf` (7 documentos), `evento-cte-cce.pdf`, `evento-cte-cancelamento.pdf`, `evento-cte-epec.pdf`, `evento-cte-comprovante.pdf`, `evento-cteos-cancelamento.pdf`.
- [ ] **PARAR:** mostrar os caminhos ao usuário e esperar a aprovação no olho. A parte 16 só fecha com o ok.
- [ ] Registrar em `planos/cte/PROGRESSO.md`: desvios (eventos sem leiaute no ACBr, A5 sem documentos fora do normal), limites.
- [ ] `git diff --cached` sem dado real (regra 15). Commit `feat(cte): DACTE A5 e PDF de evento do CT-e`, `git add` de `src/cte/dacteA5.ts`, `src/cte/pdfEvento.ts`, `src/cte/dacte.ts`, `src/cte/index.ts`, `src/cte/os/index.ts`, `src/servidor.ts` e `test/`.

## Fora desta parte

Posição do canhoto no rodapé e canhoto em barra; marca d'água; vários eventos num só PDF (um evento por PDF, como a NF-e); DACTE da inutilização; rota HTTP de evento.

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes; PDFs de `saida/` aprovados pelo usuário no olho.
