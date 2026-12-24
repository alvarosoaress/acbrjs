# src/

## Propósito

Todo o código da biblioteca, em duas camadas:

- **`comum/`**: o que vale para qualquer documento fiscal. Não importa nada de uma pasta de documento.
- **`cte/`**, **`nfe/`**, **`bpe/`**, **`nfse/`** e **`mdfe/`**: um documento cada. Importa de `../comum/`, nunca de outro documento.

Cada arquivo é uma peça do fluxo **gerar → assinar → enviar → ler o retorno**. Ver [`CLAUDE.md raiz`](../CLAUDE.md) (Como funciona, Regras de ouro) e [`PROGRESSO.md`](../PROGRESSO.md) (o que cada parte entregou e desvios do ACBr).

## Mapa de módulos

### `comum/`

| Arquivo | Função |
|---|---|
| `certificado.ts` | `lerCertificado(pfx, senha, agora?)` → chave e certificado em PEM + validade |
| `assinar.ts` | `assinar(xml, elemento, cert)` — XML-DSig do elemento com `Id`; `assinarTexto(texto, cert)` — RSA-SHA1 em base64, o `sign` do QR Code da contingência |
| `xml.ts` | Montador: `tag`, `grupo`, `esc`, `contingencia` (`dhCont` + `xJust` e a regra deles); e `lerTag` para ler respostas |
| `util.ts` | Tipo `UF`, `ufDoCodigo`/`codigoDaUF`, `gerarChave` (`numero`/`codigo` = nCT/cCT, nNF/cNF), `chaveContingencia` (36 dígitos, do DACTE offline e do DANFE da FS-DA), `gerarCodigo`, `modulo11`, `dataHoraUF`/`fusoUF`, `dec`, `limparTexto` |
| `erros.ts` | `ErroDFe` com `tipo` (a raiz também exporta como `ErroCTe`) |
| `servicos.ts` | Lê `data/*.ini` pelo modelo (`ARQUIVO`, que inclui `'MDFe'`): `urlServico(modelo, …)` (por versão) e `lerChave`, seguindo `Usar=`. `Autorizador` = UF, `AN`, `SVRS` ou `SVC-AN`/`SVC-RS`/`SVC-SP`; `autorizadorDaChave(chave, svc)` dá a UF da chave ou o SVC do `tpEmis` dela |
| `soap.ts` | `chamar({ doc, … })` — envelope SOAP 1.2 com `<doc>DadosMsg` (e, com `cabecalho`, o header `<doc>CabecMsg`, que o MDF-e exige), mTLS, devolve o conteúdo de `<…Result>`; o HTTPS em si é `enviarHttps`, também usado pelo `rest.ts`; no máximo 5 chamadas por certificado ao mesmo tempo |
| `rest.ts` | `requisitar({ url, metodo, cert, corpo? })` → `{ status, json }`: JSON com mTLS, na fila do `chamar`. 2xx e 4xx voltam; 5xx e corpo sem JSON lançam. Usado pela NFS-e |
| `xsd.ts` | `validarXSD(xml, '<pasta>/<arquivo>.xsd')`, com teto de 8 validações simultâneas (`comVaga`) |
| `vagas.ts` | `vagas(limite)`: fila que roda no máximo `limite` tarefas por vez. Usada no XSD, no `chamar` e nas threads de PDF |
| `threads.ts` | `naThread(modulo, funcao, args)`: roda a função numa worker thread de um grupo de `núcleos - 1` (de 1 a 4), heap de 96 MB cada. Buffer vai como Uint8Array e volta como Buffer; `ErroDFe` volta com o `tipo` |
| `trabalhador.ts` | Corpo da worker thread: importa o módulo pedido e chama a função |
| `validadores.ts` | `cnpjValido`, `cpfValido`, `municipioValido`, `chaveValida`, usados pelo `verificar` de cada documento |
| `pdf.ts` | Desenho dos documentos auxiliares em pdfmake: `banda`, `texto`, `rotulo`, `linha`, `caixa`, `celula`, Code 128, `quebrarTexto` (mede com o pdfkit do pdfmake), registro das fontes e `gerarPdf` |
| `distribuicao.ts` | Distribuição DF-e sem nome de documento: `gerarDistDFeInt` (`distNSU`, `consNSU` ou a consulta por chave que o documento passa), `lerRetDistDFeInt` (cabeçalho e `docZip` abertos). Usado pela NF-e e pelo CT-e |
| `pdfDados.ts` | Leitura do XML para o PDF (`lerRaiz`, `texto`, `numero`, `comoArray`) e máscaras do ACBr (`valor`, `cnpjCpf`, `cep`, `formatarFone`, `formatarChave`, `dataHora`, `normalizarLogo`) |

### `cte/` (família CT-e, modelos 57 e 67)

O que os dois modelos usam: mesmo namespace, mesmo `.ini` (seção `CTe_*`), mesma pasta de XSD, mesmos serviços de status, consulta e evento. A tabela traz primeiro a família (de `tipos.ts` a `dacteBase.ts`), depois o modelo 57. **Regra de import:** `cte/os/` importa de `cte/` só os módulos da família; `cte/` nunca importa de `cte/os/`. Plano do modelo 57 em [`planos/cte/`](../planos/cte/).

| Arquivo | Função |
|---|---|
| `tipos.ts` | Tipos comuns: `Endereco`, `Emit`, `Documento`, `ObsCampo`, `VPrest`/`Comp`, `ICMS`, `ICMSUFFim`, a família `IBSCBS`, `CompraGov`, `Pgto`, `Cobr`, `InfRespTec`, `DataISO`, `UF` |
| `grupos.ts` | Grupos comuns do XML: `OB`/`V2`/`OB2`/`OB4`, `digitos`/`alfanum`, `doc`, `ie`, `endereco`, `gerarICMS`, `gerarIBSCBS(i, sn, csts)` (a lista de CST que libera o `gIBSCBS` vem do modelo: 000 e 200 no 57; 000, 200 e 222 no OS), `gerarTribSN`, `gerarEmit`, `gerarVPrest`, `gerarAutXML`, `gerarInfRespTec` |
| `qrcode.ts` | `chaveDoXML`, `urlQRCode`, `adicionarQRCode(xml, cert?)`: com `tpEmis` 2 e 4, o `sign` exige o `cert` |
| `status.ts` | `statusServico(uf, tpAmb, cert, autorizador?)` (o SVC, por exemplo), seção `CTe_*` |
| `consultar.ts` | `consultar(chave, tpAmb, cert, svc?)` e `lerConsulta` |
| `evento.ts` | `gerarEvento(…, autor?)`, `enviarEvento(…, destino?, servico?)`, `lerRetornoEvento`, `PedidoEvento`, `textoEvento`, `protocolo`, `RetornoEvento`: a base de qualquer evento. `autor` é o CNPJ/CPF do tomador nos eventos dele; `destino` `SVRS` no crédito presumido; `servico` `RecepcaoEventoAN` no EPEC |
| `cancelar.ts` | `cancelar(pedido, cert)`, `gerarEventoCancelamento`; `Cancelamento` = `RetornoEvento` |
| `cce.ts` | `cartaCorrecao(pedido, cert)` e `gerarEventoCCe` (110110), com o `xCondUso` literal do XSD |
| `distribuicao.ts` | `distribuicaoDFe(pedido, cert)` no `CTe_AN` (`consChCTe` na consulta por chave), `gerarDistribuicaoCTe`, `lerDistribuicaoCTe`: `procCTe`, `procCTeOS`, `procCTeSimp`, `procEventoCTe` com resumo |
| `cadastro.ts` | `consultarCadastro(pedido, cert)`, `gerarConsCad` (`ConsCad` 2.00), `lerCadastro`: `CadConsultaCadastro4`, namespace da NF-e |
| `pdfEvento.ts` | `gerarPDFEvento(xmlEvento, { cte?, sistema? })` (worker thread; `desenharPDFEvento` na atual), porte do `TfrmCTeDAEventoRLRetrato`: 11 eventos, 57 e 67 |
| `dacteBase.ts` | Dados e bandas comuns aos DACTE do 57 e do OS: recibo, cabeçalho, complemento, valores, observações, uso exclusivo, sistema, rodapé, `documentoBase` |
| `model.ts`, `modelModais.ts` | Tipos do modelo 57 (`CTe`, `Ide`, `ComplCTe`, `InfCTeNorm`, `InfDoc`, `DocAnt`…) e dos 6 modais |
| `cabecalho.ts` | `ide` (`toma3`/`toma4`), `compl` (fluxo, Entrega), `emit`, rem/exped/receb/dest, `vPrest`, `imp`, `pgtoVinc`, `infCteComp`; `XNOME_HOMOLOGACAO` |
| `carga.ts` | `infCTeNorm`: `infCarga`, `infDoc`, `docAnt`, `veicNovos`, `cobr`, `infCteSub`, `infGlobalizado`, `infServVinc` |
| `modais.ts` | `gerarInfModal`: `<infModal versaoModal="4.00">` com `rodo`, `aereo`, `aquav`, `ferrov`, `duto` ou `multimodal` |
| `gerar.ts` | `gerarCTe(cte): string`: XML sem assinatura; `tpCTe` 0 e 3 com `infCTeNorm`, 1 com `infCteComp` |
| `xsd.ts` | `validarCTe` (CT-e + XSD do modal, porque `infModal` é `any`) e `validarInfModal` |
| `avisos.ts` | `verificar(cte)`: CNPJ/CPF, município e chaves referenciadas; `indGlobalizado` 1 avisa a NT 2026.004 |
| `autorizar.ts` | `autorizar(cte \| xmlAssinado, cfg)`, `gerarAssinado`, `lerRetorno` (retCTe → cteProc). `CTeRecepcaoSinc`; `tpEmis` 7/8 ao SVC |
| `contingencia.ts` | `chaveContingenciaCTe` (tomador de `toma3`/`toma4` ou do Simplificado), `tomadorDoXML` |
| `epec.ts` | `gerarEPEC(xmlCTe, opcoes)` e `enviarEPEC(xmlCTe, cert, { xJust })`: evento 110113 tirado do CT-e com `tpEmis` 4 |
| `entrega.ts` | `comprovanteEntrega`, `insucessoEntrega` e os cancelamentos (110180, 110181, 110190, 110191), `hashEntrega` |
| `eventosEmitente.ts` | `registroMultimodal` (110160), `informacoesGTV` (110170), `vincularPagamento` e `cancelarVinculacaoPagamento` (110300, 110301) |
| `eventosTomador.ts` | `prestacaoEmDesacordo` e o cancelamento (610110, 610111), `apropriarCreditoPresumido` e o estorno (211110, 211111, ao `CTe_SVRS`) |
| `dacte.ts` | `gerarDACTE(xml, { logo?, cancelado?, sistema?, leiaute?, epecEnviado? })` (worker thread; `desenharDACTE` na atual) e `montarDados`: `cteProc`, `cteSimpProc` ou o CT-e; `tpCTe` 0, 1, 3, 5 e 6 |
| `dacteLayout.ts` | DACTE retrato A4 (`TfrmDACTeRLRetrato`): bandas dos modais, perigosos, fluxo, veículos novos, complementados, substituído; documentos originários em páginas de continuação (10 registros na 1ª, 58 nas outras) |
| `dacteA5.ts` | DACTE A5 em paisagem (`TfrmDACTeRLRetratoA5`), só o 57 normal, complementar e substituto; 3 registros de documentos por página, paginação própria |
| `index.ts` | Entrada `acbrjs/cte`: o 57, o Simplificado e a família |

### `cte/simp/` (CT-e Simplificado, `<CTeSimp>`)

| Arquivo | Função |
|---|---|
| `model.ts` | `CTeSimp`, `IdeSimp`, `TomaSimp`, `DetSimp`, `TotalSimp`… |
| `gerar.ts` | `gerarCTeSimp(cte): string`, reaproveitando os geradores do 57; IBS/CBS em cada `det` e em `total` |
| `xsd.ts` | `validarCTeSimp` (`cteSimp_v4.00.xsd` + XSD do modal) |
| `autorizar.ts` | `autorizarSimp`, `gerarAssinadoSimp`, `lerRetornoSimp` (retCTeSimp → cteSimpProc), `verificarSimp`. `CTeRecepcaoSimp` |

### `cte/os/` (CT-e OS, modelo 67)

| Parte | Arquivo | Função |
|---|---|---|
| 1 Base | `model.ts` | Tipos só do OS (`CTeOS`, `Ide`, `Compl`, `Toma`, `Imp`, `InfCTeNorm`, `RodoOS`…), com os comuns de `../tipos.ts`. Enums como uniões de strings |
| 2–3 XML | `gerar.ts` | `gerarCTeOS(cte): string` — o XML sem assinatura, na ordem do ACBr, com IBS/CBS; usa os grupos de `../grupos.ts` |
| 6 Serviço | `autorizar.ts` | `autorizar(cte \| xmlAssinado, cfg)` e `lerRetorno` (retCTeOS → cteOSProc); `gerarAssinado(cte, cert)` para a contingência. Seção `CTeOS_*`, `CTeRecepcaoOS`. O `tpEmis` 7/8 vai ao SVC |
| 6 Validação | `xsd.ts` | `validarCTeOS` (CT-e OS + rodoOS) |
| DACTE | `dacte.ts` | `gerarDACTE(xml, { logo?, cancelado?, sistema? })` → PDF numa worker thread, com as bandas comuns de `../dacteBase.ts`; `desenharDACTE` faz o mesmo na thread atual (é o que a thread roda); `montarDados` lê o XML e formata como o ACBr |
| DACTE | `dacteLayout.ts` | Bandas do `TfrmDACTeRLRetrato` (Fortes) em pdfmake, coordenadas em px do `.dfm`, com as primitivas de `comum/pdf.ts`; QR vetorial |
| 8 Acabamento | `avisos.ts` | `verificar(cte)` + validadores de CNPJ, CPF, município e chave |
| — | `index.ts` | Entrada `acbrjs/cteos`: os nomes de sempre do OS mais os serviços da família, a distribuição, o cadastro e o PDF de evento |

### `nfe/` (NF-e, modelo 55)

Plano, desvios do ACBr e notas emitidas em [`planos/nfe/PROGRESSO.md`](../planos/nfe/PROGRESSO.md).

| Arquivo | Função |
|---|---|
| `model.ts` | Tipos da NF-e 4.00. O ICMS é uma união por `tipo` (`'00'`, `'SN102'`…), não sai de `emit/CRT` |
| `gerar.ts` | `gerarNFe(nfe): string`, o XML sem assinatura, com IBS/CBS/IS; `chaveDoXML`. Não soma os itens: os totais vêm prontos |
| `xsd.ts` | `validarNFe(xml)` contra `nfe_v4.00.xsd` |
| `status.ts` | `statusServico(uf, tpAmb, cert, autorizador?)` |
| `autorizar.ts` | `autorizar(nfe \| xmlAssinado, cfg)`: `enviNFe` síncrono de 1 nota, no SVC com `tpEmis` 6/7; com 103, consulta o recibo enquanto vier 105. `lerRetorno` monta o `nfeProc` |
| `avisos.ts` | `verificar(nfe)`: CNPJ/CPF, município, chaves referenciadas e soma dos itens contra `ICMSTot/vProd`, sem bloquear o envio |
| `evento.ts` | `gerarEvento`, `enviarEvento`, `lerRetornoEvento`: a base de qualquer evento da NF-e |
| `consultar.ts` | `consultar(chave, tpAmb, cert, timeoutMs?, svc?)` e `lerConsulta`: `protNFe` e `procEventoNFe` da `retConsSitNFe` |
| `cancelar.ts` | `cancelar(pedido, cert)`: evento 110111 na UF da chave, ou no SVC com `svc: true` (também na CC-e) |
| `cce.ts` | `cartaCorrecao(pedido, cert)`: evento 110110, `xCorrecao` livre e `xCondUso` fixo |
| `inutilizar.ts` | `inutilizar(pedido, cert)`: `inutNFe` assinado em `infInut`; com 102, monta o `ProcInutNFe` |
| `epec.ts` | `enviarEPEC(xmlNFe, cert)`: evento 110140 no Ambiente Nacional, com os dados tirados da nota (`tpEmis` 4). `gerarEPEC` sem assinar |
| `manifestar.ts` | `manifestar(pedido, cert)`: manifestação do destinatário no Ambiente Nacional |
| `distribuicao.ts` | `distribuicaoDFe(pedido, cert)` e `lerDistribuicao`: importação por NSU |
| `danfe.ts` | `gerarDANFE(xml, { logo?, cancelada?, sistema?, leiaute?, epec? })` → PDF numa worker thread (`desenharDANFE` na thread atual), de `nfeProc` ou `NFe` sem protocolo; `montarDados` lê o XML e formata como o ACBr. `reforma` traz os dados do leiaute da reforma (`ACBrNFeDANFeRTC.pas`) |
| `danfeReforma.ts` | Padrão: bandas do `TfrlDANFeRLRetratoRTC` (Fortes), em Helvetica (Arial no `.dfm`). Mesma montagem de páginas do `danfeLayout.ts`, mais o rodapé em todas as páginas e a continuação dos dados adicionais sempre a partir da 2ª |
| `danfeLayout.ts` | `leiaute: 'padrao'`: bandas do `TfrlDANFeRLRetrato` (Fortes). Emitente, canhoto e dados adicionais vão no `background` (posição fixa); `FOLHA n/total` no `header`; o resto corre no conteúdo. `pageBreakBefore` tira da página 1 o bloco que invadiria os dados adicionais |
| `danfeEvento.ts` | `gerarPDFEvento(xmlEvento, { logo?, sistema?, nfe? })` → PDF do evento (`TfrlDANFeEventoRLRetrato`), dados e desenho no mesmo arquivo. `imprimir(xmlNFe, eventos, opcoes)`: o DANFE sem evento; senão, como o `ImprimirEVENTOPDF(AStream)` do ACBr, o primeiro da chave da nota ou, sem ele, o primeiro da lista sem a nota (`eventoDaNota`) |
| `index.ts` | Entrada `acbrjs/nfe` |

### `bpe/` (BP-e TM, modelo 63)

Plano, desvios do ACBr e BP-e emitidos em [`planos/bpetm/PROGRESSO.md`](../planos/bpetm/PROGRESSO.md).

| Arquivo | Função |
|---|---|
| `model.ts` | Tipos do BP-e TM 1.00 (`BPeTM`, `DetBPeTM`, `Det`…). ICMS é união por `tipo` (`ICMS00`, `ICMS20`, `ICMS45`, `ICMS90`, `ICMSSN`) |
| `gerar.ts` | `gerarBPeTM(bpe): string` e `chaveDoXML`. Não soma as viagens: os totais vêm prontos. `IBSCBSTot` é obrigatório se algum `det` tem `IBSCBS` |
| `xsd.ts` | `validarBPeTM(xml)` contra `bpeTM_v1.00.xsd` |
| `status.ts` | `statusServico(uf, tpAmb, cert)`, modelo `'BPe'` |
| `autorizar.ts` | `autorizarTM(bpe \| xmlAssinado, cfg)`: gera, assina `infBPe`, gzip + base64, sem lote. `lerRetorno` monta o `bpeTMProc`. `avisos` sempre vazio |
| `consultar.ts` | `consultar(chave, tpAmb, cert)` e `lerConsulta`: `protBPe` e `procEventoBPe` |
| `cancelar.ts` | `cancelar(pedido, cert)`: `eventoBPe` 110111, `nSeqEvento` com 2 dígitos no `Id`. Sem evento base: é o único evento |
| `dabpe.ts` | `gerarDABPeTM(xml, { logo?, municipios?, nomeLinha?, cancelamento?, cert? })` (`cert` para o `sign` do offline) → PDF numa worker thread (`desenharDABPeTM` na thread atual), layout próprio numa tabela de uma coluna. URL de consulta e QR do `.ini` (`BPe_<UF>`). `montarDados` lê o XML |
| `index.ts` | Entrada `acbrjs/bpe` |

### `nfse/` (NFS-e Padrão Nacional, DPS 1.01; 1.02 na produção restrita)

Plano, desvios do ACBr e NFS-e emitidas em [`planos/nfse/PROGRESSO.md`](../planos/nfse/PROGRESSO.md). REST + JSON pelo `comum/rest.ts`; sem `.ini`.

| Arquivo | Função |
|---|---|
| `servicos.ts` | `url('sefin' \| 'adn' \| 'consultaPublica', tpAmb)`: URLs fixas, da seção `[PadraoNacional]` do `.ini` do ACBr |
| `model.ts` | Tipos da DPS (`DPS`, `Prestador`, `Pessoa`, `Valores`, `IBSCBS`…). `IBSCBS` achatado: cada leiaute põe os campos num lugar |
| `gerar.ts` | `gerarDPS(dps): string` e `idDPS`. O `tpAmb` escolhe o leiaute: 2 = NT 009 (produção restrita), 1 = anterior |
| `xsd.ts` | `validarDPS(xml, tpAmb)` e `validarEvento(xml, tpAmb)`, com o XSD da pasta do ambiente |
| `emitir.ts` | `emitir(dps, cfg)`: gera, assina `infDPS`, põe a declaração UTF-8, `POST /nfse`. `lerRetorno` lê o JSON; `descompactar`, `campo`, `texto` e `mensagens` servem às outras leituras |
| `consultar.ts` | `consultar(chave, cfg)`, `consultarDPS(id \| DPS, cfg)`, `consultarEventos(chave, tipo, cfg)` |
| `cancelar.ts` | `cancelar(pedido, cfg)`: `pedRegEvento` 101101 assinado em `infPedReg`. `gerarPedidoCancelamento`, `lerRetornoEvento` |
| `distribuicao.ts` | `distribuicaoDFe({ nsu, cnpjConsulta? }, cfg)` na ADN e `lerDistribuicao` |
| `danfse.ts` | `gerarDANFSe(xml, { cancelada?, substituida?, municipios? })` → PDF numa worker thread (`desenharDANFSe` na thread atual). Porta do FPDF do ACBr (NT 008), uma página A4 |
| `index.ts` | Entrada `acbrjs/nfse` |

### `mdfe/` (MDF-e, modelo 58, layout 3.00)

Plano, desvios do ACBr e MDF-e emitidos em [`planos/mdfe/PROGRESSO.md`](../planos/mdfe/PROGRESSO.md). Importa só de `comum/`, nunca de `cte/`, `nfe/` ou outro documento (a regra 17 do `CLAUDE.md` raiz).

| Arquivo | Função |
|---|---|
| `model.ts`, `modelModais.ts` | Tipos do MDF-e (`MDFe`, `Ide`, `Emit`, `InfDoc`, `InfMunDescarga`, `InfCTe`, `InfNFe`, `Seg`, `ProdPred`, `Tot`…) e dos 4 modais (`Rodo`, `InfPag`, `Aereo`, `Aquav`, `Ferrov`; `InfModal` é a união) |
| `grupos.ts` | Helpers de tag copiados do CT-e (`V2`, `OB`, `OB2`, `OB4`, `digitos`, `doc`…), para não importar de lá |
| `cabecalho.ts`, `documentos.ts`, `corpo.ts` | `ide`/`emit`; `infDoc` (`infCTe` com `tpEmit` 1, `infNFe` com 2 e 3, `infMDFeTransp` no aquaviário); `seg` até `infRespTec` |
| `modais.ts` | `gerarInfModal(m, uf?)` (`<infModal versaoModal="3.00">`) e `gerarInfPag`, que o `rodo` e os eventos de pagamento compartilham |
| `gerar.ts` | `gerarMDFe(mdfe): string`: XML sem assinatura; chave, `Id` e `cDV` sempre recalculados; sem `cMDF`, sorteia |
| `xsd.ts` | `validarMDFe` (MDF-e + XSD do modal) e `validarEventoMDFe` (envelope + `detEvento` pelo `tpEvento`) |
| `soap.ts` | `cabecalhoSoap(cUF, versao = '3.00')`: o conteúdo de `Chamada.cabecalho`, que todo serviço do MDF-e manda |
| `qrcode.ts` | `chaveDoXML`, `urlQRCode`, `adicionarQRCode(xml, cert?)`: com `tpEmis` 2, o `sign` exige o `cert` |
| `status.ts`, `consultar.ts` | `statusServico(uf, tpAmb, cert)` (sem `autorizador`: não há SVC), `consultar(chave, tpAmb, cert)` e `lerConsulta` |
| `avisos.ts` | `verificar(mdfe)`: as regras de negócio do ACBr (226, 247, 458, 540, 541, 638, 639, 666, 897) como avisos, mais CNPJ, CPF, município e chave |
| `autorizar.ts` | `autorizar(mdfe \| xmlAssinado, cfg)`, `gerarAssinado`, `lerRetorno` (retMDFe → mdfeProc). Síncrono, gzip + base64 (até 2048 KB); só o cStat 100 autoriza |
| `evento.ts` | `gerarEvento`, `enviarEvento`, `lerRetornoEvento`, `textoEvento`, `protocolo`: a base dos eventos; sucesso só 135 e 136; `nSeqEvento` de 1 a 99 |
| `eventos.ts` | `cancelar` (110111), `encerrar` (110112), `incluirCondutor` (110114), `incluirDFe` (110115), `pagamentoOperacao` (110116), `confirmarServico` (110117), `alterarPagamento` (110118), e os `gerarEvento…` de cada um |
| `naoEncerrados.ts` | `consultarNaoEncerrados({ uf, tpAmb, CNPJ \| CPF }, cert)`, `gerarConsNaoEnc`, `lerNaoEncerrados` (cStat 111 há, 112 não há) |
| `distribuicao.ts` | `distribuicaoDFe(pedido, cert)` por `ultNSU` ou `nsu` (sem consulta por chave), `gerarDistribuicaoMDFe`, `lerDistribuicaoMDFe`: `procMDFe` e `procEventoMDFe` com resumo |
| `damdfe.ts`, `damdfeLayout.ts` | `gerarDAMDFE(xml, { logo?, cancelado?, encerrado?, sistema? })` (worker thread; `desenharDAMDFE` na atual): retrato A4 dos 4 modais, documentos em páginas de continuação. `montarDados` lê o XML; o layout traz as bandas do `TfrmDAMDFeRLRetrato` em px do `.dfm` |
| `pdfEvento.ts` | `gerarPDFEvento(xmlEvento, { sistema?, mdfe? })` (`desenharPDFEvento` na atual): os 7 eventos |
| `index.ts` | Entrada `acbrjs/mdfe` |

Serviços do MDF-e, versão `'3.00'` em `urlServico` (a distribuição, `'1.00'`), modelo `'MDFe'`. Todos levam o header `mdfeCabecMsg` com `cUF` e `versaoDados`, e todas as UF redirecionam para `MDFe_SVRS_*`:

| Serviço | Chave no `.ini` | `servico` (namespace) | `acao` | Corpo |
|---|---|---|---|---|
| Status | `MDFeStatusServico` | `MDFeStatusServico` | `mdfeStatusServicoMDF` | `consStatServMDFe` |
| Autorização | `MDFeRecepcaoSinc` | `MDFeRecepcaoSinc` | `mdfeRecepcao` | `<MDFe>` em gzip + base64; resposta `retMDFe` |
| Consulta | `MDFeConsultaProtocolo` | `MDFeConsulta` | `mdfeConsultaMDF` | `consSitMDFe` |
| Evento | `RecepcaoEvento` | `MDFeRecepcaoEvento` | `mdfeRecepcaoEvento` | `eventoMDFe` assinado, sem compactar |
| Não encerrados | `MDFeConsNaoEnc` | `MDFeConsNaoEnc` | `mdfeConsNaoEnc` | `consMDFeNaoEnc` |
| Distribuição | `MDFeDistDFeInt` | `MDFeDistribuicaoDFe` | `mdfeDistDFeInteresse` | `distDFeInt` 1.00 (UF pedida, que cai no SVRS) |

### Raiz de `src/`

| Arquivo | Função |
|---|---|
| `index.ts` | Entrada `acbrjs`: só o comum (`lerCertificado`, `assinar`, `validarXSD`, `ErroDFe`/`ErroCTe`, `lerTag`, `UF`, `dataHoraUF`, `ufDoCodigo`, `codigoDaUF`). Documento **não** entra aqui: só no próprio subcaminho (`acbrjs/cteos`, `acbrjs/nfe`, `acbrjs/mdfe`…), porque `autorizar`, `consultar`… se repetem |
| `servidor.ts` | API HTTP (`npm start`). CT-e OS, de `cte/os/index.ts`: `POST /status`, `/autorizar`, `/consultar`, `/cancelar`, com PFX em base64 e senha no corpo, e `/dacte` (sem certificado); produção só com `CTEOS_PRODUCAO=1`; chave que não seja de modelo 67 volta 422. CT-e 57, de `cte/index.ts`: `/cte/status`, `/cte/autorizar`, `/cte/consultar`, `/cte/cancelar` e `/cte/dacte` (com `leiaute`), trava `CTE_PRODUCAO`, só chave de modelo 57. MDF-e, de `mdfe/index.ts`: `/mdfe/status`, `/mdfe/autorizar`, `/mdfe/consultar`, `/mdfe/cancelar`, `/mdfe/encerrar`, `/mdfe/nao-encerrados` e `/mdfe/damdfe` (sem certificado), trava `MDFE_PRODUCAO`, só chave de modelo 58. O `tpAmb` da trava vem de `dados.tpAmb`; só `/autorizar` olha o documento (`mdfe` nas `/mdfe/*`, `cte` nas outras) |
| `pdfmake.d.ts` | Tipos mínimos do pdfmake |

Dependências entre módulos (setas = "importa"):

```
cte/os/autorizar ─▶ cte/os/gerar ─▶ cte/grupos ─▶ comum/xml ─▶ comum/util
    ├─▶ comum/assinar ─▶ xml-crypto
    ├─▶ cte/qrcode ─▶ comum/servicos ─▶ data/*.ini
    ├─▶ comum/soap (https, tls)
    ├─▶ cte/os/xsd ─▶ comum/xsd ─▶ xmllint-wasm, schemas/<doc>/
    └─▶ cte/os/avisos ─▶ comum/util
cte/cancelar, cte/cce ─▶ cte/evento ─▶ comum/assinar, servicos, soap      cte/consultar, cte/status ─▶ comum/servicos, soap
comum/certificado ─▶ node-forge                    todos ─▶ comum/erros
```

## Novo documento (ex.: NF-e)

1. Pasta `src/<doc>/` com `index.ts`; subcaminho em `package.json` `exports` (`./<doc>`).
2. XSD em `schemas/<doc>/`; `.ini` em `data/` e os modelos dele em `ARQUIVO` (`comum/servicos.ts`).
3. `chamar({ doc: '<doc>', … })`; `Doc` em `comum/soap.ts` já aceita `'cte'`, `'nfe'`, `'bpe'` e `'mdfe'`; serviço com header SOAP passa `cabecalho` em `chamar` (o MDF-e).
4. Precisou mudar algo em `comum/`? Mantenha os testes do CT-e verdes; nada de nome de documento lá dentro.

---

## Geração do XML (`model.ts`, `util.ts`, `xml.ts`, `gerar.ts`)

### Como funciona

`gerarCTeOS` recebe o objeto `CTeOS` e devolve **uma string**, sem declaração `<?xml?>`, sem espaços entre tags, sem `infCTeSupl` e sem `Signature`. Cada grupo do XSD tem uma função (`gerarIde`, `gerarToma`, `gerarICMS`, `gerarImp`, `gerarIBSCBS`, `gerarRodoOS`, `gerarInfCTeNorm`), e a raiz é montada no fim de `gerarCTeOS`.

1. `cCT = ide.cCT || gerarCodigo(nCT)`; a chave sai de `gerarChave` com o modelo fixo 67.
2. `infCte` recebe `versao="4.00"` e `Id="CTe<chave>"`, nessa ordem de atributos (igual ao XML do ACBr).
3. Cada valor passa por `tag(nome, valor, opções)`:
   - texto: `limparTexto` (tira acento, troca não-ASCII por espaço, junta espaços) e depois `esc`;
   - `number` com `casas`: `dec` (arredondamento com `Number.EPSILON`);
   - opcional vazio ou `0` some; obrigatório vazio lança `ErroDFe('validacao')`.
4. `grupo(nome, filhos, attrs)` junta os filhos não vazios; sem filhos, devolve `''`. Isso dispensa `if` para grupos opcionais.

### Padrões locais

- **Constantes de opção** em `cte/grupos.ts`: `OB` (obrigatório), `V2` (2 casas, opcional), `OB2`, `OB4`. Use-as em vez de objetos literais.
- **`digitos()` e `alfanum()`** limpam CNPJ/CPF/IE/fone/CEP antes da tag. CNPJ aceita letras (CNPJ alfanumérico); IE `ISENTO` passa como está (`ie()`).
- **Grupo condicional** por `cond && grupo(...)`: o `false` é filtrado por `grupo`.
- **Listas** por spread de `.map(...)` dentro dos filhos do grupo pai.
- **Regras de negócio portadas do ACBr** ficam no próprio gerador, com comentário curto: `ICMSUFFim` zerado automático, `vINSS` obrigatório, `infFretamento` só com `tpServ` 6, `infModal` só com modal 01 e `tpServ` ≠ 7, `refCTeCanc` só com `tpServ` 7, `gIBSCBS` só com CST 000/200/222, `vTotDFe` obrigatório com `IBSCBS`.

### Pontos de atenção

- **Datas:** `dhEmi`, `dhViagem` e `dhEvento` são `Date` (instante) e saem no fuso da UF via `dataHoraUF`. Datas sem hora (`dEmi`, `dVenc`) são `string` `AAAA-MM-DD`. Sem horário de verão (extinto em 2019).
- **`tag()` trata `0` como vazio em opcional.** Para mandar `0.00` num campo opcional, ele precisa ser obrigatório naquele contexto (ver `vINSS` com `exigeINSS`).
- **`limparTexto` em tudo**, inclusive e-mail e chave. Não use `tag()` para conteúdo que precise de caractere fora do ASCII visível.
- **`IEST` é emitida** se informada (o XSD do OS aceita); o ACBr nunca a emite no OS.
- **Campos fora do modelo não saem.** O que o XSD tem e o modelo não tem (CSRT, `fluxo`) foi deixado de fora de propósito; ver `PROGRESSO.md` §Desvios.

### Como modificar com segurança

**Antes**

- [ ] Achou a posição exata da tag em `TCTeOS` (`schemas/cte/cteTiposBasico_v4.00.xsd`) e em `ACBrCTe.XmlWriter.pas` (caminho no `PLANO.md`)?
- [ ] O campo novo é opcional no XSD? Então é opcional no `model.ts` (`?`).
- [ ] Valor numérico: quantas casas o tipo do XSD pede (`TDec_1302`, `TDec_1104`, `TDec_0302_04RTC`…)?

**Depois**

- [ ] `npm test`: "gera o mesmo XML do ACBr" e os testes de XSD verdes.
- [ ] Um teste novo que passe pelo grupo alterado e valide no XSD (`validar(comAssinatura(xml), 'cte/cteOS_v4.00.xsd')`).
- [ ] Diferença de comportamento em relação ao ACBr registrada em `PROGRESSO.md` §Desvios.

---

## Certificado, assinatura e QR Code (`certificado.ts`, `assinar.ts`, `qrcode.ts`)

### Como funciona

- `lerCertificado` abre o PFX com `node-forge`, pega a chave privada (`pkcs8ShroudedKeyBag` ou `keyBag`) e escolhe, entre os certificados do arquivo, **o que casa com a chave** (o PFX pode trazer a cadeia). Recusa vencido ou ainda não válido.
- `assinar(xml, elemento, cert)` usa `xml-crypto` com RSA-SHA1, digest SHA-1, C14N inclusivo `http://www.w3.org/TR/2001/REC-xml-c14n-20010315` e as transformações `enveloped-signature` + C14N. A referência é `#<Id do elemento>`. A `Signature` sai **sem prefixo**, como último filho da raiz, com só o certificado do titular em `X509Data`.
- `adicionarQRCode` tira a chave do `Id` e o `tpAmb` do XML, monta a URL (`urlQRCode`) e insere `<infCTeSupl><qrCodCTe><![CDATA[…]]></qrCodCTe></infCTeSupl>` logo antes de `<Signature`.

### Pontos de atenção

- **O elemento assinado é achado por `local-name()`**: `infCte` no CT-e, `infEvento` no evento. Se houver dois elementos com esse nome, o primeiro é assinado.
- **A URL do QR Code vem da seção `CTe_<UF>_<P|H>`**, não da `CTeOS_*`. Se a URL do `.ini` já tem `?`, os parâmetros são concatenados direto (igual ao ACBr).
- **SHA-1 é exigência do layout**, não descuido. Não "modernize" para SHA-256.
- O `DigestValue` local bateu com o `digVal` devolvido pela SEFAZ na emissão real.

### Como modificar com segurança

- [ ] Qualquer mudança aqui roda `test/cteos/assinar.test.ts` inteiro: verificação pelo `xml-crypto`, `DigestValue` recalculado à parte, estrutura idêntica ao XML do ACBr.
- [ ] Teste com o certificado real (`CTEOS_PFX` + `CTEOS_PFX_SENHA`) antes de concluir.

---

## Endereços e transporte SOAP (`servicos.ts`, `soap.ts`)

### Como funciona

- `servicos.ts` lê o `.ini` uma vez (cache em memória), em `latin1`, com **nomes de chave em minúsculas** (o INI do Delphi ignora maiúsculas). Em chave repetida vale a primeira.
- `procurar` parte da seção `<modelo>_<UF>_<P|H>`; se não acha o que precisa, segue `Usar=` e lança erro em ciclo.
- `urlServico(modelo, uf, tpAmb, servico, versao = '4.00')` procura `<servico>_<versao>` na seção `<modelo>_*` (a família CT-e passa `'CTe'` em status, consulta e evento; a autorização do OS, `'CTeOS'`). Sem a versão exata, usa a maior que não passe da pedida (como `LerServicoChaveDeParams` do ACBr).
- `chamar({ doc, url, servico, acao, corpo, cert, timeoutMs, prefixo })`:
  - envelope SOAP 1.2 sem header, corpo em `<cteDadosMsg>` ou `<nfeDadosMsg>`, com `xmlns="http://www.portalfiscal.inf.br/<doc>/wsdl/<servico>"`, e `SOAPAction` no mesmo namespace;
  - cabeçalhos `Content-Type: application/soap+xml; charset=utf-8` e `SOAPAction` separado;
  - mTLS com a chave e o certificado em PEM; confia nas CAs do Node (`default`, que inclui `NODE_EXTRA_CA_CERTS`), nas do sistema, na ICP-Brasil v10 de `data/icp-brasil-v10.pem` **e** na intermediária SERPRO AR46 de `data/serpro-ar46-ov-tls-ca-2025.pem` (a homologação do Ambiente Nacional não a manda), sem configurar nada em Linux;
  - devolve o conteúdo de `<acaoResult>`; HTTP ≠ 200, timeout (30 s) e falha de rede viram `ErroDFe`.

| Serviço | Chave no `.ini` | `servico` (namespace) | `acao` | Corpo |
|---|---|---|---|---|
| Status | `CTeStatusServico` | `CTeStatusServicoV4` | `cteStatusServicoCT` | `consStatServCTe` |
| Autorização | `CTeRecepcaoOS` | `CTeRecepcaoOSV4` | `cteRecepcaoOS` | CT-e OS em gzip + base64 |
| Consulta | `CTeConsultaProtocolo` | `CTeConsultaV4` | `cteConsultaCT` | `consSitCTe` |
| Evento | `RecepcaoEvento` | `CTeRecepcaoEventoV4` | `cteRecepcaoEvento` | `eventoCTe` assinado, sem compactar |

### Pontos de atenção

- **Novo serviço:** precisa dos quatro dados da tabela acima. O nome no `.ini` não é o mesmo do namespace.
- **MT no evento:** prefixo `soap:` em vez de `soap12:`, mesmo namespace (`prefixo` em `chamar`).
- **Distribuição DF-e da NF-e:** `embrulhar: true` põe `<nfeDadosMsg>` dentro de `<nfeDistDFeInteresse xmlns="…">`.
- **Um `Agent` novo por chamada**: sem reaproveitamento de conexão. Suficiente para o volume atual.
- **No máximo 5 chamadas por certificado** (`ENVIOS_POR_CERTIFICADO`, `comVagaDoCertificado`); as outras esperam na memória, sem teto. A SEFAZ de MG homologação atende ~5,5 CT-e/s por emitente; sem o limite, a fila ia para o lado dela e as respostas passavam de 30 s. O `timeoutMs` só conta depois de sair da fila, então o tempo total de `autorizar` pode passar dele. O número de 5 veio de MG homologação; produção não foi medida.
- **Status testado em homologação** em SP, RS (SVRS), MG, PR, MT e MS: todos 107.
- **Resposta da NF-e 4.00** vem em `<nfeResultMsg>`, não em `<acaoResult>`. `extrairResultado` aceita os dois.

| Serviço da NF-e | Chave no `.ini` | `servico` (namespace) | `acao` |
|---|---|---|---|
| Status | `NfeStatusServico` | `NFeStatusServico4` | `nfeStatusServicoNF` |
| Autorização | `NfeAutorizacao` | `NFeAutorizacao4` | `nfeAutorizacaoLote` |
| Recibo | `NFeRetAutorizacao` | `NFeRetAutorizacao4` | `nfeRetAutorizacaoLote` |
| Consulta | `NfeConsultaProtocolo` | `NFeConsultaProtocolo4` | `nfeConsultaNF` |
| Evento | `RecepcaoEvento` (UF da chave; `AN` na manifestação) | `NFeRecepcaoEvento4` | `nfeRecepcaoEvento` |
| Inutilização | `NfeInutilizacao` | `NFeInutilizacao4` | `nfeInutilizacaoNF` |
| Distribuição | `NFeDistribuicaoDFe` (`AN`, versão 1.01) | `NFeDistribuicaoDFe` | `nfeDistDFeInteresse` (com `embrulhar`) |

CT-e modelo 57 (status, consulta e evento iguais aos da tabela do OS acima):

| Serviço do CT-e 57 | Chave no `.ini` | `servico` (namespace) | `acao` | Corpo |
|---|---|---|---|---|
| Autorização | `CTeRecepcaoSinc` (`CTe_<UF>`) | `CTeRecepcaoSincV4` | `cteRecepcao` | `<CTe>` em gzip + base64; resposta `retCTe` |
| Autorização do Simplificado | `CTeRecepcaoSimp` | `CTeRecepcaoSimpV4` | `cteRecepcaoSimp` | `<CTeSimp>` em gzip + base64; resposta `retCTeSimp` |
| Evento EPEC | `RecepcaoEventoAN` (UF da chave) | `CTeRecepcaoEventoV4` | `cteRecepcaoEvento` | `eventoCTe` 110113 |
| Crédito presumido | `RecepcaoEvento` de `CTe_SVRS` | `CTeRecepcaoEventoV4` | `cteRecepcaoEvento` | `eventoCTe` 211110, 211111 |
| Distribuição | `CTeDistribuicaoDFe` (`CTe_AN`, versão 1.00) | `CTeDistribuicaoDFe` | `cteDistDFeInteresse` (com `embrulhar`) | `distDFeInt` 1.00 |
| Cadastro | `CTeConsultaCadastro` (versão 3.00) | `CadConsultaCadastro4` (namespace da NF-e) | `consultaCadastro` | `ConsCad` 2.00 em `<nfeDadosMsg>` |

BP-e TM, versão `'1.00'` em `urlServico`, sem header SOAP. A resposta da autorização vem em `<bpeResultTMMsg>`.

| Serviço do BP-e | Chave no `.ini` | `servico` (namespace) | `acao` | Corpo |
|---|---|---|---|---|
| Status | `BPeStatusServico` (modelo `'BPe'`) | `BPeStatusServico` | `bpeStatusServicoBP` | `consStatServBPe` |
| Autorização TM | `BPeRecepcaoTM` | `BPeRecepcaoTM` | `bpeRecepcaoTM` | BP-e TM em gzip + base64 |
| Consulta | `BPeConsultaProtocolo` | `BPeConsulta` | `bpeConsultaBP` | `consSitBPe` |
| Evento | `BPeRecepcaoEvento` | `BPeRecepcaoEvento` | `bpeRecepcaoEvento` | `eventoBPe` assinado, sem lote |

---

## Serviços (`status.ts`, `autorizar.ts`, `consultar.ts`, `cancelar.ts`)

### Como funciona

| Função | Sucesso | Retorno principal |
|---|---|---|
| `statusServico(uf, tpAmb, cert)` | `emOperacao` = cStat 107 | `cStat`, `xMotivo`, `tMed`, `dhRecbto`, `xObs`, `xml` |
| `autorizar(cte, { cert, validarXSD?, timeoutMs?, antesDeEnviar? })` | `autorizado` = cStat 100 ou 150 **no protocolo** | `chave`, `nProt`, `xmlAssinado`, `xmlProc` (cteOSProc), `xmlRetorno`, `avisos` |
| `consultar(chave, tpAmb, cert)` | cStat 100, 101 (cancelado), 110 (denegado) | `nProt`, `protCTe`, `eventos[]` (procEventoCTe), `xml` |
| `cancelar({ chave, nProt, xJust, tpAmb, nSeqEvento?, dhEvento? }, cert)` | `sucesso` = cStat 134, 135 ou 136 | `nProt` do evento, `xmlProc` (procEventoCTe), `xmlEvento`, `xmlRetorno` |

- **`autorizar`**: gera → assina → QR Code → (XSD) → gzip + base64 (limite de 500 KB no base64) → `antesDeEnviar(xml)` → envia → `lerRetorno`. O gancho serve para gravar o XML exato antes que ele possa chegar à SEFAZ (útil para recuperar o 204). O `cStat` devolvido é o do `protCTe` quando existe; senão, o do lote.
- **`cteOSProc` / `procEventoCTe`** são montados por concatenação de texto: o XML assinado + o `protCTe`/`retEventoCTe` **exatamente como vieram**. Não reparse nem reformate.
- **`cancelar`**: CNPJ e `cOrgao` vêm da chave; `Id="ID110111<chave><nSeqEvento com 3 dígitos>"`; `xJust` é limpa e deve ter de 15 a 255 caracteres.
- As funções `ler*` (`lerRetorno`, `lerConsulta`, `lerRetornoEvento`) são puras e testáveis sem rede.

### Pontos de atenção

- **Rejeição não lança.** Confira `autorizado` / `sucesso` sempre.
- **`lerTag` pega a primeira ocorrência.** Em `retCTeOS` o `cStat` do lote vem antes do do protocolo; por isso `lerRetorno` recorta o `protCTe` primeiro.
- **Sem comparação de `digVal`**: o ACBr pode lançar erro se diferir; aqui não, para não perder o `nProt` de um CT-e já autorizado.
- **Rejeições de negócio vistas em MG homologação** (757, 839, 837, 310): ver o guia de diagnóstico no [`CLAUDE.md raiz`](../CLAUDE.md).

### Como modificar com segurança

- [ ] Mudou a leitura de retorno? Os testes offline de `test/cteos/autorizar.test.ts` e `test/cteos/evento.test.ts` montam `retCTeOS`/`retEventoCTe` de exemplo e validam o documento final no XSD de `proc*`.
- [ ] Mudou o envio? Rode o status real (`CTEOS_PFX` + `CTEOS_PFX_SENHA`). Emissão e cancelamento reais só com autorização e **série 888**.

---

## Validação, erros e avisos (`xsd.ts`, `erros.ts`, `avisos.ts`)

- **`validarXSD(xml, '<pasta>/<arquivo>.xsd')`** carrega os XSD da pasta do documento uma vez e devolve a lista de erros do xmllint (vazia = válido). **`validarCTeOS`** valida o CT-e OS e, à parte, o `<rodoOS>` contra `cteModalRodoviarioOS_v4.00.xsd`, porque o XSD principal o trata como `any`. O XSD exige `Signature`: só valide XML assinado.
- **`ErroDFe`** (`tipo`: `certificado`, `validacao`, `tempo`, `conexao`, `sefaz`). Erro de TLS com raiz ou intermediária ausente (`UNABLE_TO_GET_ISSUER_CERT_LOCALLY`, `UNABLE_TO_VERIFY_LEAF_SIGNATURE`) ganha a dica de `NODE_EXTRA_CA_CERTS`. O erro original vai em `cause`.
- **`verificar(cte)`** devolve `avisos` sem bloquear: CNPJ/CPF (emitente, tomador, proprietário, `autXML`, responsável técnico), códigos IBGE de município (com as exceções do ACBr) e chaves referenciadas (dígito, UF, mês, CNPJ/CPF). **Não confere IE.** Tomador com `UF: 'EX'` é pulado.

## Onde sou referenciado

- `src/index.ts` define o que é público. Funções fora dele (`tag`, `chamar`, `urlServico`…) são internas, mas os testes as importam direto.
- Os testes importam os módulos por caminho relativo: `test/cteos/` de `../../src/cte/os/<arquivo>.ts` ou `../../src/cte/<arquivo>.ts`; `test/*.test.ts` de `../src/comum/<arquivo>.ts`.
- `README.md` mostra o uso do OS por `acbrjs/cteos`, do 57 por `acbrjs/cte` e do comum por `acbrjs`; as camadas de regras importam de lá (o `dist/`).

## Como modificar com segurança (geral)

### Antes de alterar

- [ ] A mudança cria sintaxe não apagável (`enum`, `namespace`, parameter property)? O Node não roda. Use união de strings e campo declarado.
- [ ] Novo `throw`? Use `ErroDFe` com o `tipo` certo.
- [ ] Mudança que afeta o XML enviado: existe um equivalente no ACBr? Leia antes o trecho correspondente (caminhos no `PLANO.md`).

### Depois de alterar

- [ ] `npm run typecheck` limpo.
- [ ] `npm test` verde (396 testes sem rede e 37 pulados em 2026-12-17).
- [ ] Mudou a API pública? Atualize `src/index.ts` ou `src/<doc>/index.ts` e o exemplo do `README.md` (ele deve continuar passando no `tsc`).
- [ ] Registre o que mudou e os desvios em `PROGRESSO.md`.
