# Changelog

Mudanças do pacote `acbrjs` por versão. Quebras de compatibilidade vêm primeiro, com o que fazer para migrar. Até a 1.0.0, o histórico está só no `git log`.

## [3.1.0] - 2026-12-24

Entra o MDF-e (modelo 58, layout 3.00), em `acbrjs/mdfe`.

### ⚠️ Quebras

Nenhuma na API: `acbrjs`, `acbrjs/cte`, `acbrjs/cteos`, `acbrjs/nfe`, `acbrjs/bpe` e `acbrjs/nfse` mantêm os mesmos nomes e assinaturas. Há duas mudanças de comportamento, descritas em Correções: a trava de produção do servidor HTTP e o `gerarPDFEvento` da NF-e, do CT-e e do CT-e OS, que passa a recusar o documento de outra chave.

### 🚀 Novidades

- MDF-e em `acbrjs/mdfe`: `gerarMDFe`, `validarMDFe` (MDF-e e XSD do modal), `verificar` e `autorizar` (`MDFeRecepcaoSinc`, devolve o `mdfeProc`; aceita o XML já assinado). Transportadora, carga própria e CT-e globalizado (`tpEmit` 1, 2 e 3) e os 4 modais: rodoviário, aéreo, aquaviário e ferroviário. Contingência offline (`tpEmis` 2), com `gerarAssinado` e o `sign` no QR Code.
- `statusServico` e `consultar` do MDF-e, e os 7 eventos do contribuinte: `cancelar`, `encerrar`, `incluirCondutor`, `incluirDFe`, `pagamentoOperacao`, `confirmarServico` e `alterarPagamento` (cada um com o seu `gerarEvento…`).
- `consultarNaoEncerrados` (os MDF-e abertos do CNPJ ou CPF) e `distribuicaoDFe` do MDF-e, por último NSU e por NSU.
- `gerarDAMDFE`: DAMDFE retrato A4 dos 4 modais, com a relação de documentos em páginas de continuação. `gerarPDFEvento`: PDF dos 7 eventos.
- Servidor HTTP: rotas `/mdfe/status`, `/mdfe/autorizar`, `/mdfe/consultar`, `/mdfe/cancelar`, `/mdfe/encerrar`, `/mdfe/nao-encerrados` e `/mdfe/damdfe`, com a trava `MDFE_PRODUCAO`. `/mdfe/consultar`, `/mdfe/cancelar` e `/mdfe/encerrar` recusam com 422 a chave que não seja de modelo 58.

### 🐛 Correções

- Servidor HTTP: nas rotas que não são de autorização, um campo `cte` mandado junto no JSON deixa de decidir a trava de produção; vale só o `tpAmb` do pedido. Antes, `cte` (objeto ou XML) em `/consultar`, `/cancelar`, `/status` e nas rotas `/cte/*` trocava o `tpAmb` avaliado pela trava, e um `cte` de homologação podia liberar um `tpAmb: '1'` do corpo. Quem mandava `cte` fora de `/autorizar` e `/cte/autorizar` e dependia disso: mande o `tpAmb` certo no corpo (as rotas de autorização seguem usando o do documento).
- CT-e (57), CT-e Simplificado e CT-e OS: `autorizar` e `autorizarSimp` com um `cMun` numérico (como chega num JSON) enviavam o documento e depois lançavam `TypeError`, perdendo o resultado de um CT-e possivelmente autorizado. Agora os avisos são calculados antes do envio e o número é aceito. Os avisos dos casos normais não mudam. A NF-e também passa a aceitar o `cMun` numérico: antes, `autorizar` lançava `TypeError` antes do envio, sem perda de autorização.
- `gerarPDFEvento` da NF-e, do CT-e e do CT-e OS: passar em `nfe` ou `cte` um documento que não é o do evento (chave diferente do `chNFe`/`chCTe`) gerava um PDF misturando dois documentos; agora lança `ErroDFe` de validação. Se o seu código passa o documento errado, ele passa a receber esse erro. `imprimir` continua como antes.
- DANFE, PDF de evento da NF-e e DANFSe: texto de uma palavra só e muito longa (5.000 caracteres sem espaço no complemento, por exemplo) levava quase 20 s para quebrar em linhas; agora sai em milissegundos, com as mesmas linhas de antes.
- Servidor HTTP: uma requisição com URL malformada (como `GET //` crua) derrubava o processo; agora volta 400 com `{ tipo: 'validacao', erro }` e o servidor continua respondendo.
- `lerTag`: ler uma tag num XML hostil de 200 KB levava segundos, travando o processo; agora leva milissegundos, com o mesmo resultado em XML válido.

## [3.0.0] - 2026-12-18

Entra o CT-e de cargas (modelo 57), em `acbrjs/cte`. O CT-e OS ganha subcaminho próprio, `acbrjs/cteos`.

### ⚠️ Quebras

Para migrar o CT-e OS:

1. Troque nos imports do OS `from 'acbrjs'` e `from 'acbrjs/cte'` por `from 'acbrjs/cteos'`. Os nomes são os mesmos (`gerarCTeOS`, `autorizar`, `consultar`, `cancelar`, `cartaCorrecao`, `statusServico`, `gerarDACTE`, `validarCTeOS`, `verificar`…), e os tipos também (`CTeOS`, `Autorizacao`, `ConfigEnvio`…). O `tsc` aponta cada import esquecido, porque `CTeOS` e o `CTe` do modelo 57 são tipos diferentes.
2. O comum continua em `acbrjs`: `lerCertificado`, `assinar`, `validarXSD`, `ErroDFe`/`ErroCTe`, `lerTag`, `UF`, `dataHoraUF`, `ufDoCodigo`, `codigoDaUF`. A raiz deixa de exportar qualquer função de CT-e.
3. `acbrjs/cte` passa a ser o modelo 57: `autorizar`, `gerarAssinado`, `verificar` e `gerarDACTE` de lá recebem um `CTe` (modelo 57), não um `CTeOS`.
4. Servidor HTTP: a trava de produção das rotas do OS passa de `CTE_PRODUCAO` para `CTEOS_PRODUCAO`. Renomeie a variável no ambiente do servidor. `CTE_PRODUCAO` agora libera só as rotas `/cte/*`, do modelo 57.
5. Servidor HTTP: `/consultar` e `/cancelar` recusam com 422 a chave que não seja de CT-e OS (modelo 67).

Para quem roda os testes reais deste repositório: cada documento lê só as próprias variáveis, sem recuo para as de outro. As do OS passam de `CTE_*` para `CTEOS_*` (`CTEOS_PFX`, `CTEOS_PFX_SENHA`, `CTEOS_UF`, `CTEOS_IE`, `CTEOS_CMUN`, `CTEOS_XMUN`, `CTEOS_EMITIR`, `CTEOS_CANCELAR`, `CTEOS_CHAVE`, `CTEOS_NPROT`, `CTEOS_CONTINGENCIA`); `CTE_*` passa a ser do modelo 57; a NF-e ganha `NFE_PFX` e `NFE_PFX_SENHA`; o BP-e deixa de recuar para `CTE_PFX`.

### 🚀 Novidades

- CT-e modelo 57 (layout 4.00) em `acbrjs/cte`: `gerarCTe`, `validarCTe` (CT-e e XSD do modal), `verificar`, `autorizar` (`CTeRecepcaoSincV4`, devolve o `cteProc`) e `gerarAssinado`. Normal, complementar e substituto; tomador em `toma3` ou `toma4`; os 6 modais: rodoviário, aéreo, aquaviário, ferroviário, dutoviário e multimodal.
- CT-e Simplificado (`<CTeSimp>`, `tpCTe` 5 e 6): `gerarCTeSimp`, `validarCTeSimp`, `autorizarSimp` (devolve o `cteSimpProc`), `gerarAssinadoSimp`, `verificarSimp`.
- Contingência do modelo 57: offline (`tpEmis` 2), SVC-RS e SVC-SP (7, 8) e EPEC (4): `enviarEPEC` e `gerarEPEC` tiram o evento 110113 do próprio CT-e. `chaveContingenciaCTe` dá a chave de contingência do DACTE.
- Eventos do modelo 57, cada um com a sua função (e `gerarEvento…` para só gerar): comprovante e insucesso de entrega e os cancelamentos (`comprovanteEntrega`, `insucessoEntrega`, `hashEntrega`…), registro multimodal, informações da GTV, vinculação de pagamento e o cancelamento, prestação em desacordo e o cancelamento, apropriação de crédito presumido e o estorno. Os do tomador levam o CNPJ ou CPF de quem assina.
- Distribuição DF-e do CT-e (`distribuicaoDFe`, por `ultNSU`, NSU ou chave) e consulta de cadastro (`consultarCadastro`), em `acbrjs/cte` e em `acbrjs/cteos`.
- DACTE do modelo 57 (`gerarDACTE`): retrato A4 com todos os modais, perigosos, fluxo da carga, veículos novos, complementar, substituto e Simplificado, e os documentos originários em páginas de continuação; `leiaute: 'a5'` para o A5 em paisagem; `epecEnviado` para o EPEC já aceito.
- PDF de evento do CT-e (`gerarPDFEvento`), para o 57 e o OS: CC-e, cancelamento, EPEC, entrega, insucesso, multimodal, GTV, desacordo e os cancelamentos. Com `cte`, imprime também os quadros do documento, do emitente e do tomador.
- Servidor HTTP: rotas `/cte/status`, `/cte/autorizar`, `/cte/consultar`, `/cte/cancelar` e `/cte/dacte` (com `leiaute`) para o modelo 57, com a trava `CTE_PRODUCAO`. `/cte/consultar` e `/cte/cancelar` recusam com 422 a chave que não seja de modelo 57.
- Servidor HTTP: `/autorizar` (OS) e `/cte/autorizar` aceitam o XML já assinado em `cte`.

### 🐛 Correções

- Servidor HTTP: com o XML assinado em `cte`, a trava de produção segue o `tpAmb` do XML e ignora o do corpo. Antes, o XML em string era sempre tratado como produção e bloqueado.
- Servidor HTTP: `/cte/dacte` repassa `epecEnviado` (corpo JSON ou `?epecEnviado=1`) ao DACTE.
- CT-e OS: `autorizar` recusa, com `ErroDFe` de validação, o XML em string que não é `<CTeOS>` ou cuja chave não é do modelo 67, como já faziam o 57 e o Simplificado.

## [2.0.0] - 2026-12-16

Sincroniza com o ACBr r49825 (antes r49538).

### ⚠️ Quebras

- CT-e OS, NF-e e BP-e TM: o `gIBSCBS` agora sai sempre e o `gTribSN` nunca, como o padrão novo do ACBr (`fggSomentegIBSCBS`), porque a NT 2026/005 foi prorrogada. Afeta quem emite pelo Simples Nacional (CRT 1). Para manter as regras da NT 2026/005, passe `emit.regrasNT2026005: true`.
- NF-e: `ide.gPagAntecipado` saiu do modelo, porque a regra BC01-10 proíbe o grupo no `ide`. Passe as chaves em `det[].gPagAntecipado`.
- NF-e: `prod.indBemMovelUsado` passou de `boolean` para `'1' | '2' | '3'`. Troque `true` por `'1'`.
- NF-e: `gTransfCred` (CST 800) exige `competApur` (`AAAA-MM`), obrigatório no XSD novo.
- NF-e: no débito de pagamento antecipado (`tpNFDebito` 06), só o ICMS `PrevistoPagtoAntecip` sai; outro tipo de ICMS é descartado.
- NF-e: emitente sem IE também perde o `ICMSUFDest`. Com IE `ISENTO`, na devolução e no crédito 03, o ICMS volta a sair.
- NFS-e: na produção restrita (`tpAmb` 2), a DPS e o pedido de evento saem com `versao="1.02"`. A chave da NFS-e pode trazer letras. Se você valida ou guarda a chave como só dígitos, aceite `[0-9A-Z]`.

### 🚀 Novidades

- NF-e: grupos novos de IBS/CBS: `gRedBC`, `gCBS.indTransicao408`, `gEstornoCred.dPerda` e `gCredPresOper.xDecPag`. Com `cCredPres` de 01 a 04, um `xDecPag` vazio sai com a declaração padrão.
- NF-e: `det[].DFeReferenciado` em lista (até 99), com `indRefPerda`.
- NF-e: `prod.nDPI` e `prod.identProd`.
- NF-e: `emit.gIdentificacaoAdicional`, `emit.cIndOpCN` (contranota do PR), `dest.cCIBObra` e `dest.gIdentificacaoAdicional`.
- NF-e: `tpNFDebito` 09 (retorno por recusa parcial), que mantém ICMS, IPI, PIS e COFINS.
- NF-e: `IS.pIS` com 4 casas.
- DANFE da reforma: o quadro de informações complementares ficou mais largo, com fonte maior. O texto que não cabe passa para a continuação mais cedo.
- DANFSe: as linhas em branco repetidas na descrição do serviço viram uma só.
- XSD atualizados: `leiauteNFe` e `DFeTiposBasicos` da NF-e, `cteTiposBasico` e `DFeTiposBasicos` do CT-e e os XSD 1.02 da NFS-e na produção restrita. O e-mail do CT-e passou a ter outro formato válido.
