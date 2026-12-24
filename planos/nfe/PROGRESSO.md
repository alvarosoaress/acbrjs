# Progresso da NF-e

Atualize ao fim de cada sessão. O plano está em `planos/nfe/00-visao-geral.md`.

## Estado

Ordem de execução: 01 a 04 → I1 → I2 → 05 e 06 → 12 e 13 → 07 a 10 → 14. Em 2026-11-12 a importação por NSU foi adiantada a pedido do usuário: a manifestação saiu da parte 10 e a antiga parte 11 virou a I2. No mesmo dia o DANFE (12 e 13) também foi adiantado: ele só depende do XML.

| # | Parte | Estado | Data |
|---|---|---|---|
| 01 | Base | pronta | 2026-11-12 |
| 02 | Gerador: cabeçalho | pronta | 2026-11-12 |
| 03 | Gerador: item e ICMS | pronta | 2026-11-12 |
| 04 | Gerador: demais tributos | pronta | 2026-11-12 |
| I1 | Evento e manifestação | pronta, sem teste real | 2026-11-12 |
| I2 | Distribuição DF-e e importação por NSU | pronta, sem teste real | 2026-11-12 |
| 05 | Gerador: totais | pronta | 2026-11-12 |
| 06 | Reforma tributária | pronta, sem monofásico | 2026-11-12 |
| 07 | Assinatura e status | pronta, status real 107 em MG | 2026-11-12 |
| 08 | Autorizar | pronta, NF-e autorizada em MG | 2026-11-12 |
| 09 | Consulta e eventos | pronta, consulta e cancelamento reais em MG | 2026-11-12 |
| 10 | Inutilização | pronta, sem teste real | 2026-11-12 |
| 12 | DANFE de uma página | pronta, layout aceito | 2026-11-12 |
| 13 | DANFE com várias páginas | pronta, layout aceito | 2026-11-12 |
| 14 | Acabamento | pronta; plano concluído | 2026-11-12 |

## O que cada parte entregou

<!-- ### Parte NN: título (data)
- o que entrou
- contagem de testes -->

### Parte 01: base (2026-11-12)
- `schemas/nfe/`: 51 XSD. Os 50 da lista e `tiposBasico_v1.03.xsd`, que os eventos e a distribuição incluem.
- `data/ACBrNFeServicos.ini`: cópia idêntica à do ACBr.
- `src/comum/servicos.ts`: modelo `'NFe'`; a UF aceita também `'AN'` e `'SVRS'` (tipo `Autorizador`). O fallback de versão não mudou: `RecepcaoEvento` resolve na 4.00 e `NFeDistribuicaoDFe` na 1.01.
- `package.json`: subcaminho `./nfe`. `src/nfe/index.ts` vazio.
- `test/nfe/`: 18 XML `NFe-Simples-*` do ACBr e `servicos.test.ts` (3 testes).
- cNF proibido: a lista de 8 dígitos de `ACBrDFeUtil.pas:985-988` é igual a `CODIGOS_BLOQUEADOS` (20 valores). Nada mudou.
- `npm test`: 50 passam, 5 pulados. `typecheck` e `build` limpos.

### Parte 02: gerador, cabeçalho (2026-11-12)
- `src/nfe/model.ts`: `NFe`, `Ide`, `NFref` (união, um documento por grupo), `Emit`, `Dest`, `Endereco`, `LocalRetiradaEntrega`, `AutXML`. O documento é um campo só, `CNPJCPF`, como no ACBr.
- `src/nfe/gerar.ts`: `gerarNFe` com chave, `ide` (com `NFref`), `emit`, `dest`, `retirada`, `entrega`, `autXML`. Exportado em `src/nfe/index.ts`.
- `test/nfe/apoio.ts` (`referencia`, `ref`) e `test/nfe/gerar.test.ts` (6 testes).
- Referência x `.pas`: nenhuma diferença no cabeçalho de `NFe-Simples-CST00.XML`. `NFref`, `retirada` e `autXML` foram conferidos com trechos de `NFe-Completa-CST00.XML`.
- Opções do ACBr que ficam desligadas por padrão e não foram portadas: `AjustarTagNro`, `NormatizarMunicipios`, `ValidarInscricoes` (`:214-219`).
- `npm test`: 56 passam, 5 pulados. `typecheck` limpo.

### Parte 03: gerador, item e ICMS (2026-11-12)
- `src/nfe/model.ts`: `Det`, `Prod`, `Imposto`, `ICMS` (união por `tipo`) e os blocos reutilizados (`FCP`, `FCPST`, `FCPDif`, `FCPSTRet`, `Efet`, `Deson`, `STDeson`, `Dif`, `ST`). `NFe.det` é obrigatório.
- `src/nfe/gerar.ts`: `gerarDet` (`prod`, `imposto`, `infAdProd`), `gerarProd`, `gerarImposto`, `gerarICMS`.
- CST cobertos: 00, 10, 20, 30, 40/41/50 (`ICMS40`), 51, 60, 70, 90, partilha 10 e 90 (`ICMSPart`), repasse 41 e 60 (`ICMSST`).
- Casas: `vUnCom` e `vUnTrib` 10; `qCom` e `qTrib` 4; alíquotas 4; valores 2. Exceções do `.pas` mantidas: `pRedBC` da partilha do CST 10 e `pMVAST` do CST 90 saem com 2.
- Referência x `.pas`: `prod` e `ICMS` iguais em `NFe-Simples-CST00`, `-CST20`, `-CST40` e `-CST60`. O arquivo `NFe-Simples-CST40.XML` traz um `ICMS10`, não um `ICMS40`; ele serve de referência do CST 10.
- Sem referência, esperado escrito à mão: 30, 40, 51, 60 com valores, 70, 90, `ICMSPart`, `ICMSST`. Falta validar no XSD (parte 05).
- Fora do escopo: opções `ForcarGerarTagRejeicao938/906` (padrão `fgtNunca`, `:1953-1979`); `ICMSPrevistoPagtoAntecip` (`:2749`); `xProd` fixo de homologação (`:1182-1185`, só vale para modelo 65 e `tpImp` que o modelo não aceita); alerta de GTIN inválido e de mais de 990 itens; `impostoDevol` e `obsItem`.
- Adiado para a parte 06: omitir o ICMS quando `finNFe` é crédito ou débito (`:1876-1879`), porque depende de `tpNFCredito`/`tpNFDebito`. Até lá, `imposto.ICMS` é opcional e sai quando informado.
- `npm test`: 69 passam, 5 pulados. `typecheck` limpo.

### Parte 04: gerador, demais tributos do item (2026-11-12)
- `src/nfe/model.ts`: variantes de `ICMS` monofásicas (`02`, `15`, `53`, `61`) e do Simples Nacional (`SN101`, `SN102`, `SN201`, `SN202`, `SN500`, `SN900`); `IPI`, `PISCOFINS` (serve `PIS` e `COFINS`), `PISCOFINSST`, `ICMSUFDest`, `ImpostoDevol`, `ObsItem`, `GCred`.
- `src/nfe/gerar.ts`: `gerarIPI`, `gerarPISCOFINS`, `gerarPISCOFINSST`, `gerarICMSUFDest`; `impostoDevol`, `obsItem` e `gCred` em `gerarDet`/`gerarProd`.
- O grupo do ICMS vem de `tipo`, não de `emit/CRT` como no ACBr (`:2071`, `:2754`).
- PIS e COFINS usam os nomes `aliq` e `valor` no modelo; saem como `pPIS`/`vPIS` e `pCOFINS`/`vCOFINS`.
- Referência x `.pas`: o `<det>` inteiro é igual nos 9 `NFe-Simples-*` sem `-RT`. Nenhum ficou sem teste de igualdade.
- Sem referência, esperado escrito à mão: ICMS 02, 53 e 61; `SN102`, `SN202`; IPI; PIS/COFINS fora do CST 99; `PISST`, `COFINSST`, `ICMSUFDest`, `impostoDevol`, `obsItem`, `gCred`. Falta validar no XSD (parte 05).
- Fora do escopo: IPI omitido com `tpImp` simplificado tipo 2 (`:2983`, valor que o modelo não aceita); opção `GerarTagIPIparaNaoTributado` desligada; alertas de `vBC`/`pIPI` junto com `qUnid`/`vUnid` e de `xCampo`; II e ISSQN.
- Adiado para a parte 06: omitir IPI, PIS, COFINS e `ICMSUFDest` em nota de crédito, de débito ou compra governamental (`:1876-1908`). Até lá, cada grupo é opcional e sai quando informado.
- `npm test`: 80 passam, 5 pulados. `typecheck` limpo.

### Parte I1: evento e manifestação (2026-11-12)
- `src/nfe/evento.ts`: `gerarEvento`, `enviarEvento` (monta o `envEvento` com `idLote` = `Date.now()`), `lerRetornoEvento`. `procEventoNFe` por concatenação.
- `src/nfe/manifestar.ts`: `manifestar`, `gerarManifestacao`. `cOrgao` 91, `CNPJ` do pedido, URL do `AN`. `dhEvento` com 91 sai no fuso de Brasília (`DF`), como o `GetUTCUF` do ACBr.
- `chaveValida` não foi necessária: a chave só é conferida por formato (44 dígitos). Nada mudou em `src/comum/` nesta parte.
- **XSD com defeito:** `leiauteConfRecebto_v1.00.xsd` redefine `TCOrgaoIBGE`, que `tiposBasico_v1.03.xsd` já tem, e não compila. `leiauteCCe_v1.00.xsd` tem o mesmo problema (parte 09). Os testes usam `validarEvento` (`test/nfe/apoio.ts`, antes `validarManifestacao`), que tira a cópia só em memória. `schemas/` não foi editado.
- Teste de envio sem rede: `simularSefaz` (`test/nfe/apoio.ts`) troca `https.request` e confere URL, `SOAPAction` e corpo.
- **Sem teste real:** falta a senha do certificado e uma NF-e emitida contra o CNPJ de testes. Roda com `NFE_MANIFESTAR=1`, `NFE_CHAVE`, `NFE_TIPO`, `CTE_PFX`, `CTE_PFX_SENHA`.

### Parte I2: distribuição DF-e (2026-11-12)
- `src/comum/soap.ts`: campo `embrulhar` em `Chamada` e parâmetro `acao` em `envelope`: o corpo vai em `<acao xmlns="…"><nfeDadosMsg>…</nfeDadosMsg></acao>`, como o `FPBodyElement` do ACBr. `extrairResultado` já acha `nfeDistDFeInteresseResult`. Testes do CT-e verdes.
- `src/nfe/distribuicao.ts`: `distribuicaoDFe`, `gerarDistribuicao` (uma das 3 formas; mais de uma lança erro), `lerDistribuicao` (pura). `nProt` do `procEventoNFe` sai do `retEvento`, porque o `detEvento` do cancelamento traz o protocolo da nota.
- `README.md`: seção "Importar notas pelo NSU".
- **Sem teste real:** cStat, `maxNSU` e os `schema` vistos ficam pendentes. Roda com `NFE_DISTRIBUICAO=1`, `CTE_PFX`, `CTE_PFX_SENHA`. Uma chamada só (656).
- `npm test`: 91 passam, 7 pulados. `typecheck` e `build` limpos.

### Parte 05: gerador, totais e fechamento (2026-11-12)
- `src/nfe/model.ts`: `Total`, `ICMSTot`, `RetTrib`, `Transp`, `Transporta`, `RetTransp`, `Veiculo`, `Vol`, `Cobr`, `Fat`, `Dup`, `Pag`, `DetPag`, `Card`, `InfIntermed`, `InfAdic`, `ProcRef`, `Compra`, `InfRespTec`. `total`, `transp` e `pag` são obrigatórios em `NFe`.
- `src/nfe/gerar.ts`: `gerarTotal`, `gerarTransp`, `gerarCobr`, `gerarDetPag`, `gerarInfAdic`; `pag`, `infIntermed`, `compra` e `infRespTec` direto em `gerarNFe`. O gerador não soma os itens. Os campos obrigatórios do `ICMSTot` saem `0.00` quando ausentes.
- `vProdLiqTot` entrou já nesta parte (uma tag opcional no início de `total`).
- **Teste de igualdade:** os 9 `NFe-Simples-*` sem `-RT` são iguais ao XML do ACBr, do `<NFe>` ao `</NFe>`. Os arquivos terminam em `\r\n`; o teste tira com `trim()`.
- **XSD:** os 9 passam com a `Signature` vazia de `comAssinatura` (`test/nfe/apoio.ts`). Nenhum valor precisou ser trocado.
- Validados no XSD também os casos escritos à mão das partes 03 e 04: ICMS 30, 40, 51 (zerado e com valores), 60, 70, 90 (vazio e completo), `Part`, `ST`, 02, 53, 61, `SN102`, `SN202`, `SN900`; IPI, PIS/COFINS com ST, `ICMSUFDest`, `impostoDevol`, `obsItem`, `gCred`, CEST.
- **Defeito achado pelo XSD:** no CST 90 e no repasse (`ICMSST`), o bloco FCP saía só com o valor preenchido (ex.: `pFCP` sem `vBCFCP` e `vFCP`), e o XSD exige os três. Agora zero sai `0.00` em todo bloco FCP. O teste do CST 90 da parte 03 mudou.
- Dado de teste inválido: `motDesICMSST: '7'` nos testes de texto das partes 03 e 04. O XSD só aceita 3, 9 e 12; os testes de XSD usam 9.
- Alertas do ACBr não portados (o XSD pega): mais de 120 `dup`, 100 `detPag`, 5 `reboque`, 10 `obsCont`/`obsFisco`; `xCampo` vazio ou com mais de 20.
- `npm test`: 95 passam, 7 pulados. `typecheck` limpo.

### Parte 06: reforma tributária (2026-11-12)
- **Sem extração para `src/comum/`.** O `gIBSCBS` da NF-e difere do CT-e: `gRed` sai sempre com compra governamental, `gTribCompraGov` depende do `pRedutor` e o `gALCZFMCBS` da NF-e tem outro tipo no XSD. O código ficou em `src/nfe/gerar.ts`; o CT-e não mudou.
- `src/nfe/model.ts`: `IS`, `IBSCBS`, `GIBSCBS`, `GDif`, `GDevTrib`, `GRed`, `GCredPres`, `IBSCBSTot`, `GCompraGov`, `GPgto`. Campos novos: `Ide` (`cMunFGIBS`, `tpNFDebito`, `tpNFCredito`, `gCompraGov`, `gPagAntecipado`), `Prod` (`vUnComLiq`, `vProdLiq`, `indBemMovelUsado`), `Det` (`vItem`), `Total` (`ISTot`, `IBSCBSTot`, `vNFTot`), `NFe.gPgto` (sai em `gPgtoVinc`, depois de `infIntermed`).
- `src/nfe/gerar.ts`: `gerarIS`, `gerarIBSCBS`, `gerarIBSCBSTot`; `gCompraGov` e `gPagAntecipado` no fim de `ide`.
- CST cobertos: 000, 200, 510, 515, 550 e 830 (`gIBSCBS`), 800 (`gTransfCred`), 811 (`gAjusteCompet`). Também `gEstornoCred`, `gCredPresOper`, `indDoacao` e os totais `gMono` e `gEstornoCred`. Os outros CST saem só com `CST` e `cClassTrib`, como no ACBr.
- Supressão portada de `:1860-1908`: crédito, débito ou `tpOperGov` 2 tiram ICMS, IPI, PIS, COFINS e `ICMSUFDest`. Exceções: `tpNFCredito` 03, 04, 06 e `tpNFDebito` 06, 07; com `tpNFDebito` 06, ICMS e IPI continuam fora. `gEstornoCred` sai zerado com `tpNFDebito` 07.
- **Igualdade com os `NFe-Simples-RT-*`:** os XML seguem um layout anterior ao writer e ao XSD. O teste aplica `comoNoWriter` (`test/nfe/gerar.test.ts`) antes de comparar: tira `pISEspec`, insere `vIBS`, tira `gIBSCredPres`/`gCBSCredPres` de dentro de `gIBSCBS`, tira `DFeReferenciado`; no CST15 e no CSOSN101, tira `IBSCBS` e `IBSCBSTot`. O resto é igual nos 9. O RT-CST15 usa outro emitente (`18760540000139`). Os 9 gerados passam no XSD. Isso resolve a pendência dos RT: vale o XSD copiado, que bate com o writer.
- `npm test`: 109 passam, 7 pulados. `typecheck` limpo.

### Parte 07: assinatura, XSD e status (2026-11-12)
- `src/nfe/xsd.ts`: `validarNFe`. `src/nfe/status.ts`: `statusServico`, `gerarConsStatServ`, `lerStatus`. `chaveDoXML` em `src/nfe/gerar.ts`. Os três exportados em `src/nfe/index.ts`.
- Assinatura: `assinar(gerarNFe(nfe), 'infNFe', cert)` funcionou sem mudar `src/comum/assinar.ts`. A nota assinada passa no XSD.
- **`src/comum/soap.ts` mudou:** a NF-e 4.00 responde em `<nfeResultMsg>`, não em `<acaoResult>`. `extrairResultado` aceita os dois. Achado no status real; o evento (I1) teria o mesmo erro, porque `simularSefaz` responde com `<acaoResult>`.
- **Status real:** MG, homologação, 2026-11-12 18:05, `107 Servico em operacao` (`W-3.4.49`). O retorno de MG não traz `tMed`. O certificado veio do `.env` (`node --env-file=.env`).
- `test/nfe/assinar.test.ts` (3) e `test/nfe/status.test.ts` (4, um real). `npm test`: 121 passam, 8 pulados. `typecheck` limpo.

### Parte 08: autorizar (2026-11-12)
- `src/nfe/autorizar.ts`: `autorizar(nfe, cfg)`, `lerRetorno`, `gerarEnviNFe`. Lote de 1 nota, `indSinc=1`, sem zip, `idLote` = `Date.now()`. Limite de 500 KB medido em bytes do `enviNFe`. Com `103`, consulta o recibo (`consReciNFe`) enquanto vier `105`: até `tentativas` (padrão 5), com `intervaloMs` (mínimo e padrão 1000) antes de cada consulta. O resultado traz `nRec` quando houve recibo.
- `src/nfe/avisos.ts`: `verificar(nfe)`. CNPJ/CPF de emitente, destinatário, retirada, entrega, `autXML`, transportadora, intermediador e responsável técnico; municípios de `ide`, emitente, destinatário, retirada, entrega e `retTransp`; chaves de `NFref` e `gPagAntecipado`. Destinatário no exterior é pulado.
- **Validadores movidos** para `src/comum/validadores.ts` (`cnpjValido`, `cpfValido`, `municipioValido`, `chaveValida`): um documento não importa de outro. `src/cte/avisos.ts` os reexporta; os testes do CT-e não mudaram.
- `simularSefaz` (`test/nfe/apoio.ts`) agora recebe as respostas em ordem e tira a ação do `SOAPAction`.
- Exportados em `src/nfe/index.ts`: `autorizar`, `lerRetorno`, `gerarEnviNFe`, `verificar` e os tipos.
- **Emissão real:** MG, homologação, série 888, nNF 794533066, `100 Autorizado o uso da NF-e`, protocolo `<nProt>`. `nfeProc` em `saida/`.
- **Rejeição vista:** `480 Codigo Municipio do Emitente diverge do cadastrado na UF` com Belo Horizonte (o CT-e aceita). A consulta de cadastro da SEFAZ-MG (feita à parte, só leitura) deu outro município, `indCredNFe 1`. IBS/CBS foi enviado (CST 000); não se testou sem ele.
- `test/nfe/autorizar.test.ts`: 6 testes (1 real). `npm test`: 126 passam, 9 pulados. `typecheck` limpo.

### Parte 09: consulta, cancelamento e carta de correção (2026-11-12)
- `src/nfe/consultar.ts`: `consultar(chave, tpAmb, cert)`, `lerConsulta`, `gerarConsSitNFe`. Devolve `cStat` da raiz, `nProt`, `protNFe` e os `procEventoNFe` como vieram.
- `src/nfe/cancelar.ts`: `cancelar`, `gerarCancelamento` (110111; `xJust` de 15 a 255, `nProt` de 15 dígitos). `src/nfe/cce.ts`: `cartaCorrecao`, `gerarCCe` (110110; `xCorrecao` de 15 a 1000, `xCondUso` de `EventoClass.pas:917-926`). Os dois usam `gerarEvento`/`enviarEvento` da I1, com a UF da chave como autorizador. Exportados em `src/nfe/index.ts`.
- `validarManifestacao` (`test/nfe/apoio.ts`) virou `validarEvento` e também tira o `TCOrgaoIBGE` repetido de `leiauteCCe_v1.00.xsd`. O cancelamento valida com `validarXSD` direto: `leiauteEventoCancNFe` não tem o defeito.
- **Consulta real:** a nota reservada devolveu `100`; a cancelada, `101 Cancelamento de NF-e homologado` com 1 `procEventoNFe`.
- **Cancelamento real:** nNF 794533972 emitida para isso (protocolo `<nProt>`) e cancelada: `135 Evento registrado e vinculado a NF-e.`, protocolo do evento `<nProt>`. O `procEventoNFe` passa em `procEventoCancNFe_v1.00.xsd`.
- **Carta de correção sem teste real:** o plano não pede. Roda só pela API (`cartaCorrecao`).
- `npm test`: 131 passam, 11 pulados. `typecheck` limpo.

### Parte 10: inutilização (2026-11-12)
- `src/nfe/inutilizar.ts`: `inutilizar(pedido, cert, timeoutMs?)`, `gerarInutilizacao`, `lerRetornoInut` (pura). Sucesso = 102; o `ProcInutNFe` é o pedido assinado + o `retInutNFe` como veio. Exportados em `src/nfe/index.ts`.
- `ano` aceita 4 ou 2 dígitos e sai com 2. Recusa com `ErroDFe` de validação: `xJust` fora de 15 a 255, CNPJ sem 14 caracteres, faixa invertida ou fora de 1 a 999.999.999, série acima de 999.
- `test/nfe/inutilizar.test.ts`: 5 testes (1 real). Id conferido à mão; pedido assinado no `inutNFe_v4.00.xsd` e `ProcInutNFe` no `procInutNFe_v4.00.xsd`; envio simulado a MG.
- **Sem teste real:** roda com `NFE_INUTILIZAR=1`, `NFE_NNF`, `CTE_PFX`, `CTE_PFX_SENHA`. Inutiliza 1 número da série 888 em MG.
- `npm test`: 135 passam, 12 pulados. `typecheck` limpo.

### Partes 12 e 13: DANFE (2026-11-12)
- **Movido para `src/comum/`:** `pdf.ts` (primitivas de desenho, Code 128, registro das fontes, `gerarPdf`) e `pdfDados.ts` (leitura do XML, máscaras do ACBr, logo). Saíram de `src/cte/dacteLayout.ts` e `src/cte/dacte.ts`, que agora importam de lá. O QR Code ficou no DACTE. `test/dacte.test.ts` segue verde.
- Novo em `comum/pdf.ts`: `caixa` (retângulo só com contorno), `larguras(colunas, total)` e `quebrarTexto`, que mede o texto com o pdfkit do próprio pdfmake.
- `src/nfe/danfe.ts`: `montarDados` e `gerarDANFE(xml, { logo?, cancelada?, sistema? })`. Aceita `nfeProc` ou `NFe` sem protocolo. Exportado em `src/nfe/index.ts`.
- `src/nfe/danfeLayout.ts`: canhoto, emitente, destinatário, retirada, entrega, fatura, duplicatas (até 60), pagamento (até 16), imposto, transporte, itens, continuação das informações complementares e dados adicionais.
- **Quebra de página pelo pdfmake, sem cálculo próprio de altura.** Cada item é uma tabela de uma linha, que cresce com a descrição. Emitente, canhoto e dados adicionais vão no `background`, em posição fixa; `FOLHA n/total` vai no `header`, o único lugar que conhece o total. A margem superior reserva emitente + cabeçalho dos itens para as páginas 2 em diante. Na página 1, `pageBreakBefore` manda para a página seguinte o bloco que invadiria os dados adicionais; o fim de cada bloco é lido de um marcador invisível posto depois dele.
- **Dados adicionais:** 10 linhas no quadro (458 px, fonte de 9 px). O resto vai para o quadro de continuação depois dos itens, que pode quebrar de página.
- **Limites conhecidos:** o `header` do pdfmake descarta o que passa da margem superior, e uma banda no pé da página descarta a linha de memo que não cabe depois do canvas (por isso os textos dos dados adicionais vêm antes do canvas). Campo de uma linha não quebra nem corta. Duplicata além da 60ª e pagamento além do 16º não saem. A coluna do código do produto é fixa em 52 px.
- **Conferido no olho** em `saida/`: `danfe-1-item.pdf`, `danfe-60-itens.pdf` (3 folhas), `danfe-adicionais-longos.pdf`, `danfe-autorizada.pdf`. São de XML de referência. Do `nfeProc` real (partes 08 e 09): `danfe-real-autorizada.pdf` e `danfe-real-cancelada.pdf`, gerados em 2026-11-12. O usuário aceitou o layout de uma e de várias páginas. Faixa de cancelada, retirada/entrega, logo e mais de um volume só passaram pelo teste automático.
- `test/nfe/danfe.test.ts`: 6 testes. `npm test`: 115 passam, 7 pulados. `typecheck` e `build` limpos.

### Parte 14: acabamento, parcial (2026-11-12)
- Feito: todo `throw` de `src/nfe/` usa `ErroDFe`; `gerarDANFE` exportado; `dist/nfe/index.js` e `.d.ts` gerados e importados por um script fora de `src/` (`gerarNFe`, `gerarDANFE`); seção do DANFE no `README.md`; mapa de `nfe/` e de `comum/pdf*.ts` em `src/CLAUDE.md`.

### Parte 14: acabamento, conclusão (2026-11-12)
- `verificar` agora avisa quando a soma do `vProd` dos itens com `indTot` 1 difere de `ICMSTot/vProd`.
- `README.md`: tabela dos dois documentos, exemplo de ponta a ponta da NF-e (status, emitir, DANFE, consultar, cancelar), resultados da NF-e na tabela de sucesso. O exemplo foi extraído do `README.md` e passou no `tsc` contra o `dist/`.
- `CLAUDE.md` da raiz: escopo da NF-e, estrutura, fluxo da autorização, 6 sintomas, regras do "Nunca", glossário, perguntas em aberto. `src/CLAUDE.md`: mapa completo de `nfe/` e tabela dos serviços SOAP. `test/CLAUDE.md`: arquivos de `test/nfe/` e testes reais `NFE_*`. `PROGRESSO.md` da raiz aponta para cá.
- `dist/nfe/index.js` e `.d.ts` gerados. Um script fora de `src/` importou `acbrjs/nfe` pelo `dist/` e chamou `gerarNFe`, `verificar` e `gerarDANFE` com a referência. Apagado depois.
- Critério final atingido: NF-e emitida, consultada e cancelada em MG, série 888, e DANFE do `nfeProc` real aceito pelo usuário.
- `npm test`: 135 passam, 12 pulados. `typecheck` e `build` limpos.

### PDF de evento e `imprimir` (2026-12-10)
- `src/nfe/danfeEvento.ts`: porte do `TfrlDANFeEventoRLRetrato` (`ACBrNFeDANFeEventoRLRetrato.pas` e `.dfm`). `gerarPDFEvento(xmlEvento, { logo?, sistema?, nfe? })` aceita `procEventoNFe` ou `evento` sem retorno; com a nota, saem os quadros do emitente e do destinatário. Os quadros por `tpEvento` seguem o `AjustarLayout` e o `InicializarDados`: justificativa no cancelamento, na substituição e nas manifestações; condições de uso e correção na CC-e; descrição no EPEC, no comprovante de entrega e no ator interessado.
- `imprimir(xmlNFe, eventos?, opcoes?)`: sem evento, o DANFE (pedido do usuário); senão, o evento que o `ImprimirEVENTOPDF(AStream, ANFe)` do ACBr imprime (`eventoDaNota`): o primeiro da lista com a chave da nota, com ela; sem nenhum da chave, o primeiro da lista, sem a nota. A regra anterior, do último por `dhRegEvento`, foi desfeita a pedido do usuário no mesmo dia.
- `test/nfe/danfeEvento.test.ts`: 5 testes. Conferidos no olho em `saida/`: `evento-cancelamento.pdf` e `evento-cce.pdf`, de dados de teste. Nenhum evento real foi impresso.

## Sincronizações com o ACBr

Histórico das rodadas em `.claude/skills/atualizar-acbr/HISTORICO.md`.

- **r49082 → r49415 (2026-11-27), NT 2026/005 v1.00 e 2026.008 v1.01:** XSD `leiauteNFe` e `DFeTiposBasicos` copiados. Portados `emit/tpRegimeIBSCBS`, `prod/cAtivSN`, `IBSCBS/gTribSN`, `IBSCBSTot/gTribSN` (depois de `gEstornoCred`), ICMS e IPI na nota de débito 06 com `ICMSPrevistoPagtoAntecip` (antes fora do escopo), e o emitente sem IE sem grupo ICMS. Ficaram fora: NF-e ABI, eventos não portados (110300, dPrevEntrega, aceite de débito) e NFC-e.
- **DANFE da reforma (2026-11-27):** porte do `TfrlDANFeRLRetratoRTC` (`ACBrNFeDANFeRLRetratoRTC.pas` + `ACBrNFeDANFeRTC.pas`, r49415) em `src/nfe/danfeReforma.ts`, agora o padrão de `gerarDANFE`. O retrato anterior segue com `leiaute: 'padrao'`. Vem com o código do produto antes da descrição (`ImprimeCodigoProduto`), sem o EAN (`ExibeEAN` desligado por padrão).
- **r49415 → r49538 (2026-12-03):** NT 2026/005: o CRT e o `tpRegimeIBSCBS` do emitente decidem os grupos (`regrasSN` em `src/comum/util.ts`, como o `fggPelasRegrasNT` padrão do ACBr). Simples (CRT 1) sem regime perde o `gIBSCBS`; `gIBSSN`/`gCBSSN` saem, mesmo zerados, só com CRT 1 ou 2 sem regime e CRT 3 com regime 2 ou 3, e o `gTribSN` informado fora disso é descartado. `pDevTrib` passou a 4 casas; o `gTribSN` do total segue as mesmas regras, com zeros. As referências `NFe-Simples-RT-CSOSN*` (CRT 1) são anteriores à regra e o `comoNoWriter` as ajusta. cStat 120 (autorizada com alerta) conta como autorizada em `autorizar` e no DANFE. O DANFE da reforma imprime a linha da fatura (`nFat`) mesmo sem duplicatas, e a última duplicata da linha vai até a borda. Ficaram fora: `fggNunca`/`fggSempre`, NF-e ABI e os leiautes paisagem/FPDF. O `gTribSN` zerado não foi enviado à SEFAZ.
- **r49538 → r49825 (2026-12-16), NT 2025.002 v1.60 e 2026.004 v1.02:** XSD `leiauteNFe` e `DFeTiposBasicos` copiados. O padrão do ACBr passou a `fggSomentegIBSCBS` (a NT 2026/005 foi prorrogada e o `gTribSN` reprovava): `gIBSCBS` sempre, `gTribSN` nunca. `regrasSN` segue o padrão novo; as regras da NT ficam em `emit.regrasNT2026005: true`. Muda a saída do Simples Nacional. Portados:
  - IBS/CBS: `gRedBC`, `gCBS/indTransicao408`, `gTransfCred/competApur` (obrigatório no XSD; **quebra** quem usa CST 800), `gEstornoCred/dPerda`, `gCredPresOper/xDecPag` (com `cCredPres` 01 a 04, vazio sai a declaração padrão sem acento) e `IS/pIS` com 4 casas;
  - `ide/gPagAntecipado` não sai mais (regra BC01-10) e foi para o item (`det.gPagAntecipado`, `gRefNFe`). **Quebra** quem usava `ide.gPagAntecipado`;
  - `prod/indBemMovelUsado` passou de booleano a `'1' | '2' | '3'` (**quebra**), `prod/nDPI` e `prod/identProd`;
  - `emit/gIdentificacaoAdicional` e `gContranotaPR` (`cIndOpCN`), `dest/cCIBObra` e `dest/gIdentificacaoAdicional`;
  - `det/DFeReferenciado` em lista (até 99) com `indRefPerda`, antes fora do escopo;
  - `tpNFDebito` 09 entre as exceções que mantêm ICMS/IPI/PIS/COFINS; no débito 06, só o ICMS `PrevistoPagtoAntecip` sai;
  - emitente sem IE: também perde o `ICMSUFDest`, e `ISENTO`, devolução e crédito 03 mantêm o ICMS;
  - DANFE da reforma: informações complementares com 367 px e o fisco a partir de 366, memos em Arial 9 (6 linhas de 11 px, medida do GDI suposta, não lida no Fortes), continuação em Arial 9.

  Uma NF-e (CRT 3) foi autorizada em MG homologação com o XSD novo; a de CRT 1 foi rejeitada com 180 (o titular é do regime normal), então o padrão novo do Simples não passou pela SEFAZ. Ficaram fora: o quadro PAGAMENTO do DANFE (`ExibeCampoDePagamento = eipQuadro`, desligado por padrão), `ExpandirDadosAdicionaisAuto`, `ACBrNFeReportData.pas` (ainda sem uso), os eventos 211111 e de vínculo de pagamento, NFC-e, paisagem, simplificado, etiqueta, FastReport e FPDF.

## Desvios em relação ao ACBr

<!-- o que o ACBr faz / o que fazemos / por quê -->

| Onde | ACBr | acbrjs | Por quê |
|---|---|---|---|
| `emit/IE` (`:754-758`) | Vazia gera `<IE/>`; desde r49415, sem IE o grupo ICMS não sai | Vazia omite a tag e o grupo ICMS | O XSD aceita a IE ausente, não vazia |
| `NFref` (`:614-628`) | Um `NFref` pode levar vários documentos | Um documento por `NFref` | O XSD é uma escolha |
| `refNFe`, `refNFeSig`, `refCTe` (`:638`) | Tira o prefixo literal da chave | Sai como informado | A chave já vem com 44 posições |
| `dest` (`:399-401`) | Sempre gerado no modelo 55, mesmo vazio | Obrigatório no modelo | Mesmo efeito, com erro cedo |
| `dest/idEstrangeiro` vazio (`:846-849`) | Tag vazia | Igual, escrita à mão | `tag()` não gera tag vazia |
| `ide/dhCont`, `xJust` (`:579-591`) | Gera | Gera desde a contingência (`planos/contingencia/`) | — |
| Chave com `avulsa/CNPJ` (`:314-315`) | Usa o CNPJ do órgão | Sempre o do emitente | `avulsa` fora do escopo |
| `det/@nItem` (`:1128`) | Lê `Prod.nItem` | Posição na lista, a partir de 1 | Não deixa numerar errado |
| `ICMS10` e `ICMS90` com `UFST` ou `pBCOp` (`:2122`, `:2181`, `:2689`) | Gera `pRedBC`, `pBCOp` e `UFST` dentro de `ICMS10`/`ICMS90` | Só em `ICMSPart` | O XSD só tem essas tags na partilha |
| `ICMSPart` do CST 90 (`:2677-2698`) | `vICMSDeson` antes de `pBCOp` | `pBCOp`, `UFST` e depois a desoneração | Ordem do XSD |
| `ICMSPart`: `vICMSSTDeson`, `cBenefRBC`, `pFCPDif` (`:2194`, `:2578`, `:2625`) | Gera se informados | Não gera | O XSD não tem essas tags na partilha |
| `ICMSPart` do CST 90: FCP ST (`:2661`) | Não gera | Gera se informado | O XSD aceita |
| PIS e COFINS no modelo 55 (`:3083`, `:3249`) | Sempre gerados, mesmo sem dados | Só quando informados | A supressão da parte 06 precisa do grupo opcional |
| IPI (`:2995-2999`) | Não sai com CST 00 e tudo zerado | Sai sempre que informado | Sem objeto padrão, informado é intenção |
| `ICMS15`: `pRedAdRem` e `motRedAdRem` (`:2021`) | Saem quando `qBCMono` não é zero | Saem quando `pRedAdRem` é maior que zero | O par é opcional no XSD; o ACBr geraria `motRedAdRem` vazio |
| `orig` nos CSOSN 102, 103, 300, 400 e 900 (`:2760-2763`) | Opcional | Obrigatória | Mesmo campo dos outros grupos; erro cedo |
| `ICMSSN900`: bloco do ST (`:2918`) | Sai com `vBCST` ou `vICMSST` | Igual; difere do `ICMS90`, que olha também `pICMSST` | Regra do ACBr mantida |
| `gCred` acima de 4 (`:3483`) | Alerta | `ErroDFe` de validação | O XSD limita em 4; ainda não há `avisos` na NF-e |
| `obsCont`, `obsFisco` (`:3208`) | `xCampo` como informado | `xCampo` escapado por `grupo()` | Mesmo XML para texto sem `& < > "` |
| `identProd/cIdentProd` (`:1972`) | Uma tag por item da lista | Uma só | O XSD aceita uma |
| `gIdentificacaoAdicional` (`:894`) | CPF e CNPJ em campos separados; os dois dão alerta e sai o CPF | Um campo; CPF até 11 caracteres, como `CNPJCPF` | Padrão do modelo |
| Manifestação: `cOrgao` (`EventoClass.pas:723`) | UF da chave se não informado | Sempre 91 | O Ambiente Nacional recebe a manifestação |
| `procEventoNFe` (`WebServices.pas:3834-3848`) | Remonta `evento` e `retEvento` | Concatena o evento assinado e o `retEvento` como vieram | Não reformatar XML assinado |
| Bloco FCP no `ICMS90` e no `ICMSST` (`:2607-2621`) | Valor zero do bloco é omitido | Sai `0.00` | O XSD exige os três valores juntos |
| `pag` sem `detPag` (`:3721-3725`) | `<pag/>` vazio | `pag` é obrigatório no modelo; sem `detPag`, não sai | Os dois reprovam no XSD |
| `retTransp`, `veicTransp`, `card`, `infIntermed`, `infRespTec` | Saem quando algum campo tem conteúdo | Saem quando o grupo é informado | Os campos obrigatórios estão no modelo; vazio lança erro |
| `obsCont`, `obsFisco` de `infAdic` (`:3991`, `:4016`) | `xTexto` vazio é erro | Grupo omitido | Mesmo `obs()` do item |
| `infRespTec/fone` (`:4177`) | Como informado | Só dígitos | O XSD só aceita dígitos |
| `infRespTec`: `idCSRT`, `hashCSRT` (`:4179-4184`) | Gera com CSRT configurado | Não gera | Mesma pendência do CT-e |
| `gRed` e `gTribCompraGov` com `pRedutor` (`RTC.XmlWriter.pas:535`, `:451`) | Saem zerados se não informados | `ErroDFe` de validação | Zero numa compra governamental é dado errado; erro cedo |
| DANFE da reforma: tipo de regime de apuração (`ACBrNFeDANFeRTC.pas:236`) | Sempre vazio | `emit/tpRegimeIBSCBS` com a descrição | O campo existe no XML desde a NT 2026/005 |
| DANFE da reforma: aviso de rejeição ou cancelamento (`rllXmotivo`) | Por cima do código de barras | No lugar do código de barras | Mesma escolha do retrato padrão |
| DANFE da reforma: opções do `TACBrNFeDANFeRL` | `Usuario`, `Site`, `Email`, `ExibeEAN`, canhoto no rodapé, logo expandido, nome fantasia | Não há | Só `logo`, `cancelada` e `sistema`, como no retrato padrão |
| Autorização: cStat de sucesso (`ACBrNFe.pas:301-308`) | 100, 120 e 150 | 100 e 150 | O plano define assim; 120 não aparece no retorno da NF-e 55 |
| Autorização: `digVal` (`WebServices.pas:1294-1299`) | Lança erro se diferir com `ValidarDigest` | Não compara | Mesma escolha do CT-e: não perder o `nProt` de uma nota autorizada |
| Autorização: `nfeProc` (`Proc.pas:294-301`) | Remonta o XML | Concatena a nota assinada e o `protNFe` como veio | Não reformatar XML assinado |
| Inutilização: `ProcInutNFe` (`WebServices.pas:2829`) | Monta com cStat 102 e 563 | Só com 102 | O 563 é rejeição; o documento final não deve carregar uma faixa não homologada neste pedido |
| Inutilização: CPF (`Inut.pas:143-167`) | Aceita CPF no MT | Só CNPJ | Fora da parte 10 |
| DANFE: aviso de não autorizada (`RLRetrato.pas:901-953`, `:1112`) | Texto vermelho por cima do código de barras | O texto substitui o código de barras | Os dois sobrepostos ficam ilegíveis |
| DANFE: quantidade e valor unitário (`ACBrDFeReport.pas:483-505`) | 2 casas por padrão | De 2 a 4 casas na quantidade e de 2 a 10 no valor unitário | Não esconder casas que o XML tem |
| DANFE: valores da fatura (`RLRetrato.pas:1689-1692`) | Move os títulos e deixa os valores na posição antiga | Valor sob o título | Alinhamento |
| DANFE: volumes além do primeiro (`RLRetrato.pas:1510-1574`) | Empilha rótulos fora do quadro | O quadro cresce 14 px por volume | Não sobrepor a banda seguinte |
| DANFE: quadro de pagamento (`RLRetrato.pas:2471`) | Depende de `ExibeCampoDePagamento` | Sai sempre que há `detPag`, menos quando só há `tPag` 90 | Sem opção de layout |
| DANFE: processo referenciado (`DANFeReport.pas:554-577`) | Só imprime o último `procRef` | Imprime todos | Defeito do laço no ACBr |
| DANFE: documentos referenciados (`DANFEClass.pas:546-628`) | NF-e, CT-e, ECF, NF e NFP | NF-e, CT-e e NF | ECF e produtor rural ficaram fora |
| PDF de evento: descrição do evento (`EventoClass.pas:729`) | Tabela própria (`getDescEvento`) | `detEvento/descEvento` do XML | Mesmo texto nos eventos da NF-e; evita repetir a tabela |
| PDF de evento: fonte (`EventoRLRetrato.pas:428-460`) | Configurável, padrão Times sem negrito nos valores | Times sem negrito, fixo | Mesmo padrão do componente |
| PDF de evento: marca d'água e usuário (`rliMarcaDagua1`, `rllUsuario`) | Opcionais | Não há | Só `logo` e `sistema`, como no DANFE |
| PDF de evento: cabeçalho (`rlbCabecalho`, `btHeader`) | Repete em toda página | Só na 1ª | Só uma correção de mais de ~40 linhas passaria de uma página |
| `imprimir`: sem evento (`RLClass.pas:495-541`) | `ImprimirEVENTOPDF` não imprime nada | Imprime o DANFE | Pedido do usuário |
| DANFE: opções do componente | `ImprimeCodigoEan`, `ImprimeNomeFantasia`, `Usuario`, marca d'água, fonte, casas decimais | Valores padrão, sem opção | Fora do plano |
| `gerarPDFEvento` com `nfe` de outra chave (`ImprimirEVENTO`, `ImprimirEVENTOPDF`) | `ImprimirEVENTO(ANFe)` usa a nota passada sem conferir; o caminho do PDF casa a chave e, sem par, imprime sem a nota | Lança `ErroDFe('validacao')`; `imprimir` segue como o `ImprimirEVENTOPDF` | O PDF misturava dois documentos |

## NF-e emitidas em homologação

Os XML e PDF emitidos ficam em `saida/`, fora do git. Os que não podem ser cancelados estão em `saida/reservadas.txt`.

## Números inutilizados

| Série | Número | Protocolo | Data |
|---|---|---|---|

## Pendências e perguntas em aberto

Lista final em 2026-11-12, com o plano concluído.

- **Sem teste real:** manifestação (I1), distribuição (I2), inutilização (10) e carta de correção (09). Só envio simulado.
- DANFE: faixa de cancelada, retirada/entrega, logo e mais de um volume só passaram pelo teste automático.

- Emitente de testes na NF-e: credenciado (`indCredNFe 1`), com o município do cadastro em `NFE_CMUN`. Os testes reais das partes I1, I2, 09 e 10 devem usar esse município.
- Os XML `NFe-Simples-*` não têm `Signature`. Os 9 sem `-RT` passam no XSD com a `Signature` vazia de `comAssinatura` (confirmado na parte 05).
- CSRT (`idCSRT`/`hashCSRT`) não é gerado na NF-e. Algumas UFs podem exigir.
- **Reforma tributária fora da parte 06:** família monofásica (`gIBSCBSMono`, CST 620), `gCredPresIBSZFM` (CST 810), `gALCZFMCBS` e `tpCredPresIBSZFM`. Os RT do ACBr não ajudam: o CST15 traz o monofásico no layout antigo.
- Nenhum teste do ACBr compara a saída do writer com os XML de referência usados no teste de igualdade.
