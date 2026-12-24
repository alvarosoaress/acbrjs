# Progresso do CT-e modelo 57

Atualize ao fim de cada sessão. O plano está em `planos/cte/00-visao-geral.md`.

## Estado

| # | Parte | Estado | Data |
|---|---|---|---|
| 01 | Separação do CT-e OS | pronta | 2026-12-16 |
| 02 | Base | pronta | 2026-12-16 |
| 03 | Gerador: cabeçalho | pronta | 2026-12-16 |
| 04 | Gerador: carga | pronta | 2026-12-16 |
| 05 | Gerador: modais | pronta | 2026-12-16 |
| 06 | Autorizar | pronta | 2026-12-16 |
| 07 | Contingência | pronta | 2026-12-17 |
| 08 | Eventos de entrega | pronta | 2026-12-17 |
| 09 | Eventos do emitente | pronta (real pendente: multimodal 679 e vinculação 1003) | 2026-12-17 |
| 10 | Eventos do tomador | pronta (crédito presumido: 513 externo, envio simulado) | 2026-12-17 |
| 11 | Simplificado | pronta | 2026-12-17 |
| 12 | Distribuição e cadastro | pronta | 2026-12-17 |
| 13 | DACTE retrato | pronta (PDFs aprovados no olho pelo usuário em 2026-12-17) | 2026-12-17 |
| 14 | DACTE dos modais | pronta (PDFs aprovados no olho pelo usuário em 2026-12-17, com os da 13 regenerados) | 2026-12-17 |
| 15 | DACTE A5 e PDF de evento | pronta (PDFs aprovados no olho pelo usuário em 2026-12-17; A5 mantém 3 registros por página e leva para a página seguinte o que não cabe na 1ª) | 2026-12-17 |
| 16 | Acabamento | pronta (3.0.0 pronta para publicar; espera o `/publicar` do usuário) | 2026-12-17 |

## O que cada parte entregou

### Parte 01: separação do CT-e OS (2026-12-16)

- Família CT-e em `src/cte/`: `tipos.ts` (tipos comuns, movidos de `model.ts` sem mudar campo; `Comp` virou interface própria), `grupos.ts` (`OB`/`V2`/`OB2`/`OB4`, `digitos`, `alfanum`, `doc`, `ie`, `endereco`, `gerarICMS`, `gerarIBSCBS(i, sn, csts)`, `gerarTribSN`, `gerarEmit`, `gerarVPrest`, `gerarAutXML`, `gerarInfRespTec`), `evento.ts` (`gerarEvento`, `enviarEvento`, `lerRetornoEvento`, `RetornoEvento`). `cancelar.ts` ficou com `cancelar`, `gerarEventoCancelamento`, `PedidoCancelamento` e `Cancelamento = RetornoEvento`.
- `status.ts`, `consultar.ts` e `evento.ts` chamam `urlServico('CTe', …)`. `test/cte/servicos.test.ts` prova que as URLs são as mesmas da seção `CTeOS_*` nas 27 UFs, SVRS, SVC-RS e SVC-SP, nos dois ambientes.
- CT-e OS em `src/cte/os/` (`git mv`): `model.ts` (só o OS), `gerar.ts` (usa `../grupos.ts`, `CSTS_GIBSCBS = ['000', '200', '222']`), `autorizar.ts` (continua `'CTeOS'`/`CTeRecepcaoOS`), `avisos.ts`, `xsd.ts`, `dacte.ts`, `dacteLayout.ts`.
- Entradas: `acbrjs/cteos` (`src/cte/os/index.ts`, os mesmos nomes de antes + os tipos de `model.ts` e `tipos.ts`); `acbrjs/cte` só com a família; `acbrjs` só com o comum. `./cteos` no `package.json`.
- Servidor: importa de `cte/os/index.ts`; trava `CTEOS_PRODUCAO`; `/consultar` e `/cancelar` recusam com `ErroDFe('validacao')` a chave de 44 dígitos que não seja de modelo 67. Chave malformada continua com o erro da biblioteca (`Chave inválida`).
- Testes do OS em `test/cteos/` (`gerar`, `assinar`, `autorizar`, `avisos`, `contingencia`, `dacte`, `evento`, `status` real tirado de `soap.test.ts`), com `test/cteos/apoio.ts` e o XML de referência. `test/apoio.ts` ficou com `pfxDeTeste`, `titular`, `reservada`, `validar`.
- Variáveis sem compartilhamento: `CTEOS_*` no OS (`cteReal` sem recuo para `NFE_*`), `NFE_PFX`/`NFE_PFX_SENHA` na NF-e, BP-e sem recuo para `CTE_PFX`. `.env.example`, `README.md`, `CLAUDE.md`, `src/CLAUDE.md`, `test/CLAUDE.md`, `schemas/CLAUDE.md`, skill `/atualizar-acbr` e `CHANGELOG.md` (`## [Não publicado]`, `### Quebras`).
- Contrato do OS ("gera o mesmo XML do ACBr") verde sem mudar teste nem referência.
- Contagem: antes, 272 testes (246 passam, 26 pulados); depois, 276 (250 passam, 26 pulados, 0 falhas). Os 4 novos: `test/cte/servicos.test.ts` (1) e `test/cte/entradas.test.ts` (3). `typecheck` e `build` limpos; `dist/cte/os/index.js` e `.d.ts` existem.
- Decisão: `Compl` ficou em `src/cte/os/model.ts` (o do 57 tem `fluxo`, `Entrega`, `origCalc`…); só `ObsCampo` subiu para `tipos.ts`. O `00` lista `Compl` entre os comuns; a parte 03 decide se o do 57 estende o do OS.

### Parte 02: base do modelo 57 (2026-12-16)

- XSD copiados sem alteração para `schemas/cte/` da revisão 49825 do ACBr: `cte`, `procCTe`, `retCTe` e os 6 modais (`cteModalRodoviario`, `Aereo`, `Aquaviario`, `Ferroviario`, `Dutoviario`, `cteMultiModal`), todos 4.00. `schemas/CLAUDE.md` atualizado.
- 20 XML de referência do ACBr copiados sem alteração para `test/cte/` (completo, complementar, 7 de ICMS, 5 de documentos, 6 de modal).
- `src/cte/model.ts` (tipos do 57) e `src/cte/modelModais.ts` (os 6 modais, reexportados por `model.ts`); `acbrjs/cte` exporta os tipos (`export type *`).
- `test/cte/apoio.ts`: `ref`, `REF`, `comAssinatura`, `referencia`, `validar`. Recorte de `REF`: o XML completo sem a declaração `<?xml?>`, sem `<infCTeSupl>…</infCTeSupl>` e sem `<Signature…</Signature>` (feito em memória; o arquivo não é editado).
- `test/cte/base.test.ts`: 3 testes (XSD do XML completo, modais, chave de `referencia()`). Aéreo do ACBr dá 1 erro, `nOCA` "01".

### Parte 03: gerador do cabeçalho (2026-12-16)

- `src/cte/cabecalho.ts`: `gerarCabecalho` e as funções da parte (`gerarIde`, `gerarIdeReforma`, `gerarToma`, `gerarEnderecoPais`, `gerarCompl`, `gerarFluxo`, `gerarEmitCTe`, `gerarParticipante`, `gerarICMSCTe`, `gerarICMSUFFim`, `gerarImp`, `gerarPgtoVinc`, `gerarInfCteComp`) e `XNOME_HOMOLOGACAO`. `src/cte/gerar.ts`: `gerarCTe`; só o complementar (`tpCTe` 1) gera; 0 e 3 lançam "infCTeNorm entra na parte 04".
- `test/cte/gerarCabecalho.test.ts`: 16 testes (cabeçalho igual ao ACBr, 7 `imp`, complementar igual e no XSD, toma3/toma4, estrangeiro, homologação, zero, IBS/CBS, ICMSUFFim, contingência, compl, emit, indGlobalizado).
- Contagem: antes 279 (253 passam, 26 pulados); depois 295 (269 passam, 26 pulados, 0 falhas). `typecheck` limpo.

### Parte 04: gerador da carga (2026-12-16)

- `src/cte/carga.ts`: `gerarInfCTeNorm`, `gerarInfCarga`, `gerarInfDoc`, `gerarInfUnidCarga`, `gerarInfUnidTransp`, `gerarDocAnt`, `gerarVeicNovos`, `gerarCobr`, `gerarInfCteSub`. `src/cte/modais.ts`: `gerarRodo`, `gerarInfModal` (os outros 5 modais lançam "entra na parte 05"). `src/cte/xsd.ts`: `validarCTe`, `validarInfModal`. `gerarCTe` chama `gerarInfCTeNorm` nos `tpCTe` 0 e 3. Removido o import sem uso de `gerarAutXML` em `cabecalho.ts`.
- `gerarCTe(referencia())` é igual, por string, a `REF`; passa no `validarCTe`. `test/cte/apoio.ts` ganhou `infModalDe`.
- `test/cte/gerarCarga.test.ts`: 13 testes (contrato, XSD, XMLGrupo*, choice, 70 infNFe, docAnt, tpServ 3/4, infCarga, tpCTe 3, sem infCTeNorm, modal, rodo, rodo à parte).
- Contagem: antes 295 (269 passam, 26 pulados); depois 308 (282 passam, 26 pulados, 0 falhas). `typecheck` limpo.

### Parte 05: gerador dos outros modais (2026-12-16)

- `src/cte/modais.ts`: `gerarAereo`, `gerarAquav`, `gerarFerrov`, `gerarDuto`, `gerarMultimodal`; `gerarInfModal` atende os 6 e recusa objeto com mais de uma chave de modal. `validarInfModal` passou a casar quebras de linha (`[\s\S]`).
- `test/cte/gerarModais.test.ts`: 8 testes (5 `infModal` iguais aos `XMLModal*` do ACBr, XSD de cada modal, natCarga/dPrevAereo, infDoc do aquav, trafMut, vTar, seg sem CNPJ, modal x `ide.modal`). O modelo da 02 manda: `balsa` é `{ xBalsa }[]`, `qTotProd` é `number` e `infDoc` do aquav é união (`infNF` ou `infNFe`).
- Contagem: antes 308 (282 passam, 26 pulados); depois 316 (290 passam, 26 pulados, 0 falhas). `typecheck` limpo.

### Parte 06: autorizar (2026-12-16)

- `src/cte/autorizar.ts` (`autorizar`, `gerarAssinado`, `lerRetorno`, `ConfigEnvio`, `Autorizacao`, declarados de novo: `src/cte/` não importa do OS) e `src/cte/avisos.ts` (`verificar`). Seção `CTe_*`, `CTeRecepcaoSinc`, `CTeRecepcaoSincV4`/`cteRecepcao`; `tpEmis` 7/8 vai ao SVC. `autorizar(string)` recusa, antes de enviar, o que não começa por `<CTe ` ou cuja chave não é de modelo 57; o texto vai como veio. `acbrjs/cte` exporta os cinco nomes e os dois tipos.
- `src/servidor.ts`: `/cte/status`, `/cte/autorizar`, `/cte/consultar`, `/cte/cancelar` num mapa à parte, com `CTE_PRODUCAO`; consulta e cancelamento recusam chave de modelo ≠ 57. Com `cte` em string, a trava usa só o `tpAmb` do XML (vale também para o OS; o `tpAmb` do corpo é ignorado). `acbrjs/cte` exporta também `gerarCTe` e `validarCTe`.
- `test/cte/apoio.ts`: `cteReal`. `test/cte/autorizar.test.ts` (9 offline + 2 reais) e `test/cte/servidor.test.ts` (4).
- Contagem: antes 316 (290 passam, 26 pulados); depois 333 (305 passam, 28 pulados, 0 falhas). `typecheck` limpo.
- **Testes reais (2026-12-17, MG homologação, série 888):** status 107; emissão autorizada (cStat 100, "Autorizado o uso do CT-e"), uma execução. O CNPJ do certificado de testes está credenciado no modelo 57. O `procCTe` ficou em `saida/`.

### Parte 07: contingência (2026-12-17)

- `schemas/cte/evEPECCTe_v4.00.xsd` (cópia do ACBr). `src/cte/qrcode.ts`: `sign` com `tpEmis` 2 e 4. `src/cte/evento.ts`: `enviarEvento` ganhou o 7º parâmetro `servico` (`RecepcaoEvento` ou `RecepcaoEventoAN`). `src/cte/epec.ts`: `gerarEPEC`, `enviarEPEC`, `OpcoesEPEC`. `src/cte/contingencia.ts`: `chaveContingenciaCTe` (e `tomadorDoXML`, `grupoDe`, de uso interno). `dhCont`/`xJust` só no `tpEmis` 2 já vinha da parte 03. Exportados em `acbrjs/cte`. O DACTE do 57 ainda não existe: a parte 13 usa `chaveContingenciaCTe`.
- `test/cte/contingencia.test.ts`: 7 offline e 3 reais (`CTE_CONTINGENCIA=1`).
- **Testes reais (2026-12-17, MG homologação, série 888, uma execução):** offline transmitido depois à UF: 100 (o OS em MG nunca foi autorizado offline; o 57 foi). SVC-SP: status 114 (desabilitado), mas a autorização voltou 100. EPEC: evento 135 e o CT-e transmitido depois, 100.

### Parte 08: eventos de entrega (2026-12-17)

- `schemas/cte/evCECTe`, `evCancCECTe`, `evIECTe` e `evCancIECTe` (_v4.00.xsd, cópia do ACBr). `src/cte/evento.ts`: `PedidoEvento`, `textoEvento`, `protocolo`. `src/cte/entrega.ts`: `comprovanteEntrega`, `cancelarComprovanteEntrega`, `insucessoEntrega`, `cancelarInsucessoEntrega` (cada uma com `gerarEvento…`), `hashEntrega` e os quatro tipos de pedido. Exportados em `acbrjs/cte`; nada em `acbrjs/cteos`.
- `test/cte/entrega.test.ts`: 6 offline e 1 real (`CTE_EVENTOS_ENTREGA=1`).
- **Teste real pendente:** espera aprovação do usuário (uma execução, homologação, série 888; `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_CHAVE`, `CTE_NPROT`). Fechada com envio simulado.
- **Teste real (2026-12-17, MG homologação, série 888):** comprovante, cancelamento do comprovante, insucesso e cancelamento do insucesso: todos 135.

### Parte 09: eventos do emitente (2026-12-17)

- `schemas/cte/evRegMultimodal`, `evGTV`, `evVincPgto` e `evCancVincPgto` (_v4.00.xsd, cópia do ACBr). `src/cte/eventosEmitente.ts`: `registroMultimodal` (110160), `informacoesGTV` (110170), `vincularPagamento` (110300), `cancelarVinculacaoPagamento` (110301), cada uma com `gerarEvento…`, e os tipos `PedidoRegistroMultimodal`, `InfGTV`, `ParteGTV`, `PedidoGTV`, `PedidoVinculacaoPagamento`, `PedidoCancelamentoVinculacao`. Exportados em `acbrjs/cte`; nada em `acbrjs/cteos`.
- `test/cte/eventosEmitente.test.ts`: 5 offline e 1 real (`CTE_EVENTOS_EMITENTE=1`).
- **Teste real pendente:** espera aprovação do usuário (uma execução, homologação, série 888; `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_CHAVE`, `CTE_NPROT`). Esperado: multimodal (CT-e que não é modal 06) e GTV recusados, o que vira pendência, não falha. Fechada com envio simulado.
- **Teste real (2026-12-17):** GTV 135. Multimodal 679 "O modal do CT-e deve ser Multimodal" (esperado: o CT-e de teste é rodoviário). Vinculação de pagamento 1003 "Meio de pagamento invalido [nPag: 1]" (o CT-e de teste não tem grupo de pagamento correspondente). Pendências.

### Parte 10: eventos do tomador (2026-12-17)

- Quatro XSD em `schemas/cte` (eventos do tomador, cópia do ACBr). `src/cte/evento.ts` ganhou o autor do evento (CNPJ ou CPF do tomador no lugar do emitente) e o destino. `src/cte/eventosTomador.ts`: `prestacaoEmDesacordo` (610110), `cancelarPrestacaoEmDesacordo`, `apropriarCreditoPresumido` e `estornarApropriacaoCreditoPresumido`, cada uma com `gerarEvento…`, e os tipos de pedido. Exportados em `acbrjs/cte`; nada em `acbrjs/cteos`.
- `test/cte/eventosTomador.test.ts`: 6 offline e 1 real (`CTE_EVENTOS_TOMADOR=1`). Contagem: antes 356, depois 363.
- **Teste real pendente:** emite um CT-e (série 888, homologação) e espera a aprovação do usuário. Fechada com envio simulado.
- **Teste real (2026-12-17):** CT-e com o titular como tomador autorizado (100). Desacordo 637 (dhEvento antes do dhRecbto): era dado de teste, corrigido (o teste espera 2 s depois do protocolo); novo teste real pendente. Crédito presumido 513 "UF nao atendida pela SVC-RS": no `.ini`, as URLs de evento do SVRS e do SVC-RS são o mesmo host, que trata a chave de MG como SVC; o roteamento segue o ACBr (`CTe_SVRS`). Pendência externa, fechada com envio simulado. Repetido em 2026-12-17: desacordo e cancelamento 135; crédito presumido de novo 513.

### Parte 11: CT-e Simplificado (2026-12-17)

- `schemas/cte/cteSimp_v4.00.xsd`, `procCTeSimp_v4.00.xsd` e `retCTeSimp_v4.00.xsd` (cópia do ACBr sem alteração). `src/cte/simp/model.ts` (`CTeSimp`, `IdeSimp`, `ComplSimp`, `EmitSimp`, `TomaSimp`, `DetSimp`, `InfNFeSimp`, `InfDocAntSimp`, `ImpSimp`, `TotalSimp`, `IBSCBSTot`), `gerar.ts` (`gerarCTeSimp`), `xsd.ts` (`validarCTeSimp`: `cteSimp_v4.00.xsd` + XSD do modal) e `autorizar.ts` (`autorizarSimp`, `gerarAssinadoSimp`, `lerRetornoSimp`, `verificarSimp`). Reaproveita os geradores do 57 (`gerarCompl`, `gerarEmitCTe`, `gerarIdeReforma`, `gerarICMSCTe`, `gerarICMSUFFim`, `gerarPgtoVinc`, `gerarInfCarga`, `gerarCobr`, `gerarInfCteSub`, `gerarInfModal`); `docParticipante` de `cabecalho.ts` passou a ser exportado. Exportados em `acbrjs/cte`; nada em `acbrjs/cteos`.
- **`test/cte/CTeSimp-referencia.xml` não é saída do ACBr**: o ACBr não tem XML do Simplificado. Foi escrito à mão, tag a tag pelo `ACBrCTe.XmlWriter.pas` (ramo `moCTeSimp`) e pelo XSD (`TCTeSimp`), a partir do demo `AlimentarCTeSimp`, com dados fictícios (emitente 11222333000181, tomador 11444777000161, chaves fictícias com DV válido). Trocas no demo: IBS/CBS levado de `imp` para o `det` 1 (CST 000) com `total/IBSCBSTot`; sem `gCompraGov`; segundo `det` com `infDocAnt` e `infNFeTranspParcial`; `autXML` (CPF) e `infRespTec` preenchidos. O objeto é `referenciaSimp()` em `test/cte/apoio.ts` (que ganhou também `cteSimpReal` e `comAssinatura` para `</CTeSimp>`).
- `test/cte/simp.test.ts` (13) e `test/cte/simpAutorizar.test.ts` (7 offline + 1 real, `CTE_SIMP_EMITIR=1`).
- Contagem: antes 363 (329 passam, 34 pulados); depois 384 (349 passam, 35 pulados, 0 falhas). `typecheck` limpo.
- **Teste real pendente:** espera a aprovação do usuário (uma execução, homologação, série 888): `CTE_SIMP_EMITIR=1 node --env-file=.env --test --test-name-pattern=real test/cte/simpAutorizar.test.ts`, com `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_UF`, `CTE_IE`, `CTE_CMUN`, `CTE_XMUN` e, opcional, `CTE_SIMP_NFE` (sem ela, a NF-e do `det` é fictícia e a SEFAZ pode rejeitar). Fechada com envio simulado.
- **Teste real (2026-12-17):** 867 "Obrigatoria as informacoes do responsavel tecnico": `cteSimpReal` não tinha `infRespTec`; corrigido (dado fictício, igual ao de `referenciaSimp`). Novo teste real pendente. Repetido em 2026-12-17: autorizado (100).

### Parte 12: distribuição DF-e e consulta de cadastro (2026-12-17)

- `src/comum/distribuicao.ts` (`PedidoDistDFeInt`, `gerarDistDFeInt`, `DocZip`, `CabecalhoDist`, `lerRetDistDFeInt`), sem nome de documento. `src/nfe/distribuicao.ts` passou a usá-lo, com a mesma API e o mesmo XML (`test/nfe/distribuicao.test.ts` verde sem edição).
- `src/cte/distribuicao.ts` (`distribuicaoDFe`, `gerarDistribuicaoCTe`, `lerDistribuicaoCTe`, tipos `PedidoDistribuicaoCTe`, `DistribuicaoCTe`, `DocumentoCTe`, `ResumoCTe`) e `src/cte/cadastro.ts` (`consultarCadastro`, `gerarConsCad`, `lerCadastro`, `PedidoCadastro`, `Cadastro`, `InfCad`). Exportados em `acbrjs/cte` e em `acbrjs/cteos`.
- `test/cte/distribuicao.test.ts` (3 offline e 1 real, `CTE_DISTRIBUICAO=1`) e `test/cte/cadastro.test.ts` (4 offline e 1 real, `CTE_CADASTRO=1`). Contagem: antes 384 (349 passam, 35 pulados); depois 394 (357 passam, 37 pulados, 0 falhas). `typecheck` limpo.
- **Testes reais (2026-12-17):** distribuição 137 (nenhum documento); cadastro 111. Ambos OK.
- **Testes reais pendentes** (homologação, uma execução cada; a distribuição repetida em menos de 1 h dá 656): `CTE_DISTRIBUICAO=1 node --env-file=.env --test --test-name-pattern=real test/cte/distribuicao.test.ts` e `CTE_CADASTRO=1 node --env-file=.env --test --test-name-pattern=real test/cte/cadastro.test.ts`, com `CTE_PFX`, `CTE_PFX_SENHA` e `CTE_UF`. Fechadas com envio simulado. Na homologação, a rejeição de `versao` do cadastro é a que importa registrar.

### Parte 13: DACTE retrato A4 do 57 (2026-12-17)

- `src/cte/dacteBase.ts`: o que o OS e o 57 repartem. Dados: `DadosRecibo`, `DadosCabecalho`, `DadosProtocolo`, `DadosValores` (tributos federais opcionais), `DadosObservacao`, `DadosUsoExclusivo`, `DadosComplemento`, `TituloDACTE`, as tabelas `MODAIS`, `TIPOS_CTE`, `AUTORIZADO`, `DECLARACAO_RECIBO` e as leituras `icms`, `linhasEmitente`, `protocolo(prot, chaveContingencia)`, `observacao(xObs, avisos, tpAmb, prot, cancelado)`, `usoExclusivo`. Bandas: `bandaRecibo`, `bandaCabecalho(dados, titulo, inferior)`, `bandaComplemento`, `bandaValores` (144 px com tributos federais, 117 sem), `bandaObservacoes`, `bandaUsoExclusivo`, `bandaSistema`, `rodapeFolha(topo, topoDemais?)` e `documentoBase`. Ficaram no OS: tomador, prestação do serviço (`tpServ`), substituição, seguro e o modal `TAF`.
- Contrato do OS: `test/cteos/dacte.snapshot.json` (o `documentoDACTE` do `REF` do OS, sem o `footer`, gravado antes da extração); o teste compara o `JSON.stringify`. Igual depois da extração.
- `src/cte/dacte.ts`: `OpcoesDACTE` (`logo`, `cancelado`, `sistema`, `leiaute`, `epecEnviado`), `montarDados` (`DadosDACTE57`), `gerarDACTE` (worker thread), `desenharDACTE`; `REGISTROS_PRIMEIRA` (10) e `REGISTROS_CONTINUACAO` (58). `src/cte/dacteLayout.ts`: `documentoDACTE`. `acbrjs/cte` exporta `gerarDACTE`, `desenharDACTE` e `OpcoesDACTE`. Rota `POST /cte/dacte` (XML puro ou JSON, sem certificado; XML que não é 57 volta 422).
- Bandas na ordem do `Top` do `.dfm`: recibo, cabeçalho (indicador e informações do CT-e globalizado no canto de baixo), `rlb_03` (CFOP, origem, destino, os quatro participantes, tomador), `rlb_04` (produto predominante, outras características, valor da carga, as 5 colunas de quantidade do 3.00+), valores (117 px), documentos originários, observações, modal rodoviário (44 px), `rlb_16`, sistema.
- Quebra de página calculada à mão, não pelo `pdfmake`: os registros de dois documentos vão em fatias de 10 (1ª página) e 58 (continuações), cada continuação com `pageBreak: 'before'`. Cada linha dos memos é um elemento à parte, a 12 px (a altura de linha do `pdfmake` depende da fonte e não fechava os 58 registros numa página).
- `test/cte/dacte.test.ts` (10), contrato do OS em `test/cteos/dacte.test.ts` (1) e `/cte/dacte` em `test/cte/servidor.test.ts` (1). Contagem: antes 394 (357 passam, 37 pulados); depois 406 (369 passam, 37 pulados, 0 falhas). `typecheck` e `build` limpos.
- PDFs para aprovação em `saida/`: `dacte57-normal.pdf`, `dacte57-comp.pdf`, `dacte57-docs-2paginas.pdf` (30 registros), `dacte57-docs-4paginas.pdf` (200 registros: a 1ª e 4 continuações, 5 folhas), `dacte57-contingencia.pdf`, `dacte57-epec.pdf` e `dacte57-homologacao.pdf` (um `cteProc` autorizado em homologação).

### Parte 14: DACTE dos modais, complementar, substituto e Simplificado (2026-12-17)

- `src/cte/dacte.ts`: `montarDados` aceita `tpCTe` 0, 1, 3, 5 e 6 e as raízes `CTeSimp`/`cteSimpProc`. `DadosDACTE57` ganhou `reciboAereo`, `modalAereo`, `modalAquaviario`, `fluxo`, `perigosos`, `veiculosNovos`, `complementados`, `substituido` e `simplificado` (`null` ou lista vazia quando não se aplicam). `TIPOS_CTE` (`dacteBase.ts`) ganhou o 5 e o 6 com o texto do ACBr (`CTe Simplificado`, `CTe Simplificado Substituto`); o OS não usa esses códigos.
- `src/cte/dacteLayout.ts`: `rlb_01_Recibo_Aereo` (116 px, com a divisão tracejada embaixo), `rlb_03_DadosDACTe_OS` no Simplificado (UF de início e fim, percurso, tomador do `toma`), `rlb_05_Complemento` (`bandaComplemento` da base), perigosos, `rlb_Cte_Anulado_Substituido` (81 px), `rlb_Fluxo_Carga`, veículos novos, `rlb_12_ModAereo` (97 px) e `rlb_13_ModAquaviario` (92 px), na ordem do `Top` do `.dfm`. Ferroviário, dutoviário e multimodal: nenhuma banda de modal, como o ACBr.
- FOLHA n/total: só na 1ª página e nas continuações; cada continuação é uma página (`pageBreak: 'before'`, 58 registros), então são as últimas `continuacoes.length` páginas. As páginas do transbordo da 1ª ficam sem folha. Antes, se a 1ª página transbordasse, a folha da página do transbordo saía por cima do conteúdo (pendência da revisão da parte 13). A 1ª página transborda com o aéreo completo (recibo aéreo, perigosos, fluxo e banda do modal) e com o `REF` (6 linhas de volumes, veículos novos) mais 10 registros de documentos: o ACBr tem as mesmas alturas de banda.
- `src/cte/contingencia.ts`: `tomadorDoXML` lê o `toma` do Simplificado e `chaveContingenciaCTe` usa o `total/vTPrest` dele; antes, o DACTE do Simplificado offline lançava "Tomador não encontrado".
- `src/servidor.ts`: só a mensagem de `/cte/dacte` (`cteProc ou cteSimpProc`); a rota já servia.
- `test/cte/dacteApoio.ts` (`comModal`, `comTipo`, `comFluxo`, `CHAVE_SUBSTITUIDA`) e 13 testes novos (o da FOLHA grava o que o rodapé devolve durante o layout do pdfmake: o `footer` roda antes do `pageBreakBefore`, que por isso não serve para marcar as páginas com cabeçalho) em `test/cte/dacte.test.ts`. Do teste da parte 13: o Simplificado saiu da lista de recusas; `comNFe` tira os `veicNovos` do `REF`, senão a nova banda faz a 1ª página transbordar e a contagem de páginas muda.
- Contagem: antes 406 (369 passam, 37 pulados); depois 419 (382 passam, 37 pulados, 0 falhas). `typecheck` e `build` limpos.
- PDFs em `saida/`: `dacte57-aereo.pdf` (com fluxo e perigosos; 2 folhas, a 2ª é transbordo sem cabeçalho), `dacte57-aquaviario.pdf`, `dacte57-ferroviario.pdf`, `dacte57-dutoviario.pdf`, `dacte57-multimodal.pdf`, `dacte57-veiculos.pdf`, `dacte57-complementar.pdf`, `dacte57-substituto.pdf`, `dacte-simplificado.pdf` (o `cteSimpProc` autorizado em homologação) e `dacte-simplificado-substituto.pdf`. Aprovados no olho pelo usuário em 2026-12-17, com ferroviário, dutoviário e multimodal sem banda de modal, como o ACBr.

### Parte 15: DACTE A5 e PDF de evento do CT-e (2026-12-17)

- `src/cte/dacteA5.ts`: `documentoDACTEA5(dados)`, bandas do `TfrmDACTeRLRetratoA5` (Fortes) em página de 210 x 148 mm paisagem. Recibo (56 px) ou recibo aéreo (146 px), cabeçalho (148 px, em toda página), dados (81), redespacho (65, só com expedidor ou recebedor), nota fiscal e ICMS (65, só no normal), valores (47), observações com a tarja (56), documentos (11 + 16 por registro de dois documentos), modal aéreo (97, `bandaModalAereo` do A4) e sistema. Paginação calculada no próprio arquivo (as bandas têm altura fixa): a banda que não cabe vai para a página seguinte com o cabeçalho; 3 registros por página; a FOLHA sai no cabeçalho, sem `footer`.
- `src/cte/dacte.ts`: `leiaute: 'a5'` liberado; outro valor lança `ErroDFe('validacao')`; A5 com modelo ≠ 57 ou Simplificado lança `A5 só existe para o CT-e 57`. `montarDados` igual nos dois leiautes, com o grupo `a5` (série com 3 dígitos, tomador do cabeçalho, registros de documentos, observações, fisco, tarja, volume). `desenharDACTE` escolhe o leiaute.
- `src/cte/dacteLayout.ts`: exporta `bandaModalAereo` e `TEXTO_RECIBO_AEREO` para o A5.
- `src/cte/pdfEvento.ts`: `gerarPDFEvento(xmlEvento, { sistema?, cte? })` (worker thread; `desenharPDFEvento` na atual) e `montarDadosEvento`, porte do `TfrmCTeDAEventoRLRetrato`. Os 11 eventos com leiaute no ACBr (CC-e, cancelamento, EPEC, multimodal, desacordo e o cancelamento dele, GTV, comprovante e insucesso de entrega e os cancelamentos deles). Com `cte`, os quadros do documento, do emitente e do tomador (57: `toma4` ou o `toma3`; 67: `toma`). Exportado por `acbrjs/cte` e `acbrjs/cteos`.
- `src/servidor.ts`: `/cte/dacte` aceita `leiaute` no JSON ou na query; leiaute desconhecido volta 422.
- Testes: `test/cte/dacteA5.test.ts` (6), `test/cte/pdfEvento.test.ts` (7) e 1 em `test/cte/servidor.test.ts`; o teste de recusa de `dacte.test.ts` trocou o A5 (agora aceito) por leiaute desconhecido e A5 do modelo 67.
- Contagem: antes 419 (382 passam, 37 pulados); depois 433 (396 passam, 37 pulados, 0 falhas). `typecheck` e `build` limpos.
- PDFs para aprovação em `saida/`: `dacte57-a5.pdf` (2 folhas), `dacte57-a5-aereo.pdf` (2), `dacte57-a5-docs.pdf` (7 NF-e, 3 folhas), `evento-cte-cce.pdf`, `evento-cte-cancelamento.pdf`, `evento-cte-epec.pdf`, `evento-cte-comprovante.pdf`, `evento-cteos-cancelamento.pdf` (1 folha cada). Aprovados no olho pelo usuário em 2026-12-17. O A5 mantém 3 registros de documentos por página e leva para a página seguinte o que não cabe na 1ª (decisões do usuário; ver §Desvios).

### Parte 16: acabamento e 3.0.0 (2026-12-17)

- `test/cte/entradas.test.ts`: cada entrada confere a lista exata dos nomes de valor (`Object.keys` ordenado). `acbrjs/cteos`: os 13 da parte 01, a distribuição e o cadastro (parte 12) e `gerarPDFEvento` (15), 20 nomes. `acbrjs/cte`: os 56 das partes 01 a 15. Nenhum nome faltou exportar; nenhum código mudou.
- Documentação: `CLAUDE.md` (o que é, estado, estrutura, fluxo do 57 e do Simplificado, regra 16 de import entre `src/cte/` e `src/cte/os/`, diagnóstico, "nunca", glossário, perguntas em aberto), `src/CLAUDE.md` (todos os módulos de `src/cte/`, `src/cte/simp/` e `src/comum/distribuicao.ts`, tabela de serviços do 57, servidor), `test/CLAUDE.md` (`test/cte/` e os testes reais `CTE_*`), `schemas/CLAUDE.md` (45 XSD em `schemas/cte/`, `evEPECCTe`), `data/CLAUDE.md` (chaves do `.ini` do 57), `README.md` (CT-e 57 de ponta a ponta, eventos e distribuição, `/cte/*`, contingência, resultados) e a skill `/atualizar-acbr` (escopo do 57).
- Os exemplos do CT-e no `README.md` (OS, 57, eventos e distribuição, contingência do OS) passaram no `tsc` com os imports apontados para `src/` (fora do repositório); não foram enviados à SEFAZ.
- `CHANGELOG.md`: `## [Não publicado]` virou `## [3.0.0] - 2026-12-17`, com `### Quebras` (passo a passo da migração do OS e das variáveis), `### Novidades` e `### Correções`. `package.json`: a descrição cita o CT-e.
- Contagem: 433 testes (396 passam, 37 pulados, 0 falhas), igual à parte 15 (o `entradas.test.ts` continua com 3 testes). `typecheck` e `build` limpos; `dist/cte/index.js`, `dist/cte/os/index.js` e os `.d.ts` existem (56 e 20 nomes). `npm pack --dry-run`: 356 arquivos, os 45 XSD de `schemas/cte/`, nada de `test/` nem de `saida/`.
- A publicação (`npm version major`, `npm publish`, `git push --follow-tags`, release) fica com o usuário (`/publicar`).

## CT-e emitidos em homologação

MG, série 888, titular do certificado de testes como emitente. Chave e protocolo de cada um ficam em `saida/` (ignorada pelo git), não aqui.

| Data | O quê | Resultado |
|---|---|---|
| 2026-12-17 | CT-e normal rodoviário (parte 06) | 100 |
| 2026-12-17 | Offline transmitido depois, SVC-SP, EPEC + CT-e (parte 07) | 100, 100 (status do SVC-SP: 114), evento 135 e 100 |
| 2026-12-17 | Eventos de entrega: comprovante, insucesso e cancelamentos (parte 08) | 135 nos quatro |
| 2026-12-17 | GTV, multimodal, vinculação de pagamento (parte 09) | 135, 679, 1003 |
| 2026-12-17 | CT-e com o titular como tomador; desacordo e cancelamento; crédito presumido (parte 10) | 100; 135 e 135; 513 |
| 2026-12-17 | CT-e Simplificado (parte 11) | 100 |
| 2026-12-17 | Distribuição (`ultNSU` 0) e cadastro (parte 12) | 137, 111 |

## Desvios

| Ponto | Desvio | Parte |
|---|---|---|
| `Compl` do 57 | O 00 lista `Compl` entre os tipos comuns de `tipos.ts`. Na parte 01 ele ficou em `src/cte/os/model.ts` (só `ObsCampo` subiu). Na 02, `ComplCTe` é um tipo próprio em `src/cte/model.ts` (com `fluxo`, `Entrega`, `origCalc`, `destCalc`), sem estender o do OS, porque `src/cte/` não importa de `src/cte/os/` | 01 e 02 |
| `RetornoEvento` em `acbrjs/cte` | O 00 não prevê exportar esse tipo na entrada; a parte 01 o exporta (`export type { RetornoEvento }`), por ser o retorno de `cancelar`/`cartaCorrecao` | 01 |
| `Ide.procEmi` | O XSD do 57 aceita `0`, `3` e `4` (o do OS só `0` e `3`); o modelo segue o XSD | 02 |
| `emit` do 57 | O ACBr só gera CNPJ e exige IE; fazemos CNPJ ou CPF e IE opcional (XSD). `gerarEmitCTe` é própria; o `gerarEmit` da família é do OS | 03 |
| `CEP` do endereço | Opcional (XSD); o ACBr o exige | 03 |
| `dhCont`/`xJust` | Só com `tpEmis` 2 (`contingencia()`); com outro, `ErroDFe`. O ACBr não confere | 03 |
| `indGlobalizado` | Sai só com `'1'`; o alerta da NT 2026.004 fica no `verificar` (parte 06), não no gerador | 03 |
| `ICMSUFFim` informado e zerado | Sai (como o OS); o ACBr o omite | 03 |
| Tomador | O gerador escolhe `toma3`/`toma4` pelo `toma` (0 a 3 ou 4); o ACBr, por `Toma4.xNome` vazio | 03 |
| Exterior | `cPais` ≠ 1058: `cMun` 9999999, `xMun` EXTERIOR, `UF` EX e CNPJ de 14 zeros, mesmo com CPF; sem CNPJ nem CPF também leva 14 zeros (como o ACBr) | 03 |
| `infDoc` | O ACBr gera as listas `infNF`, `infNFe`, `infOutros` e `infDCe` em sequência; o XSD é *choice*. Mais de uma lista lança `ErroDFe` | 04 |
| `infUnidCarga`/`infUnidTransp` | O ACBr gera os dois no mesmo documento; o XSD é *choice*. Os dois juntos lançam `ErroDFe` | 04 |
| `docAnt/emiDocAnt` `IE`+`UF` | O ACBr sempre gera `UF` e omite a `IE` vazia; o XSD pede os dois ou nenhum. Um sem o outro lança `ErroDFe` | 04 |
| `idDocAnt` | O ACBr gera `idDocAntPap` e `idDocAntEle` juntos; o XSD aceita um dos dois. Os dois juntos lançam `ErroDFe`; mais de 2 `idDocAnt` também | 04 |
| `infCarga/vCarga` | O ACBr o exige; o XSD o aceita ausente. Informado, sai mesmo com 0 (`0.00`) | 04 |
| `infGlobalizado` | Sai se `xObs` informado (o XSD ainda aceita, mesmo com a NT 2026.004) | 04 |
| `infModal` × `ide.modal` | A chave do objeto (`rodo`…) tem de bater com `ide.modal`, senão `ErroDFe`; o ACBr não confere | 04 |
| `aereo` | `dPrevAereo` e `natCarga` são obrigatórios no XSD (o ACBr os trata como opcionais); `natCarga` sem `xDime` e sem `cInfManu` lança `ErroDFe` | 05 |
| `aereo/natCarga/cInfManu` | O ACBr usa `TpInfManuToStrV2` (`1`..`9`); o XSD só aceita `01`..`15` e `99`. Saem como o chamador informa | 05 |
| `aereo/nOCA` | O XML do ACBr tem `01`, que o XSD recusa (11 dígitos). O gerador iguala o ACBr; o teste de XSD usa 11 dígitos | 05 |
| `aquav/detCont/infDoc` | O ACBr gera `infNF` e `infNFe` juntos; o XSD é *choice*. Os dois juntos lançam `ErroDFe` (um `detCont` por lista) | 05 |
| `ferrov/trafMut` | `vFrete` é obrigatório no XSD. O ACBr ignora `trafMut` com `tpTraf` ≠ 1; aqui lança `ErroDFe` (e `tpTraf` 1 sem `trafMut` também) | 05 |
| `multimodal/seg` | `nApol` e `nAver` são obrigatórios no XSD; sem `CNPJ` de `infSeg` sai `<CNPJ/>` (o XSD o exige, `TCnpjOpc` aceita vazio) | 05 |
| `verificar` do 57 | Confere CNPJ/CPF de emit, toma4, rem, exped, receb, dest, `autXML`, `infRespTec`; `cMun` (pula `UF: 'EX'`); chaves de `infNFe`, `infDCe`, `docAnt/idDocAntEle`, `infCteSub`, `infCteComp`, `gPagAntecipado`. `indGlobalizado` `1` avisa a NT 2026.004. Não confere IE | 06 |
| Servidor, `tpAmb` de `cte` em string | Vale só o `tpAmb` do XML (`lerTag`), nas rotas do 57 e do OS, ignorando o do corpo; antes, string virava produção bloqueada | 06 |
| EPEC (110113) | Os campos saem do XML do CT-e (como o EPEC da NF-e), não de parâmetros à parte como no ACBr; `xJust` vem de `opcoes`. `tpCTe` ≠ 0 lança `ErroDFe` (o XSD só aceita 0; o ACBr escreve 0 sem olhar). `vICMSST` sai sempre | 07 |
| Chave de contingência do 57 | `tpEmis` fora de 2 e 4 lança `ErroDFe` (o ACBr põe `0`, que ele mesmo chama de erro); o ACBr também aceita 5 (FS-DA, fora do escopo) | 07 |
| `dhCont`/`xJust` no 57 | Só com `tpEmis` 2 (o ACBr também gera com 5; no SVC a SEFAZ rejeita com 586) | 07 |
| `infModal` | Mais de uma chave de modal no objeto lança `ErroDFe` (corrige o `Object.keys(m)[0]` da parte 04) | 05 |
| Entrega: fuso das datas | `ufEntrega` (padrão: UF da chave) escolhe o fuso de `dhEntrega`, `dhHashEntrega` etc.; o ACBr usa a UF do `detEvento`, que a demo não preenche | 08 |
| `xJustMotivo` do insucesso | Limite do XSD (15 a 256), não o 25 a 250 do ACBr; só sai com `tpMotivo` 4 | 08 |
| `hashTentativaEntrega`/`dhHashTentativaEntrega` | Saem em par; um sem o outro lança `ErroDFe` (o ACBr não confere) | 08 |
| `RNTRC` da GTV e `nDoc` do multimodal | Valem o XSD: `RNTRC` 8 dígitos ou `ISENTO` (o ACBr aceita 6 a 8); `nDoc` 1 a 44 dígitos (o ACBr diz 43) | 09 |
| Eventos 110160, 110170, 110300 e 110301 só no 57 | O XSD não distingue o modelo e o ACBr não confere; o MOC do OS não está no repositório | 09 |
| Eventos 610110, 610111, 211110 e 211111 só no 57 | O XSD não distingue o modelo e o ACBr não confere; o MOC do OS não está no repositório | 10 |
| Autor do evento do tomador | `gerarEvento(…, autor)` põe o CNPJ/CPF do tomador em `infEvento`; o ACBr usa `InfEvento.CNPJ` e a demo põe o do emitente | 10 |
| `cCredPres` | Vale o XSD (2 dígitos); o ACBr só `01` a `13` | 10 |
| `destino` em `enviarEvento` | 211110 e 211111 vão ao `SVRS` (`RecepcaoEvento` de `CTe_SVRS_*`), como no ACBr; 610110 e 610111 à UF da chave | 10 |
| `rodo/RNTRC` no Simplificado | O ACBr decide `ISENTO` por `infCTeNorm.rodo.RNTRC`, que no Simplificado é vazio (bug, `XmlWriter.pas:3318`); usamos o do próprio `rodo` (`gerarRodo`): `ISENTO` ou 8 dígitos | 11 |
| `dhCont`/`xJust` no Simplificado | Só com `tpEmis` 2 (`contingencia(ide, uf, tpEmis === '2')`); o ACBr também gera no 5, que o XSD do Simplificado não aceita. `tpEmis` fora de 1, 2, 4, 7, 8 e `modal` fora de 01 a 03 lançam `ErroDFe` | 11 |
| `toma/xNome` do Simplificado | Portado igual: com `tpAmb` 2, o texto de homologação | 11 |
| `toma` do Simplificado | Sem `xFant` (o ACBr gera, o XSD não tem) e sem `ISUF` (o XSD tem, o ACBr não gera) | 11 |
| `ICMSUFFim` do Simplificado | A regra do zerado usa `toma.indIEToma` (o ACBr lê `ide.indIEToma`, que no Simplificado não existe) | 11 |
| IBS/CBS do Simplificado | Em cada `det` (`IBSCBS`) e em `total` (`IBSCBSTot`, `vTotDFe`); nunca em `imp`. O demo põe em `imp`, que o writer ignora. `IBSCBSTot` é obrigatório quando algum `det` tem `IBSCBS` (como no BP-e TM) e some sem nenhum | 11 |
| `emit/IEST` no Simplificado | Sai quando informada (o XSD aceita); o ACBr só a gera no `<CTe>` | 11 |
| `det` do Simplificado | `infNFe` e `infDocAnt` juntos, ou `infUnidCarga` e `infUnidTransp` juntos na mesma NF-e, lançam `ErroDFe` (*choice* do XSD); o ACBr gera tudo | 11 |
| `infCteSub` do Simplificado | Obrigatório com `tpCTe` 6; com 5, `ErroDFe` (o ACBr ignora) | 11 |
| EPEC no Simplificado | O evento 110113 não existe para o Simplificado (`gerarEPEC` recusa `tpCTe` ≠ 0): o `tpEmis` 4 só gera o XML, com `sign` no QR Code | 11 |
| `versao` da distribuição e do cadastro | `distDFeInt` `1.00` e `ConsCad` `2.00`, as do XSD; o ACBr manda a versão do layout do CT-e (`4.00`) | 12 |
| `ultNSU`, `nsu` e `chave` | Só um deles por pedido (`ErroDFe` com dois); o ACBr aceita os três e escolhe (NSU, depois chave, depois `ultNSU`) | 12 |
| XSD da distribuição e do cadastro | Não copiados: os do ACBr têm o namespace da NF-e, a distribuição não tem `consChCTe` e exige `cUFAutor`, e o `retConsCad` inclui um arquivo ausente. Os testes conferem o texto | 12 |
| Lotação do rodoviário no DACTE | Não portado: inalcançável com 4.00. O XSD 4.00 não tem `lota`, `CIOT`, `veic`, `moto`, `valePed` nem `lacRodo`; a banda `rlb_11_ModRodLot104` nunca imprime. Só a banda de 44 px (RNTRC e `Entrega/comData/dProg`) | 13 |
| Continuação do DACTE do 57 | Cada página de continuação repete o cabeçalho (`rlb_02` não tem `PrintIt`, então o ACBr o imprime em todas as folhas) e traz os documentos; o plano dizia só o cabeçalho dos documentos. A FOLHA n/total sai em todas as folhas | 13 |
| `bandaCabecalho` | Terceiro parâmetro `inferior` (o canto de baixo à esquerda): no OS o CFOP, no 57 o CT-e globalizado. O plano previa `bandaCabecalho(dados, titulo)` | 13 |
| EPEC no DACTE do 57 | Com `cStat` 100/101/110 volta o protocolo, como no offline (o plano pede); o ACBr imprime a chave de contingência no EPEC mesmo autorizado | 13 |
| DACTE do complementar | Sem a banda de documentos originários (o plano pede); o ACBr imprime o quadro vazio. A lista dos complementados (`rlb_05`) é da parte 14 | 13 |
| Percurso no DACTE do 57 | Não imprime o percurso (`infPercurso`): o ACBr só o mostra no OS e no Simplificado. O fluxo da carga (`rlb_Fluxo_Carga`) é só do aéreo: parte 14 | 13 |
| Aéreo no DACTE do 57 | Sem recibo até a parte 14 (o ACBr usa outra banda, `rlb_01_Recibo_Aereo`) | 13 |
| Perigosos no DACTE | Lidos de `aereo/peri`, o único lugar no 4.00: ONU e quantidade (`qTotProd` + unidade de `uniAP`); nome, classe e grupo de embalagem em branco (não estão no XSD). O ACBr lê `infCTeNorm.peri`, vazio no 4.00, e não imprime a banda | 14 |
| Campos do 4.00 em branco no DACTE | Aéreo: conta corrente (`IdT`) e loja do agente (`xLAgEmi`); aquaviário: portos de embarque e destino (`prtEmb`, `prtDest`). O ACBr lê campos que o XSD 4.00 não tem | 14 |
| Passagens do fluxo | Numa linha, separadas por " - "; o memo do ACBr tem altura de uma linha e só mostraria a primeira | 14 |
| Recibo aéreo | A divisão tracejada sai depois do recibo aéreo; no ACBr ela fica presa ao recibo comum (oculto no aéreo) e sairia antes | 14 |
| Substituto Simplificado (`tpCTe` 6) | Sem a banda do substituído, como o ACBr (que a liga só no `tpCTe` 2 e 3) | 14 |
| Paginação do Simplificado | A da parte 13 (10 registros na 1ª página): 30 NF-e dão 2 páginas, 130 também. O plano dizia "30 NF-e dão 1 página", o que contradiz a mesma paginação | 14 |
| Página do DACTE A5 | Com expedidor ou recebedor, a 1ª página não cabe: recibo + cabeçalho + dados + redespacho + nota fiscal + valores + observações somam 518 px, e o A5 tem ~499 px úteis. As bandas que não cabem passam para a página seguinte, com o cabeçalho. No ACBr, toda banda menos o cabeçalho e os itens tem `PrintIt := PageNumber = 1`: a que transborda some. O `REF` dá 2 folhas. A banda do sistema também pode cair na 2ª folha; no ACBr ela só sai na 1ª (`Sistema + ' - ' + Usuario`) | 15 |
| Banda do rodoviário no A5 | O plano pedia a banda de 108 px; o ACBr desliga a `rlb_11_ModRodLot104` no `rlb_09_ObsBeforePrint` (só sai com lotação SIM, ausente no 4.00). Seguimos o ACBr: sem a banda | 15 |
| Margem superior do A5 | 8 mm (`MARGEM_SUPERIOR` do A4); o A5 do ACBr usa 7 mm | 15 |
| Cancelamento do desacordo (610111) | Imprime o `nProtEvPrestDes`; o ACBr imprime o `detEvento.nProt`, vazio nesse evento | 15 |
| Documentos por página no A5 | 3 registros (o plano); o `Linhas > 3` do `rlb_08_ItensAfterPrint` do ACBr dá 4 | 15 |
| A5 do complementar e do substituto | Sem recibo, sem a banda da nota fiscal e sem o quadro de documentos (nem o cabeçalho dele); o ACBr imprime o cabeçalho dos documentos vazio | 15 |
| Previsão de entrega no A5 | Lida de `Entrega/comData/dProg`, como o A4; o ACBr 4.00 imprime 30/12/1899 | 15 |
| Tarja do A5 e do evento | Desenhada antes do texto, que fica legível por cima; no Fortes ela cobre o texto | 15 |
| Logo no PDF de evento | Sem opção `logo`: o `.dfm` do evento do CT-e não tem imagem (o plano previa `logo`) | 15 |
| Rodapé do PDF de evento | Só o sistema, sem a data e hora da impressão (como o DACTE e o evento da NF-e) | 15 |
| Descrição do evento | `descEvento` do XML; o ACBr usa a própria tabela, com o mesmo texto | 15 |
| Cancelamento do insucesso | Imprime o `nProtIE`; o ACBr imprime o `nProt` do CT-e com o rótulo "Protocolo do Evento de Cancelamento" | 15 |
| Eventos sem leiaute | 110300 (vinculação), 211110 (crédito presumido) e outros lançam `ErroDFe('validacao')`; o ACBr imprime a página sem título | 15 |
| CT-e de outra chave no PDF de evento | `opcoes.cte` com chave diferente do `chCTe` do evento lança `ErroDFe('validacao')` (57 e OS). O ACBr (`ImprimirEVENTO`) casa a chave e, sem par, imprime sem os quadros do CT-e | 3.1.0 |

## Pendências

- **Publicar a 3.0.0:** o usuário roda `/publicar` (ou autoriza `npm version major`, `npm publish`, `git push --follow-tags` e o release). Nada foi publicado.
- **Eventos sem registro real** (fechados com envio simulado): registro multimodal (679: o CT-e de teste é rodoviário; precisa de um CT-e modal 06), vinculação de pagamento (1003: o CT-e de teste não tem o grupo de pagamento citado) e apropriação de crédito presumido e estorno (513 "UF nao atendida pela SVC-RS": o `CTe_SVRS` do `.ini`, destino do ACBr, é o mesmo host do SVC-RS). Externas.
- **MOC do CT-e OS:** confirmar se o OS aceita os eventos 110170 (GTV, talvez no transporte de valores, `tpServ` 7), 110300 (vinculação de pagamento) e 610110/610111 (desacordo). Hoje só saem de `acbrjs/cte`.
- **EPEC:** o XSD marca o `tpEmis` 4 como "em desativação"; funcionou em MG homologação em 2026-12-17.
