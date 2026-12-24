# Progresso do MDF-e (modelo 58)

Atualize ao fim de cada sessão. O plano está em `planos/mdfe/00-visao-geral.md`.

## Estado

| # | Parte | Estado | Data |
|---|---|---|---|
| 01 | Base | pronta | 2026-12-18 |
| 02 | Modelo e cabeçalho | pronta | 2026-12-18 |
| 03 | Rodoviário | pronta | 2026-12-18 |
| 04 | Outros modais | pronta | 2026-12-18 |
| 05 | Autorizar | pronta | 2026-12-18 |
| 06 | Cancelar e encerrar | pronta | 2026-12-24 |
| 07 | Eventos de pagamento | pronta | 2026-12-24 |
| 08 | Não encerrados e distribuição | pronta | 2026-12-24 |
| 09 | DAMDFE rodoviário | pronta (PDF aprovado no olho em 2026-12-24) | 2026-12-24 |
| 10 | DAMDFE dos modais e PDF de evento | pronta (PDF aprovado no olho em 2026-12-24) | 2026-12-24 |
| 11 | Acabamento | pronta (3.1.0 preparada, não publicada) | 2026-12-24 |

## O que cada parte entregou

### Parte 01: base do MDF-e (2026-12-18)

- `src/comum/soap.ts`: `Doc` ganha `'mdfe'`; `Chamada.cabecalho?` e o 6º parâmetro de `envelope` põem `<soap12:Header><mdfeCabecMsg xmlns="<wsdl>">…</mdfeCabecMsg></soap12:Header>` antes do `Body`. Sem `cabecalho`, o envelope é idêntico ao de antes (teste dos dois prefixos). `src/comum/servicos.ts`: `Modelo` e `ARQUIVO` ganham `'MDFe'`.
- `data/ACBrMDFeServicos.ini` copiado sem alteração do ACBr; as 27 UF redirecionam para `MDFe_SVRS_*`. Não existe `MDFe_AN_*`.
- `schemas/mdfe/`: 47 XSD copiados sem alteração (43 `*_v3.00.xsd`, `distDFeInt`, `retDistDFeInt`, `tiposDistDFe` 1.00 e `xmldsig-core-schema_v1.01`). Todos compilam juntos no xmllint-wasm.
- `src/mdfe/xsd.ts`: `validarInfModal` (só `rodo`; a parte 04 acrescenta os outros) e `validarMDFe` (XSD principal + modal). `src/mdfe/index.ts` exporta só `validarMDFe`. `./mdfe` em `package.json`.
- `test/mdfe/MDFe-referencia.xml`, escrita à mão na ordem do writer a partir do demo `AlimentarMDFe`, dados fictícios, válida no XSD principal e no do modal rodoviário. `test/mdfe/apoio.ts`: `ref`, `REF`, `comAssinatura`, `infModalDe`, `validar`.
- Testes novos: `test/soap.test.ts` (2), `test/mdfe/servicos.test.ts` (1), `base.test.ts` (5), `entradas.test.ts` (1).

### Parte 02: modelo e cabeçalho (2026-12-18)

- `src/mdfe/model.ts` (tipos fora do modal; `DataISO` declarado aqui, sem importar do CT-e), `grupos.ts`, `cabecalho.ts` (`gerarIde`, `gerarEmit`, `gerarCabecalho`), `documentos.ts` (`gerarInfDoc`, unidades, `peri`), `corpo.ts` (`seg` a `infRespTec`, `gerarCorpo`), `gerar.ts` (`gerarChaveMDFe`, `gerarMDFe`). `modelModais.ts` e `modais.ts` são provisórios: `gerarMDFe` lança até a parte 03.
- `src/mdfe/index.ts` exporta os tipos e `gerarMDFe`; `entradas.test.ts` atualizado.
- `test/mdfe/apoio.ts`: `referencia()`. `test/mdfe/gerarCabecalho.test.ts`: 14 testes; cabeçalho e corpo gerados iguais aos trechos de `MDFe-referencia.xml`, válidos no XSD.

### Parte 03: modal rodoviário (2026-12-18)

- `src/mdfe/modelModais.ts` (tipos do `rodo`; `Aereo`, `Aquav` e `Ferrov` vazios até a 04) e `src/mdfe/modais.ts` (`gerarInfModal`, `gerarInfPag`). `gerarMDFe` chama `gerarInfModal` e confere a chave do modal com `ide.modal`; `gerarInfModal` devolve já o `<infModal versaoModal="3.00">`. `index.ts` exporta os tipos do rodo e `gerarInfPag`.
- `test/mdfe/apoio.ts`: `referencia()` com o modal rodoviário (o `REF` já tinha `vValePed`); `infModalDe` aceita XML com quebra de linha.
- `test/mdfe/gerarRodo.test.ts`: 15 testes; `gerarMDFe(referencia())` igual a `REF`, e válido no XSD principal e no do rodoviário.

### Parte 04: modais aéreo, aquaviário e ferroviário (2026-12-18)

- `src/mdfe/modelModais.ts` (`Aereo`, `Aquav`, `Ferrov` reais), `src/mdfe/modais.ts` (`gerarAereo`, `gerarAquav`, `gerarFerrov` internos; `gerarInfModal(m, uf?)`), `src/mdfe/gerar.ts` (passa `ufDoCodigo(ide.cUF)`) e `src/mdfe/xsd.ts` (tabela dos 4 XSD de modal). Os gates de `infMDFeTransp` (só `ide.modal` 3) e `infEntregaParcial` (só modal 2, com `qtdTotal` ou `qtdParcial` diferente de 0) já estavam na parte 02 e passaram a ter teste.
- Referências à mão: `test/mdfe/MDFe-aereo.xml`, `MDFe-aquav.xml`, `MDFe-ferrov.xml` (uma linha, cópia de `MDFe-referencia.xml` com `modal` e `infModal` trocados); `test/mdfe/gerarModais.test.ts` (16 testes), cada modal igual à referência e válido no XSD principal e no do modal.

### Parte 05: autorizar, status, consulta e rotas (2026-12-18)

- `src/mdfe/soap.ts` (`cabecalhoSoap(cUF, versao = '3.00')`), `qrcode.ts` (`chaveDoXML`, `urlQRCode`, `adicionarQRCode`; `sign` só com `tpEmis` 2), `status.ts`, `consultar.ts`, `avisos.ts` (`verificar`), `autorizar.ts` (`autorizar` síncrono, aceita XML assinado, `gerarAssinado`, `lerRetorno`). `index.ts` exporta tudo, com os tipos `ConfigEnvio`, `Autorizacao`, `Status` e `Consulta`.
- `src/servidor.ts`: `rotasMDFe` (`/mdfe/status`, `/mdfe/autorizar`, `/mdfe/consultar`), `chave58`, trava `MDFE_PRODUCAO`; o `tpAmb` sai de `dados.cte ?? dados.mdfe`.
- `test/mdfe/apoio.ts`: `cteDoEmitente` e `mdfeReal`. Testes: `autorizar.test.ts` (17, um real de status), `servidor.test.ts` (4); `entradas.test.ts` com a lista nova.
- Status real em 2026-12-18: cStat 107 (Servico em Operacao), MG homologação, com o certificado do CT-e 57 pelas variáveis `MDFE_*`.

### Parte 06: eventos de cancelamento, encerramento, condutor e DF-e (2026-12-24)

- `src/mdfe/evento.ts`: `gerarEvento`, `enviarEvento`, `lerRetornoEvento`. `src/mdfe/eventos.ts`: `cancelar`, `encerrar`, `incluirCondutor`, `incluirDFe`.
- `src/mdfe/xsd.ts`: `validarEventoMDFe` (envelope e `detEvento` dos 7 tipos).
- `src/servidor.ts`: rotas `/mdfe/cancelar` e `/mdfe/encerrar`; o `tpAmb` da trava vem só do corpo.
- `test/mdfe/eventos.test.ts`: 8 sem rede e 4 reais. Todo teste real fecha o MDF-e em `finally`; o que não fechar vai para `saida/mdfe-abertos.txt`.

### Parte 07: eventos de pagamento (2026-12-24)

- `src/mdfe/eventos.ts`: `pagamentoOperacao` (110116), `confirmarServico` (110117), `alterarPagamento` (110118), as três `gerarEvento…`, os pedidos e `InfPagEvento`; o `infPag` vem de `gerarInfPag`. `index.ts` e `entradas.test.ts` atualizados. Sem rota HTTP.
- Desvio do plano: o plano mandava emitir o MDF-e do teste real sem `infPag`; a SEFAZ recusou a emissão (302), então o teste usa o `infANTT` do `mdfeReal`, com pagamento.
- `test/mdfe/eventosPagamento.test.ts`: 7 sem rede e 1 real (`real: eventos de pagamento`, `MDFE_EVENTOS=1`), ainda não rodado: resultado e `cStat` de cada evento ficam para anotar aqui.

### Parte 08: não encerrados e distribuição DF-e (2026-12-24)

- `src/mdfe/naoEncerrados.ts`: `gerarConsNaoEnc`, `consultarNaoEncerrados`, `lerNaoEncerrados`. `src/mdfe/distribuicao.ts`: `gerarDistribuicaoMDFe`, `distribuicaoDFe`, `lerDistribuicaoMDFe` (por último NSU e por NSU). Os dois mandam `cUF` e `versaoDados` no header (a distribuição com `1.00`). `index.ts` e `entradas.test.ts` atualizados.
- `src/servidor.ts`: `POST /mdfe/nao-encerrados`; o `tpAmb` da trava vem de `dados.tpAmb`. Distribuição sem rota.
- Testes: `test/mdfe/naoEncerrados.test.ts` (3 sem rede, 1 real), `distribuicao.test.ts` (3 sem rede, 1 real), 1 a mais em `servidor.test.ts`. Os 2 reais (`real: não encerrados`; `real: distribuição por ultNSU 0`, `MDFE_DISTRIBUICAO=1`) ainda não rodados: `cStat`/`xMotivo` ficam para anotar na tabela abaixo.
- Por chave fica fora do escopo (não é desvio): o ACBr não envia (`ACBrMDFe.pas:757-765`) e o XSD do MDF-e não tem `consChMDFe`.

### Parte 09: DAMDFE rodoviário (2026-12-24)

- `src/mdfe/damdfe.ts`: `OpcoesDAMDFE`, `montarDados`, `paginarDocumentos`, `gerarDAMDFE` (worker thread) e `desenharDAMDFE`. `src/mdfe/damdfeLayout.ts`: `documentoDAMDFE`, bandas do `TfrlDAMDFeRLRetrato` em px do `.dfm` (faixas azuis `clSkyBlue` e cinza `cl3DLight`, Arial como Helvetica). Só o modal rodoviário; os outros lançam `ErroDFe` até a parte 10.
- FOLHA `nn/tt` e a observação (só na 1ª página, `btFooter` do Fortes) saem no `footer` do pdfmake, com `absolutePosition`.
- `src/servidor.ts`: `POST /mdfe/damdfe` no ramo do `/dacte` (sem certificado e sem trava), com `logo`, `cancelado`, `encerrado` e `sistema` (JSON ou query). `/dacte` e `/cte/dacte` não mudaram.
- `src/mdfe/index.ts` exporta `gerarDAMDFE`, `desenharDAMDFE` e `OpcoesDAMDFE`.
- Constantes de paginação (em `damdfe.ts`): `LINHA` 13, `CUSTO_MUNICIPIO` 27, bandas 187, 128, 208, 46 e 152. **Diferem do plano:** o plano usa 7 mm de margem (1071 px úteis, do `.dfm`), mas o Fortes aplica `AjustarMargem` com as margens do ACBr (8 mm em cima e embaixo, como o DACTE), 1062 px úteis. A 1ª página sobra 341 px (24 linhas, 48 documentos, como no plano); cada continuação 829 px (**61 linhas, 122 documentos**, não 62 e 124). Os testes valem pelas constantes: 48, 49, 170 e 171 documentos dão 1, 2, 2 e 3 páginas.
- PDF gravado em `saida/`: `damdfe-rodo`, `-docs-2paginas` (100 chaves), `-docs-3paginas` (173), `-homologacao`, `-cancelado`, `-encerrado`, `-contingencia` e `damdfe-real-*` (um por `mdfeProc` real de `saida/`). Aprovados no olho pelo usuário em 2026-12-24.
- Testes novos: `test/mdfe/damdfe.test.ts` (9) e 1 em `servidor.test.ts`; `entradas.test.ts` com os 2 nomes novos.

### Parte 10: DAMDFE dos outros modais e PDF de evento (2026-12-24)

- `src/mdfe/damdfe.ts`: `ALTURA_MODAL` (`{ '1': 208, '2': 54, '3': 121, '4': 60 }`), `livresDoModal(modal)` e `montarDados` com `modal: { tipo, altura, embarcacao?, carregamento?, descarregamento? }` (aquaviário lê `cEmbar`, `xEmbar`, `infTermCarreg*`, `infTermDescarreg*`) e o título do modal no cabeçalho. `gerarDAMDFE` deixa de recusar `modal` 2, 3 e 4; `modal` fora de 1 a 4 lança `ErroDFe`. `damdfeLayout.ts`: `bandaModal` (rodoviário, aquaviário com os 4 memos de 62 px, aéreo e ferroviário em branco).
- Paginação pelas constantes, com a altura útil da parte 09 (1062 px, margem de 8 mm), não os 1071 do plano: aéreo **72 documentos na 1ª página e 114 nas demais**, aquaviário **60 e 104**, ferroviário **70 e 114**, rodoviário continua **48 e 122**. Os testes fixam os valores literais.
- `src/mdfe/pdfEvento.ts` (novo): `OpcoesPDFEvento { sistema?, mdfe? }`, `montarDadosEvento(xml, opcoes, agora?)`, `documentoEvento`, `gerarPDFEvento` (worker thread), `desenharPDFEvento`, `linhasDaDescricao`. Os 7 eventos do contribuinte, `procEventoMDFe` ou `eventoMDFe` sem retorno. `index.ts` exporta `gerarPDFEvento`, `desenharPDFEvento` e `OpcoesPDFEvento`; `entradas.test.ts` com os 2 nomes novos. Sem rota no servidor.
- `src/comum/pdf.ts` (aditivo): a fonte `Courier` passa a existir de verdade (estava só no tipo `Familia`); o memo de descrição do evento é monoespaçado (Lucida Console no `.dfm`), para os dois-pontos dos rótulos alinharem.
- Testes novos: 8 em `damdfe.test.ts` (alturas e títulos, aquaviário, corte em 4 linhas, paginação por modal, PDF nos limites, banda repetida, PDF por modal, gravação em `saida/`) e `pdfEvento.test.ts` (11).
- PDF gravados em `saida/`: `damdfe-aereo`, `-aquav`, `-ferrov`, `-aquav-docs-2paginas` (140 chaves), `-aquav-terminais` (6 terminais); `evento-mdfe-cancelamento`, `-encerramento`, `-condutor`, `-inclusao-dfe`, `-inclusao-dfe-80chaves` (2 páginas), `-pagamento`, `-confirmacao`, `-alteracao-pagamento`, `-cancelamento-xjust-longo`, `-xmotivo-longo` e `evento-mdfe-real-*` (eventos reais de `saida/` com o seu `mdfeProc`). Aprovados no olho pelo usuário em 2026-12-24.

### Parte 11: acabamento (2026-12-24)

- `test/mdfe/entradas.test.ts`: além da lista exata de nomes de `acbrjs/mdfe`, confere que nenhum deles está na raiz `acbrjs`.
- Não é quebra, conferido contra `v3.0.0`: `git diff v3.0.0 -- src/index.ts` vazio; em `src/comum/`, as linhas removidas são só a assinatura de `envelope` (ganha o 6º parâmetro), `Modelo` e `Doc` (ganham `'MDFe'` e `'mdfe'`), a chamada de `envelope` em `chamar` e o `Courier` do medidor de `pdf.ts` (que passa a medir em Courier; nenhum documento anterior usa Courier). `Chamada.cabecalho` é opcional, e o teste de `test/soap.test.ts` confere o envelope sem `cabecalho` igual ao de antes, byte a byte. **Única mudança de comportamento para quem já usa:** no servidor HTTP, nas rotas que não são de autorização, o campo `cte` do JSON deixou de decidir o `tpAmb` da trava de produção (parte 05); vale só o `tpAmb` do pedido. Está no `CHANGELOG` em Correções, e a versão segue `minor`.
- Documentação: `CLAUDE.md` da raiz (inclusive a regra de ouro 17, o guia de diagnóstico com 745, 698, 684, 302, 708, 723 e 748, o glossário e as perguntas em aberto), `src/CLAUDE.md` (`### mdfe/` e a tabela de serviços), `test/CLAUDE.md`, `schemas/CLAUDE.md`, `README.md` (seção do MDF-e, API HTTP, contingência, resultados), `.env.example` (as variáveis que o código lê), `insomnia.json` (as 7 rotas `/mdfe/*`), `/atualizar-acbr` e `CHANGELOG.md` (seção 3.1.0, data a ajustar na publicação). O exemplo do README passa no `tsc`.
- Não publicada: `package.json` segue em 3.0.0, sem tag. A publicação é `/publicar` (`npm version minor`), com a data do `CHANGELOG` ajustada.

## Critério de pronto

| Item do `00-visao-geral.md` | Estado |
|---|---|
| Um MDF-e rodoviário emitido, consultado e encerrado, só pelo código Node | Cumprido: `real: emite, consulta e encerra` (100, evento 135, consulta 132), MG homologação, série 888 |
| Outro emitido e cancelado | Cumprido: `real: emite e cancela` (100, evento 135, consulta 101) |
| DAMDFE dos 4 modais e PDF de evento aprovados no olho pelo usuário | Cumprido em 2026-12-24 (partes 09 e 10) |
| Nenhum MDF-e de teste aberto | Cumprido: `real: não encerrados` devolveu 112 depois das emissões |

## Testes reais em homologação

MG, série 888, certificado e cadastro do CT-e 57 passados como `MDFE_*`, RNTRC e placa fictícios. Nenhum MDF-e ficou aberto.

| Teste | Liga com | Resultado |
|---|---|---|
| `real: status` | só o certificado | 107 |
| `real: emite, consulta e encerra` | `MDFE_EMITIR=1` | 100, evento 135, consulta 132 |
| `real: emite e cancela` | `MDFE_EMITIR=1` | 100, evento 135, consulta 101 |
| `real: offline transmitido depois e encerrado` | `MDFE_CONTINGENCIA=1` | 100 (`tpEmis` 2, `sign` aceito), evento 135 |
| `real: condutor e DF-e` | `MDFE_EVENTOS=1` | condutor 135; DF-e 708; encerramento 135 |
| `real: eventos de pagamento` | `MDFE_EVENTOS=1` | alteração de pagamento 135; confirmação de serviço 748; pagamento da operação 723; encerramento 135 |
| `real: não encerrados` | só o certificado | 112, nenhum MDF-e aberto depois das emissões acima |
| `real: distribuição por ultNSU 0` | `MDFE_DISTRIBUICAO=1` | 137, nenhum documento |

O que a SEFAZ-MG exigiu dos dados de teste (cada linha foi uma rejeição):

- 745: tpTransp sem veicTracao/prop (o ACBr só tem a 458, para tpEmit 2; não portado). `mdfeReal` não informa `tpTransp`.
- 698: seguro da carga obrigatório (`seg`) no modal rodoviário de transportadora; `mdfeReal` mantém o `seg` e o `prodPred` de `referencia()` e põe um `infContratante` fictício.
- 684: CIOT obrigatório para RNTRC informado; `mdfeReal` usa o `infANTT` completo de `referencia()` (infCIOT, valePed, infContratante, infPag, fictícios) com o `RNTRC` de `MDFE_RNTRC`.
- 733: CNPJ do fornecedor do vale-pedágio inexistente na base da ANTT (a SEFAZ confere a base da ANTT); `mdfeReal` tira o `valePed` do `infANTT`.
- 302: informações de pagamento obrigatórias para carga lotação (`infPag` no `infANTT`); o MDF-e do teste de eventos de pagamento não pode ir sem ele.
- 601: o MDF-e rejeita CT-e de contingência ("Tipo de emissão inválido"); `cteDoEmitente` só considera `cteProc` com `tpEmis` 1 e `cStat` 100 no `protCTe`.

## Desvios

- **`qCT`, `qNF`, `infCT`, `infNF` não portados.** O writer do ACBr os gera (`XmlWriter:1589`, `1613`, `2709`, `2715`), mas o XSD 3.00 não os tem (o `tot` do XSD tem `qCTe`, `qNFe`, `qMDFe`). Ficam fora do modelo e do gerador; a parte 02 detalha.
- **`emit/IE` e `enderEmit/CEP` opcionais.** O writer os exige (561, 613); o XSD os tem opcionais (`:256`, `:1375`).
- **`infLotacao` exige os dois locais** (carrega e descarrega). O ACBr geraria um vazio (2652-2662).
- **Limites e `infSeg` lançam `ErroDFe` em vez de alertar.** `infMunCarrega` 1 a 50, `infPercurso` até 25, `infMunDescarga` 1 a 1000, listas de documentos até 20000, `autXML` até 10 (os `maxOccurs` do XSD; as listas das unidades e `peri` são unbounded e o 990 do ACBr é só `wAlerta`, então não limitamos). `seg` sem `infSeg` com `tpEmit` 1 ou 3 também lança: o writer cria o grupo sempre e geraria `xSeg` vazio, que o XSD recusa.
- **`indPrestacaoParcial` e `infNFePrestParcial` em par:** um sem o outro lança (o XSD os pede juntos); o ACBr gera só um dos dois.
- **`qtdRat` de `infUnidCarga` opcional** (writer 1819; XSD 2201).
- **`doc` não completa CNPJ/CPF com zeros** (`ACBrXmlWriter.pas:155`).
- **`procEmi` só `'0'`** (PAA fora do escopo).
- **`valePed` só com `categCombVeic` some junto com o `infANTT`** (mantido do ACBr: só `RNTRC`, `infCIOT`, `valePed/disp`, `infContratante` e `infPag` disparam o grupo). Com o `infANTT` já existente por outro motivo, `valePed` com `categCombVeic` e sem `disp` lança `ErroDFe` (o ACBr emite e o XSD recusa).
- **`tpValePed` só `01` e `04`** (o XSD); o ACBr aceita também `02` e `03`.
- **`infModal` x `ide.modal` é conferido** (o ACBr só olha o `ide.modal`); mais de um modal no objeto lança.
- **`prop` do veículo exige CNPJ ou CPF** quando sai (por `xNome` ou `RNTRC`): o XSD o pede; o ACBr o omitiria e o XSD recusaria.
- **Mais de 3 `veicReboque` ou mais de 10 `condutor` lançam `ErroDFe`**, porque é o `maxOccurs` do XSD; o ACBr só alerta (`:1184`, `:1133`). Sem `condutor` e com `Comp` vazio também lançam (`minOccurs` 1 do XSD).
- **`infCIOT` sem CNPJ nem CPF lança** (`CIOT` é opcional; o documento é choice obrigatório no XSD).
- **`infContratante`/`infPag` sem documento nem `idEstrangeiro` lançam** (choice obrigatório no XSD; o ACBr geraria sem ele).
- **`dVoo` obrigatório no aéreo.** O ACBr o trata como opcional (`:1264`); o XSD o exige.
- **`ferrov` sem `vag` lança `ErroDFe`.** O ACBr gera `ferrov` só com `trem` (`:1460-1471`); o XSD exige um `vag`.
- **Listas do aquaviário acima do limite lançam:** `infTermCarreg` e `infTermDescarreg` até 5, `infEmbComb` até 30 (`maxOccurs` do XSD; o ACBr só alerta, `:1367`, `:1389`, `:1412`). `infUnidCargaVazia` e `infUnidTranspVazia` são unbounded: sem limite. `vag` não tem limite (o 990 do ACBr é só alerta; o XSD é unbounded).
- **`tpNav` ausente não sai.** Sem atribuir, o ACBr parece emitir `<tpNav>0</tpNav>`: `TTipoNavegacao = (tnInterior, tnCabotagem, tnNenhum)` (`ACBrDFe.Conversao.pas:494`, strings `'0'`, `'1'`, `''`) e `tnInterior` é o valor zero do campo. Aqui `tpNav` é opcional e ausente omite a tag.
- **`xPref` de 14 caracteres:** o ACBr alerta (`:1480`, 14 a 14); o XSD aceita de 1 a 10 e é ele quem reprova (`validarXSD`). Não limitamos no gerador.
- **`dhTrem` sem a UF lança `ErroDFe`** (`gerarInfModal` direto, sem `uf`); `gerarMDFe` sempre passa a UF de `ide.cUF`.
- **Só o cStat 100 autoriza.** O ACBr aceita também 110, 150, 301 e 302 no protocolo (`CstatProcessado`, herança do CT-e); aqui o MDF-e não tem denegação nem autorização fora de prazo, e esses viram `autorizado: false`. O lote (`retMDFe/cStat`) também tem de ser 100, como no ACBr.
- **tpAmb da trava nas rotas.** O plano mandava `dados.cte ?? dados.mdfe`; isso deixava um campo `cte` ou `mdfe` de outra família decidir a trava (e ir à produção). Agora só a rota `/autorizar` olha o documento, e o da própria família (`mdfe` em `/mdfe/*`, `cte` nas outras); as demais rotas usam `dados.tpAmb`. `/mdfe/autorizar` sem `mdfe` volta 422.
- Limite de 2048 KB no base64: igual ao ACBr (`:860-862`, vale também na síncrona e lança antes do envio); o CT-e usa 500 KB. Não é desvio.
- **Regras de negócio viram avisos.** O `Enviar` do ACBr não chama `ValidarRegrasdeNegocios`: 226, 247, 458, 540, 541, 638, 639, 666 e 897 saem em `avisos`, sem bloquear. A 227 (comentada no ACBr) e a 252 (compara com a configuração do componente; o ambiente aqui vem do documento) não foram portadas. A 666 usa o ano de `dhEmi`, a 897 só confere `cMDF` quando informado (o ACBr confere sempre).
- **`autorizar(string)` recusa antes de enviar** o que não começa por `<MDFe ` ou cuja chave não é de modelo 58, e corta a declaração XML; o ACBr não confere o modelo.
- **`statusServico` não aceita `autorizador`**: o MDF-e não tem SVC.
- **Eventos (parte 06).** `Id` do evento com `nSeqEvento` de 2 dígitos, como o ACBr, e `nSeqEvento` fora de 1 a 99 lança `ErroDFe`. Sucesso só 135 e 136 (o CT-e aceita 134). `xNome` do condutor de 2 a 60 (o XSD; o ACBr diz 1). `infDoc` do DF-e com menos de 1 lança, como o XSD (sem teto; o ACBr só alerta acima de 990). Sem prefixo `soap` do MT no evento (nenhum teste real fora de MG). `validarEventoMDFe` já cobre os 7 tpEvento; `descEvento` sem acento, como o ACBr.
- **Eventos de pagamento (parte 07).** `alterarPagamento` aceita vários `infPag` (o ACBr copia só o primeiro, `WebServices:2268-2288`). `indAltoDesemp` no `infPag` do evento lança `ErroDFe` (o XSD de 110116 e 110118 não o tem; o ACBr nem lê o campo). `infPag` vazio lança (`minOccurs` 1) e não há teto (o XSD é unbounded; o 990 do ACBr é só alerta); `qtdViagens` e `nroViagem` fora de 1 a 99999 lançam.
- **Não encerrados (parte 08).** O documento limpo precisa ter 14 (CNPJ) ou 11 (CPF) caracteres, e o campo informado tem de ser o do tamanho; outro tamanho, ou `CNPJ` e `CPF` juntos ou nenhum, lança `ErroDFe` (o ACBr emite `CPF` com qualquer tamanho; o XSD recusaria).
- **Distribuição (parte 08).** Só um entre `ultNSU` e `nsu` (o ACBr não confere); documento vazio ou de mais de 14 caracteres lança.
- Não são desvios: distribuição no SVRS (o `DefinirURL` para o `AN` está comentado no ACBr) e `cUF` no header de todo serviço.
- **DAMDFE (parte 09).** Margens de 8 mm (as do ACBr) em vez dos 7 mm do `.dfm`: 122 documentos por continuação, não 124 (ver a parte 09). Tarja de "não enviado": só `MDF-E NÃO ENVIADO PARA SEFAZ` (sem a de homologação), como o ACBr. `TRLDraw dkLine` (altura 9 px) é desenhado como traço horizontal no meio da caixa (o plano não diz; confira no olho). `rllMsg2` sai centralizada na caixa da `rllMsg1` (x 14, 718 px; o 322 do `.dfm` é só a posição no editor, o `Alignment` é `taCenter`). Desvio: um `xMotivo` longo (até 255 caracteres) quebra em linhas e a letra diminui de 27 px até caber entre y 75 e a linha da data da impressão (o Fortes deixaria o texto sair do quadro). As tarjas são desenhadas antes do texto da observação, que fica legível por cima do cinza (o Fortes põe os labels depois, na ordem do `.dfm`). `placa` segue o `FormatarPlaca` (3 + hífen + resto, maiúsculas, vale para 6 caracteres). XML sem `modal` lança `Modal não informado`. Memos de altura fixa (placas, condutores, vale, seguro) mostram 4 linhas de 13 px e a observação 8; o resto é cortado. "Consulte em:" mantém o host do `.dfm`. Nome do emitente com mais de uma linha invade o endereço (o memo de 19 px do Fortes também). `usuario`, `site`, `email` e logo expandido ficam fora.
- **DAMDFE dos modais e PDF de evento (parte 10).** Aéreo e ferroviário: o Fortes não imprime nenhum campo nas bandas (54 e 60 px), só o título do modal no cabeçalho; igual aqui, sem campo inventado. As bandas de aéreo, aquaviário e ferroviário repetem em toda página e tiram espaço dos documentos, como no ACBr (mantido). Aquaviário: memos de 62 px, 4 linhas, o resto é cortado (igual ao ACBr; o `beSiteExpander` não cresce com `AutoSize = False`). PDF de evento: a margem também é trocada em tempo de execução (`AjustarMargem` no `rlEventoBeforePrint`), 8 mm como o DAMDFE. Desvios: (1) `tpEvento` fora dos 7 lança `ErroDFe('validacao')`; o ACBr gera um PDF sem título e sem descrição. (2) A banda da descrição é uma tabela que cresce linha a linha (o memo do ACBr tem 78 px e 6 linhas) e continua na página seguinte com o título repetido; a inclusão de DF-e com muitas chaves não perde nenhuma. (3) O quadro tem pelo menos 105 px, como a banda do `.dfm`, para caber a tarja de homologação, que fica no topo do quadro, sob as linhas. (4) Linha de descrição com mais de 110 caracteres (xJust de 255) quebra na última palavra que cabe; o memo do Fortes quebraria no meio da palavra. (5) Título do evento (linhas 2 e 3) e `cStat - xMotivo` diminuem a letra até caber (a linha 3 do 110117 passa de 741 px a 13 px, e o `xMotivo` chega a 255 caracteres); o Fortes deixaria o texto sair da caixa. (6) O ACBr imprime o `cStat - xMotivo` e `nProt dhRegEvento` do retorno; sem retorno o ACBr sai com `0 - ` e `nProt` vazio, aqui os dois ficam em branco. (7) Rodapé: o literal "Desenvolvido por Projeto ACBr" não é portado, e o `usuario` fica fora. (8) O ACBr imprime o título do 110118 (alteração de pagamento) como "CANCELAMENTO DO PAGAMENTO DA OPERAÇÃO DE TRANSPORTE" e a descrição como "Protocolo de Alteração do MDFe Pago": mantidos como estão no `.pas`. (9) O ACBr não imprime a chave do MDF-e cancelado na descrição (o CT-e imprime): igual aqui. (10) `dtEnc` sai `dd/mm/aaaa` (o `DateToStr` do ACBr). O tomador (`rlb_04`) e a correção (`rlb_07`) têm `PrintIt := False` e não existem aqui. (11) `opcoes.mdfe` precisa ser modelo 58 e ter a mesma chave do `chMDFe` do evento, senão `ErroDFe('validacao')`; o ACBr casa a chave e, sem par, imprime o evento sem os quadros de documento e emitente. (12) A tarja de homologação do evento é cinza `#D0D0D0` (o ACBr usa `clGray`), para as chaves em Courier por cima continuarem legíveis. (13) Rodapé (data da impressão e `sistema`) no `footer` do pdfmake, em toda página, a 7 px do quadro (`AlignToBottom` do `.dfm`, que só o põe no fim). (14) `modal` e `tpEvento` são buscados com `Object.hasOwn`. (15) A linha "MDF-e" da relação de documentos do DAMDFE sai levemente desalinhada das de CT-e e NF-e (`padEnd` em fonte proporcional): igual ao ACBr, mantido.

## Pendências

- **Pagamento da operação (110116) e confirmação de serviço (110117) sem registro real:** a 110116 voltou 723 ("O tipo do proprietário do MDF-e deve ser do tipo TAC Agregado") e a 110117, 748 ("Contratante não relacionado no MDFe"). As duas pedem outro emitente ou outro perfil de MDF-e. Fechadas com envio simulado.
- **Inclusão de DF-e (110115) sem registro real:** voltou 708, porque só vale para MDF-e emitido com `indCarregaPosterior` 1. Fechada com envio simulado.
- **Distribuição sem documento real:** a leitura dos `docZip` só passou por envio simulado (137 na consulta real).
- **Série 910 a 919 com CNPJ:** o evento sai com o CPF truncado, igual ao ACBr; o XSD reserva ao CPF só as séries 920 a 969.
