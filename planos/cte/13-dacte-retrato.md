# Parte 13: DACTE A4 do CT-e 57

**Objetivo:** `gerarDACTE` do `acbrjs/cte`: DACTE retrato A4 do CT-e normal, complementar e substituto, com o modal rodoviário, documentos originários em várias páginas, cabeçalho de contingência e EPEC. As bandas que o OS e o 57 repartem sobem para `src/cte/dacteBase.ts`. Rota `POST /cte/dacte`.

**Pré-requisito:** parte 01 pronta em `planos/cte/PROGRESSO.md` (o DACTE do OS já está em `src/cte/os/`). Não depende do gerador: o PDF sai do XML do ACBr.

## Ler antes

- `planos/cte/00-visao-geral.md`: §Pastas e entradas (regra de import `os/` ← `cte/`), §API HTTP, §Critério de pronto (PDF para e espera o usuário)
- `src/cte/os/dacte.ts` e `src/cte/os/dacteLayout.ts` (movidos na parte 01): `montarDados`, `lerXml`, `bandaRecibo`, `bandaCabecalho`, `bandaComplemento`, `bandaValores`, `bandaObservacoes`, `bandaSeguro`, `bandaUsoExclusivo` e `documentoDACTE` (FOLHA n/total pelo `footer`)
- `src/comum/pdf.ts` (primitivas `banda`, `texto`, `celula`, `codigoBarras`, `qrCode`), `pdfDados.ts` (`lerRaiz`, `comoArray`, `formatarChave`…), `threads.ts` (`naThread`)
- `planos/nfe/13-danfe-paginacao.md`: como a NF-e resolveu itens em várias páginas e o "FOLHA n/total"
- `test/cte/apoio.ts` (parte 02): `REF`, `ref(nome)`; `test/cteos/dacte.test.ts`: o estilo dos testes (sobre `montarDados`, mais uma geração de PDF)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\DACTE\Fortes\ACBrCTeDACTeRLRetrato.pas` e `.dfm` (bandas e coordenadas em px do `.dfm`):

| Linhas (`.pas`) | O quê |
|---|---|
| 757-1151 | `Itens`: monta `cdsDocumentos`, **dois documentos por registro** (`TIPO_1`/`TIPO_2`); títulos "CHAVE DO DF-e", "CNPJ/CPF EMITENTE"; tipos de `docAnt` |
| 1157-1190 | recibo: só na página 1; `rlb_01_Recibo` em `tpCTe` normal e complemento; modal aéreo usa `rlb_01_Recibo_Aereo` (parte 14) |
| 1191-1357 | cabeçalho: `tpEmis` 1, 7, 8 (`:1275`) com protocolo; contingência (`:1299`, 2 e 5) e EPEC (`:1337`, 4) sem `cStat` 100/101/110 trocam o protocolo por Code 128 da chave de contingência e "DADOS DO CT-E" |
| 1358-1767 | `rlb_03_DadosDACTe`: natureza, origem, destino, remetente, destinatário, expedidor, recebedor, tomador, produto predominante, componentes |
| 1824-1855 | `rlb_06_ValorPrestacao` (altura 117, ou 144 com tributos federais) |
| 1855-1932 | cabeçalho dos documentos e **paginação** (`recno > 10` na 1ª página, `Linhas > 58` nas seguintes) |
| 1933-2024 | `rlb_09_Obs`: observações, aviso de contingência (`:1946`), "EPEC regularmente recebida…" (`:1953`), tarja de homologação, cancelado, denegado |
| 2025-2088, 2277-2295 | `rlb_10_ModRodFracionado` (altura 44): com `versao >= 3.00` usa `modalRodoviarioVersao30` (RNTRC, data prevista = `Entrega/dProg`) |
| 2706-2773 | `rlb_16_DadosExcEmitente` (ObsCont, ObsFisco) e `rlb_17_Sistema` |
| 2907-2969 | `RLCTeBeforePrint`: altura de cada banda por modal |

Bandas no `.dfm`: `rlb_01_Recibo` 29, `rlb_07_HeaderItens` 336, `rlb_09_Obs` 544, `rlb_02_Cabecalho` 624, `rlb_10_ModRodFracionado` 1377, `rlb_03_DadosDACTe` 2231, `rlb_04_DadosNotaFiscal` 3693, `rlb_05_Complemento` 4234, `rlb_16` 4404, `rlb_06_ValorPrestacao` 4509, `rlb_01_ReciboBarra` 8491, `rlb_DivisaoRecibo` 8662.

## Interfaces

- **Consome:** `src/cte/os/dacteLayout.ts` e `os/dacte.ts` (parte 01); primitivas de `src/comum/pdf.ts`; `chaveContingencia` de `src/comum/util.ts`; `REF` de `test/cte/apoio.ts`.
- **Produz:**
  - `src/cte/dacteBase.ts`: as bandas comuns e os tipos de dados delas (`DadosRecibo`, `DadosCabecalho`, `DadosValores`, `DadosObservacao`, `DadosUsoExclusivo`…), `bandaRecibo`, `bandaCabecalho(dados, titulo)`, `bandaComplemento`, `bandaValores`, `bandaObservacoes`, `bandaUsoExclusivo`, `bandaSistema` e `rodapeFolha(topo)`. `os/dacteLayout.ts` passa a importar daqui.
  - `src/cte/dacte.ts`: `interface OpcoesDACTE { logo?; cancelado?; sistema?; leiaute?: 'retrato' | 'a5' }`, `montarDados(xml, opcoes): DadosDACTE57`, `gerarDACTE(xml, opcoes): Promise<Buffer>` (via `naThread`), `desenharDACTE` (thread atual). `leiaute: 'a5'` lança `ErroDFe('validacao')` até a parte 15.
  - `src/cte/dacteLayout.ts`: `documentoDACTE(dados: DadosDACTE57): No`.
  - `POST /cte/dacte` em `src/servidor.ts`.
  - `src/cte/index.ts`: `gerarDACTE`, `desenharDACTE`, `type OpcoesDACTE`.

## Entregas

1. **Extração (refactor puro, sem mudar o DACTE do OS).** Antes de mexer, grave com `JSON.stringify` o `documentoDACTE(montarDados(REF_OS))` (sem a função `footer`) em `test/cteos/dacte.snapshot.json`. As bandas de `os/dacteLayout.ts` que o `.pas` compartilha entre os modelos (recibo, cabeçalho, complemento, valores, observações, sistema, uso exclusivo) vão para `dacteBase.ts`, com o título ("DACTE" ou "DACTE OS") e o texto do recibo ("CT-E" ou "CT-E OS") por parâmetro. Ficam no OS: tomador do OS, serviço (`tpServ`), substituição, modal `TAF`, seguro. `src/cte/` não importa de `src/cte/os/`.
2. **`montarDados` do 57.** Raiz `cteProc` ou `CTe`; `mod` 57 e `tpCTe` 0, 1 ou 3, senão `ErroDFe('validacao')` (a raiz `CTeSimp` diz que o Simplificado entra na parte 14). Lê `toma3`/`toma4` (o tomador impresso sai de `rem`, `exped`, `receb`, `dest` ou `toma4`), `emit` com CNPJ ou CPF, `infCarga`, `infQ`, `imp` (ICMS inclusive `ICMS60`, `ICMSSN`, `ICMSOutraUF`), `compl` (`xObs`, `ObsCont`, `ObsFisco`, `Entrega`), `infDoc`, `docAnt`, `cobr`, `infRespTec` não impresso. Valores formatados como no OS (`valor`, `formatarChave`).
3. **Bandas do 57 em `dacteLayout.ts`, na ordem do `Top` do `.dfm`:** recibo (só na 1ª página, `tpCTe` 0 e 1), cabeçalho, `rlb_03` (natureza, percurso, indicador e informações do CT-e globalizado `:2142-2165`, participantes, tomador, produto predominante, componentes), documentos originários, valores, observações, `rlb_16`, modal rodoviário (44 px), sistema. Ferroviário e dutoviário imprimem só o título do modal, como o ACBr (altura 0 na banda). Os demais modais entram na parte 14 (nenhum quebra: a banda some).
4. **Modal rodoviário no 4.00.** O XSD 4.00 não tem `lota`, `CIOT`, `veic`, `moto`, `valePed` nem `lacRodo` (`cteModalRodoviario_v4.00.xsd`); a leitura do ACBr devolve `ltNao`. A banda `rlb_11_ModRodLot104` (veículos, motorista, vale-pedágio, lacres) portanto **não imprime com XML 4.00**, e só a banda fracionada de 44 px imprime: título "DADOS ESPECÍFICOS DO MODAL RODOVIÁRIO", RNTRC e data prevista de entrega (`Entrega/dProg`). Não porte a banda de lotação. Registre em `PROGRESSO.md` §Desvios como "não portado: inalcançável com 4.00".
5. **Documentos originários em várias páginas.** `cdsDocumentos` vira uma lista de registros de dois documentos (NF, NF-e, outros, DC-e, `docAnt` papel e eletrônico, CT-e multimodal de `infServVinc`), na ordem do `Itens`. **10 registros na 1ª página (20 documentos) e 58 por página de continuação.** Cada continuação repete só o cabeçalho de documentos. Documentos que o ACBr imprime com a chave (NF-e, DC-e, CT-e) usam a chave formatada; a coluna "CNPJ/CPF EMITENTE" e "SÉRIE/NRO. DOCUMENTO" só em NF, `docAnt` papel e outros. Chave de 44 dígitos ocupa a coluna larga (`PadRight(…, 54)` do `.pas`).
6. **FOLHA n/total** no mesmo `footer` do OS; a 1ª página leva todas as bandas, as demais só o cabeçalho dos documentos e os documentos. Se o corte de página do `pdfmake` não bater com os 10/58 do ACBr, calcule a quebra à mão (como a NF-e).
7. **Contingência e EPEC no cabeçalho.** `tpEmis` 2 (e 5, que o XSD do 57 não aceita mas o ACBr trata): sem `protCTe` autorizado, o quadro do protocolo traz a chave de contingência (36 posições, `chaveContingencia`: `uf`, `tpEmis`, CNPJ/CPF do **tomador** de `toma3`/`toma4`, `vTPrest`, ICMS, ST, dia da emissão), o Code 128 e "DADOS DO CT-E". `tpEmis` 4 (EPEC) faz o mesmo. As observações ganham "DACTE em Contingência - Impresso em decorrência de problemas técnicos." sem protocolo, e "EPEC regularmente recebida pela Receita Federal do Brasil" com a opção `epecEnviado: true` (acrescente a `OpcoesDACTE`). Com `cStat` 100/101/110 volta o protocolo normal.
8. **Tarjas** de `rlb_09_Obs`: homologação ("CT-e NÃO ENVIADO, SEM VALOR FISCAL - HOMOLOGAÇÃO" sem `nProt`, "CT-e SEM VALOR FISCAL - AMBIENTE DE HOMOLOGAÇÃO" com), cancelado (`cStat` 101 ou `cancelado`), denegado (110), sem protocolo em produção.
9. **Rota `POST /cte/dacte`** em `src/servidor.ts`: XML puro ou JSON, `logo`, `cancelado`, `sistema` (query no XML puro), sem certificado nem trava de produção, como `/dacte`. Recusa XML que não seja modelo 57 com 422.

## Testes

`test/cte/dacte.test.ts` (sobre `REF`, o `XMLCompleto_CTe_400.xml`; `montarDados` e uma geração de PDF):

- **Contrato do OS:** `documentoDACTE` do OS igual ao `dacte.snapshot.json`; `test/cteos/dacte.test.ts` verde.
- Modelo do 57: chave de 44 dígitos em grupos de 4, número `000.000.001`, emissão, tomador de `toma4`, componentes, ICMS, produto predominante, RNTRC do modal.
- Recusa: modelo 67, raiz `CTeSimp`, `tpCTe` 2, XML quebrado, `leiaute: 'a5'`, todos com `ErroDFe('validacao')`.
- Paginação (XML montado a partir do `REF` com N `infNFe`, 2 por registro): 60 NF-e (30 registros) dão a 1ª página com 10 registros e 1 continuação com 20; 400 NF-e (200 registros) dão a 1ª com 10 e continuações de 58, 58, 58 e 16; o total do rodapé é igual ao número real de páginas (`/Type /Page` no buffer).
- Complementar (`XMLCompleto_CTe_Comp_400.xml`): recibo e cabeçalho, sem as bandas de carga e de documentos; a lista dos CT-e complementados (`rlb_05_Complemento`) é da parte 14.
- Contingência: `REF` com `tpEmis` 2 e sem `protCTe` traz a chave de contingência de 36 posições e a mensagem; com `protCTe` 100, o protocolo. EPEC: idem, mais a frase de EPEC com `epecEnviado`.
- Modal rodoviário 4.00: o modelo não tem banda de lotação.
- Rota: XML do 57 vira `%PDF-`; XML do OS volta 422 (`test/servidor.test.ts`).

## Passos

- [ ] Gravar `test/cteos/dacte.snapshot.json` do OS atual; escrever o teste do contrato e `test/cte/dacte.test.ts`; ver falhar.
- [ ] Entrega 1: extrair `dacteBase.ts`; contrato do OS e `npm test` verdes (nada do OS mudou).
- [ ] Entregas 2 a 4: `montarDados` e bandas do 57 sem paginação; passam os testes de modelo.
- [ ] Entregas 5 e 6: paginação e FOLHA; passam os testes de páginas.
- [ ] Entregas 7 e 8: contingência, EPEC e tarjas.
- [ ] Entrega 9: rota e teste.
- [ ] `npm test`, `npm run typecheck` e `npm run build` verdes.
- [ ] Gravar em `saida/`: `dacte57-normal.pdf` (`REF`), `dacte57-comp.pdf`, `dacte57-docs-2paginas.pdf` (30 registros), `dacte57-docs-4paginas.pdf` (200), `dacte57-contingencia.pdf`, `dacte57-epec.pdf` e `dacte57-homologacao.pdf`.
- [ ] **PARAR:** mostrar os caminhos ao usuário e esperar a aprovação no olho. Sem ok, a parte 14 não começa.
- [ ] Registrar em `planos/cte/PROGRESSO.md`: o que ficou em `dacteBase.ts`, a banda de lotação não portada, as decisões de quebra de página.
- [ ] `git diff --cached` sem dado real (regra 15). Commit `feat(cte): DACTE A4 do CT-e 57 e dacteBase`, `git add` por caminho: `src/cte/dacte.ts`, `dacteLayout.ts`, `dacteBase.ts`, `src/cte/os/dacteLayout.ts`, `src/cte/os/dacte.ts`, `src/cte/index.ts`, `src/servidor.ts`, `test/cte/`, `test/cteos/` e `test/servidor.test.ts`.

## Fora desta parte

Modais além do rodoviário, produtos perigosos, veículos novos, substituto com banda própria, lista dos CT-e complementados e Simplificado (parte 14); A5 e PDF de evento (parte 15); marca d'água e `ExpandeLogoMarca`; canhoto no rodapé (`PosCanhoto`) e em modo barra (`rlb_01_ReciboBarra`); `ExibeResumoCanhoto`; DACTE do CT-e anulação (fora do 4.00).

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes; o `documentoDACTE` do OS idêntico ao snapshot; PDFs de `saida/` aprovados pelo usuário no olho.
