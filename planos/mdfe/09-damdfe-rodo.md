# Parte 09: DAMDFE retrato do rodoviário

**Objetivo:** `gerarDAMDFE` do `acbrjs/mdfe`: DAMDFE retrato A4 do MDF-e rodoviário (`mdfeProc` ou `MDFe` assinado), no leiaute do Fortes, com lista de documentos em várias páginas, tarjas e worker thread. Rota `POST /mdfe/damdfe`.

**Pré-requisito:** partes 01 a 05 prontas em `planos/mdfe/PROGRESSO.md` (`mdfeProc`, `chaveDoXML`, `test/mdfe/apoio.ts` com `REF`, rotas `/mdfe/*` em `src/servidor.ts`). Não depende dos eventos.

## Ler antes

- `planos/mdfe/00-visao-geral.md`: §DAMDFE, §API HTTP (linha `/mdfe/damdfe`), §Interfaces (`damdfe.ts`)
- `src/cte/dacte.ts`: `OpcoesDACTE :22-33`, `lerXml :35`, `gerarDACTE :454`/`desenharDACTE :459` (`naThread(import.meta.url, 'desenharDACTE', …)`); `src/cte/dacteLayout.ts`: `bandaDocumentos :101`, `documentoDACTE :293` (continuação com `pageBreak: 'before'` e `footer` do FOLHA); `src/cte/dacteBase.ts`: `documentoBase :404`, `rodapeFolha :392`. **Copie e adapte; `src/mdfe/` não importa de `src/cte/`.**
- `src/comum/pdf.ts` (`banda :100`, `texto :54`, `rotulo :80`, `codigoBarras :195`, `qrCode :209`, `bloco :91`, `gerarPdf :247`), `pdfDados.ts` (`lerRaiz`, `comoArray`, `formatarChave :60`, `formatarNumero :59`, `dataHora :63`, `cnpjCpf :78`, `cep :70`, `formatarFone :86`, `quebraLinhas :112`, `normalizarLogo :133`), `threads.ts` (`naThread :39`)
- `test/cte/dacte.test.ts` (`paginasDoPdf`, `comNFe`, `proc`) e `src/servidor.ts:67-95` (ramo `dacte`: XML puro, opções na query)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrMDFe\DAMDFE\Fortes\ACBrMDFeDAMDFeRLRetrato.pas` e `.dfm` (px a 96 dpi; página 794 x 1123, margens de 7 mm = 26 px; banda útil de 742 px, o `LARGURA_BANDA` de `pdf.ts`):

| Linhas (`.pas`) | O quê | Banda no `.dfm` (Top, altura) |
|---|---|---|
| 223-362 | `rlb_1_DadosManifesto`: logo, emitente (nome e 6 linhas), QR Code de `infMDFeSupl/qrCodMDFe` (some sem ele), faixa MODELO, SÉRIE, NÚMERO, FOLHA, DATA E HORA DE EMISSÃO, UF Carrega, UF Descar. | 26, 187 (`:1496`) |
| 223-362 | `rlb_2`: QTDE CT-e, QTDE NF-e (ou MDF-e se `qMDFe` > 0), PESO TOTAL (Kg ou Ton por `cUnid`), modal, Code 128 da chave ("Controle do Fisco"), chave formatada, protocolo ou caixa preta de contingência, "Consulte em:" | 213, 128 (`:1090`) |
| 364-453 | `rlb_2_Rodo`: placas e RNTRC, condutores, vale-pedágio, seguro | 341, 208 (`:23`) |
| 513-593 | `rlb_6_Observacao` (`infAdic/infCpl`), mensagens, data/hora da impressão, sistema | 842, 152 (`:810`); em `:649` vira `btFooter` |
| `:800-806` e dfm `:936` | `rlb_7_Documentos_Titulos`: "Relação dos Documentos Fiscais", colunas | 710, 46 |
| 693-798, dfm `:1415-1495` | `subItens`/`rlbItens`: um item por `infMunDescarga`; memo `Arial` 11 px na largura toda | autoajuste |

- `rlb_2` e `rlb_2_Rodo` somem fora da 1ª página (`:229-232`). `rlb_1`, `rlb_7` e os títulos repetem em toda página; a observação só imprime na 1ª (`rlbItensAfterPrint :703-708`).
- Protocolo (`:292-325`): `tpEmis` normal imprime `nProt` + 3 espaços + `dhRecbto`; offline sem `nProt` troca por caixa preta com "EMISSÃO EM CONTINGÊNCIA. Obrigatória a autorização em 168 horas após esta Emissão (dd/mm/aaaa hh:nn)". Modal no título: "MODAL RODOVIÁRIO DE CARGA" (`:339-344`).
- Tarjas (`:525-578`): sem `procMDFe.cStat` (sem protocolo): "MDF-E NÃO ENVIADO PARA SEFAZ" (sem a de homologação); com `cStat`: homologação "AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL"; 101 ou `cancelado`: "MDF-e CANCELADO"; 100 com `encerrado`: "MDF-e ENCERRADO"; 110: "MDF-e DENEGADO"; `cStat` fora de 100, 101 e 110: o `xMotivo`.
- Documentos (`:711-798`): `CT-e`, `NF-e` e `MDF-e` (`infCTe`, `infNFe`, `infMDFeTransp`) + chave formatada; (`infCT` e `infNF` não existem no 3.00). Dois por linha, alternando (índice par à esquerda, ímpar à direita) e uma linha em branco no fim do município. O texto de `ExibirMunicipioDescarregamento` (padrão falso) e `ImprimeDadosExtras` (padrão com a relação) ficam no padrão.
- `ACBrMDFeDAMDFeClass.pas:92-93` e `:112-114`: `Cancelada` e `Encerrado` (padrão falso); o FPDF só serve para tirar dúvida.

## Interfaces

- **Consome:** `lerRaiz`, `gerarPdf`, `naThread`, `chaveDoXML` (`src/mdfe/qrcode.ts`), `REF`/`ref`/`comAssinatura` de `test/mdfe/apoio.ts`.
- **Produz:**
  - `src/mdfe/damdfe.ts`: `interface OpcoesDAMDFE { logo?: Buffer | string; cancelado?: boolean; encerrado?: boolean; sistema?: string }`, `montarDados(xml, opcoes): DadosDAMDFE`, `paginarDocumentos(municipios: string[][], livrePrimeira: number, livreDemais: number): Documento[][]` (alturas livres em px; o rodoviário passa 350 e 838), `gerarDAMDFE(xml, opcoes?): Promise<Buffer>` (via `naThread`), `desenharDAMDFE(xml, opcoes?)` (thread atual).
  - `src/mdfe/damdfeLayout.ts`: `documentoDAMDFE(dados: DadosDAMDFE): No`.
  - `src/mdfe/index.ts`: `gerarDAMDFE`, `desenharDAMDFE`, `type OpcoesDAMDFE`. `src/servidor.ts`: `POST /mdfe/damdfe`.

## Entregas

1. **`montarDados`.** Raiz `mdfeProc` ou `MDFe`, `mod` 58, senão `ErroDFe('validacao')` ("O XML não é de um MDF-e modelo 58"). Só `modal` `1`; os outros lançam "DAMDFE do modal X entra na parte 10" até lá. Lê `ide` (`modal`, `serie`, `nMDF`, `dhEmi`, `UFIni`, `UFFim`, `tpEmis`, `tpAmb`), `emit` (CNPJ ou CPF, IE, `enderEmit`, fone), `tot` (`qCTe`, `qNFe`, `qMDFe`, `cUnid`, `qCarga` com 4 casas), `rodo` (`infANTT/RNTRC`, `infANTT/valePed/disp`, `veicTracao`, `veicReboque`, condutores), `seg` (`respSeg` 1 EMITENTE, 2 TOMADOR SERVICO; `xSeg`; `nApol`), `infAdic/infCpl` (`quebraLinhas`), `infMDFeSupl/qrCodMDFe`, `protMDFe/infProt` (`nProt`, `dhRecbto`, `cStat`, `xMotivo`). RNTRC do veículo: `prop/RNTRC`, senão o de `infANTT`. Placa formatada `AAA-9999`.
2. **Layout em `damdfeLayout.ts`, na ordem do `Top` do `.dfm`:** cabeçalho 187 px, totais e chave 128, rodoviário 208 (tudo da 1ª página), títulos de documentos 46, documentos, observação 152 (1ª página). Coordenadas, tamanhos e fontes dos filhos saem do `.dfm` nas linhas da tabela, em px, com `pt()`/`fonte()`. Memos de altura fixa (placas e condutores 52 px, vale e seguro 52 px) mostram só as linhas que cabem, 13 px cada; o resto é cortado, como o `TRLMemo` sem autoajuste.
3. **Código de barras e QR Code.** `codigoBarras` (Code 128) da chave em L330 T17 do `rlb_2`; `qrCode` de `qrCodMDFe` em L574 T12, 162 x 136; sem `qrCodMDFe` não sai. "Consulte em:" imprime `https://dfe-portal.sefazvirtual.rs.gov.br/MDFe/consulta`, o literal do `.dfm` (o `.ini` tem outro host: manter o do ACBr).
4. **Paginação.** Altura útil 1071 px (1123 - 2 x 26), linha de documentos 13 px, cada município gasta 27 px fixos (14 de topo e 13 da linha em branco). Na 1ª página sobram 1071 - (187 + 128 + 208 + 46 + 152) = 350 px: **24 linhas, 48 documentos** de um município. Cada continuação leva cabeçalho (187) e títulos (46): 1071 - 233 = 838 px, **62 linhas, 124 documentos**. `paginarDocumentos` cobra os 27 px a cada município e corta por linha (decisão: o Fortes decide pela altura da banda e o `.dfm` não diz como parte um município; confira no olho). Os dois números e `LINHA`, `ALTURA_UTIL` e as alturas ficam em constantes de `damdfe.ts`, e o plano e o teste valem pelas constantes; se a medida do `pdfmake` obrigar a mudar uma, registre em `PROGRESSO.md`.
5. **FOLHA `nn/tt`** na faixa do cabeçalho (`Info = itPagePreview`, texto `0#/0#`, ex.: `01/03`), em todas as páginas, pelo `footer` do pdfmake. A continuação é `{ stack: [cabecalho, títulos, documentos], pageBreak: 'before' }`, como `documentoDACTE`.
6. **Tarjas e opções** como na referência. Letras de 27 px em negrito (`rllMsg1`, `rllMsg2`), no quadro da observação; `sistema` à direita de "DATA / HORA DA IMPRESSÃO: dd/mm/aaaa hh:nn:ss". `usuario`, `site`, `email` e logo expandido do ACBr ficam fora.
7. **Rota `POST /mdfe/damdfe`:** `xml` (puro no corpo ou no JSON), `logo`, `cancelado`, `encerrado`, `sistema` (também na query, `?cancelado=1&encerrado=1&sistema=`). Sem certificado e sem `MDFE_PRODUCAO`, como `/cte/dacte`. XML que não é de MDF-e 58 volta 422.

## Testes

`test/mdfe/damdfe.test.ts` (sobre `REF`; `proc(xml, cStat, nProt)` monta um `mdfeProc` com `protMDFe` fictício):

- `DAMDFE: modelo formatado`: `montarDados(proc(REF))`: chave igual a `formatarChave(chaveDoXML(REF))`, modelo `58`, série com 3 dígitos, número `000.000.001` pelo `nMDF` do `REF`, emissão `dd/mm/aaaa hh:mm:ss` do `dhEmi`, `UFIni`/`UFFim`, `qCTe`/`qNFe`, peso com 4 casas, placas e RNTRC do `REF`; todos lidos do texto do `REF`, não à mão.
- `recusa`: CT-e 57 (`cteProc`), CT-e OS, XML quebrado, e `modal` `2` com `ErroDFe('validacao')`.
- `paginação`: `paginarDocumentos(…, 350, 838)` com um município de N documentos: N = 48 dá `[48]`; 49 dá `[48, 1]`; 172 dá `[48, 124]`; 173 dá `[48, 124, 1]`. Dois municípios de 20: cabem na 1ª (2 x 157 px). Três de 20: o 3º começa na 2ª página. PDF do `REF` com N chaves `infCTe` em um município: `/Type /Page` conta 1, 2, 2 e 3 páginas para 48, 49, 172 e 173; o total do `footer` é igual ao número real.
- `tarjas`: sem `protMDFe` (`MDFe`): "MDF-E NÃO ENVIADO PARA SEFAZ"; `cStat` 100 com `tpAmb` 2: homologação; 100 com `encerrado`: "MDF-e ENCERRADO"; 101 ou `cancelado`: "CANCELADO"; 110: "DENEGADO"; `cStat` 539: o `xMotivo`.
- `contingência`: `tpEmis` 2 sem `protMDFe`: caixa preta com a frase das 168 horas e a data da emissão; com protocolo, o protocolo.
- `QR Code`: com `infMDFeSupl`, `montarDados` traz o texto do QR; sem, não traz.
- `PDF`: `gerarDAMDFE` (thread) devolve `%PDF-` igual em tamanho de ordem a `desenharDAMDFE`; logo PNG válido entra, inválido é ignorado.
- `rota` (`test/mdfe/servidor.test.ts`): XML puro com `?sistema=X` volta `%PDF-`; JSON com `xml`; sem `xml` volta 422; XML do CT-e volta 422.

## Passos

- [ ] Escrever os testes; `node --test test/mdfe/damdfe.test.ts test/mdfe/servidor.test.ts`: falham.
- [ ] Entregas 1 a 3 (dados, bandas, barras e QR); testes de modelo passam.
- [ ] Entregas 4 e 5 (paginação e FOLHA); testes de páginas passam.
- [ ] Entregas 6 e 7 (tarjas, rota); passam.
- [ ] `npm test`, `npm run typecheck` e `npm run build` verdes.
- [ ] Gravar em `saida/` (a partir do `REF` com dados fictícios): `damdfe-rodo.pdf`, `damdfe-rodo-docs-2paginas.pdf` (100 chaves), `damdfe-rodo-docs-3paginas.pdf` (173), `damdfe-rodo-homologacao.pdf`, `damdfe-rodo-cancelado.pdf`, `damdfe-rodo-encerrado.pdf`, `damdfe-rodo-contingencia.pdf`. Se houver MDF-e emitido da parte 05 em `saida/`, também o seu DAMDFE.
- [ ] **PARAR:** mostrar os caminhos ao usuário e esperar a aprovação no olho. Sem ok, a parte 10 não começa.
- [ ] Registrar em `planos/mdfe/PROGRESSO.md`: constantes de paginação (e o que mudou), tarja de "não enviado", desvios.
- [ ] `git add src/mdfe/damdfe.ts src/mdfe/damdfeLayout.ts src/mdfe/index.ts src/servidor.ts test/mdfe/damdfe.test.ts test/mdfe/servidor.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem dado real (regra 15); commit `feat(mdfe): DAMDFE retrato do rodoviario`.

## Fora desta parte

Aéreo, aquaviário e ferroviário (parte 10); PDF de evento (parte 10); DAMDFE paisagem, canhoto e composição de carga do FPDF; `ExpandeLogoMarca`, `usuario`, `site` e `email`; rota de evento.

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes; PDFs de `saida/` aprovados pelo usuário no olho.
