# MDF-e (modelo 58) no acbrjs: visão geral

Leia este arquivo no começo de **toda** sessão, junto com o da parte da vez.

Comando de cada sessão:

```
Leia planos/mdfe/00-visao-geral.md e planos/mdfe/NN-<nome>.md e execute a parte NN.
```

## Contexto

O `acbrjs` emite CT-e OS, CT-e 57, NF-e, BP-e TM e NFS-e. Este plano porta o **MDF-e: Manifesto Eletrônico de Documentos Fiscais, modelo 58, layout 3.00, raiz `<MDFe>`**, do ACBrMDFe em `<acbr>\Fontes\ACBrDFe\ACBrMDFe`, para a entrada `acbrjs/mdfe`.

Para quê: a camada do cliente emite o manifesto das cargas que já saem como CT-e 57 (e das NF-e de carga própria), e o encerra na descarga.

A biblioteca é uma transcrição do ACBr. O pedido do usuário é **tudo o que o ACBr faz com o MDF-e 3.00** (escopo A, escolhido em 2026-12-18). O que fica fora é só o que o layout 3.00 ou o ACBr não têm.

As regras do `CLAUDE.md` da raiz valem aqui: ordem das tags, `tag()`/`grupo()`, `ErroDFe`, sintaxe apagável, homologação e série 888, nenhum dado real no repositório.

Cada parte cabe em uma sessão e termina com `npm test` e `npm run typecheck` verdes. Ao terminar, registre em `planos/mdfe/PROGRESSO.md` (criado na parte 01).

## Escopo

| Entra | Fica fora (e por quê) |
|---|---|
| MDF-e de transportadora (`tpEmit` 1), carga própria (2) e CT-e globalizado (3) | Lote assíncrono (`MDFeRecepcao` + `MDFeRetRecepcao`): decisão do plano, como no CT-e 57. Só a autorização síncrona |
| Os 4 modais: rodoviário, aéreo, aquaviário e ferroviário, cada um validado no próprio XSD | `tpEmis` 3 (Regime Especial NFF), `infSolicNFF`, `infPAA`: o writer do ACBr não gera |
| Contingência offline (`tpEmis` 2), com `sign` no QR Code; `autorizar` aceita o XML já assinado | SVC e EPEC: não existem no MDF-e |
| Status, consulta (com os eventos que vierem nela) | Consulta por placa, cadastro de transportador e de frota: há XSD, o ACBr não implementa |
| Os 7 eventos do contribuinte (tabela em Eventos) | Eventos do fisco (310112 encerramento pelo fisco, 510620 registro de passagem): o contribuinte não envia |
| Consulta de MDF-e não encerrados (`consMDFeNaoEnc`) | IBS/CBS: o XSD 3.00 não tem reforma tributária |
| Distribuição DF-e por último NSU e por NSU | Distribuição por chave: o ACBr não envia (`ACBrMDFe.pas:757-765`) e o `distDFeInt_v1.00.xsd` do MDF-e não tem `consChMDFe` |
| | Rotas HTTP de inclusão de condutor, inclusão de DF-e, eventos de pagamento e distribuição |
| API HTTP em `/mdfe/*` (`src/servidor.ts`): status, autorizar, consultar, cancelar, encerrar, não encerrados, DAMDFE. Pedido do usuário em 2026-12-18 | |
| DAMDFE retrato (os 4 modais, várias páginas) e PDF de evento | DAMDFE paisagem: o ACBr só tem um `.fr3` marcado obsoleto |
| | Leitura de `.ini` do ACBr (`IniReader`/`IniWriter`) e leitura de XML para objeto (`XmlReader`): nenhum documento daqui porta |

Grupo fora do escopo não entra no modelo nem no gerador. Não crie campo "para depois".

## Abordagens consideradas

| Abordagem | Troca | Decisão |
|---|---|---|
| **1. `src/mdfe/` com serviços próprios** | Igual à NF-e e ao BP-e: status, consulta e eventos na pasta do MDF-e, usando só `src/comum/`. Repete ~200 linhas de padrão conhecido; nenhum documento publicado muda | **Escolhida pelo usuário** |
| 2. Extrair status, consulta e evento genéricos para `src/comum/` | Menos repetição, mas mexe no CT-e, na NF-e e no BP-e logo depois da 3.0.0, com risco de quebra para quem já usa | Descartada |
| 3. MDF-e dentro de `src/cte/` | Namespace, `.ini` e pasta de XSD são outros; só o host do SVRS é parecido | Descartada |

## Decisões técnicas

### Pastas e entrada

| Entrada | Pasta | Conteúdo |
|---|---|---|
| `acbrjs/mdfe` | `src/mdfe/index.ts` | Tudo do MDF-e: tipos, `gerarMDFe`, `validarMDFe`, `autorizar`, `statusServico`, `consultar`, os eventos, `consultarNaoEncerrados`, `distribuicaoDFe`, `gerarDAMDFE`, `gerarPDFEvento`, `chaveDoXML` |

- `src/mdfe/` importa só de `src/comum/`. Nunca de `src/cte/`, `src/nfe/` ou outro documento. Se algo de lá servir (ex.: banda de PDF), copie e adapte; não importe.
- `package.json`: nova entrada `./mdfe` em `exports`, como `./nfe`.
- `src/index.ts` (raiz) não muda: o MDF-e só sai pelo subcaminho.
- Nada aqui é quebra para quem já usa: as mudanças em `src/comum/` são aditivas. Confirmar na parte 11 e registrar no `CHANGELOG` como `minor` (3.1.0).

### Mudanças em `src/comum/` (aditivas, parte 01)

A regra 14 continua: `src/comum/` não conhece documento. O MDF-e só passa o que muda.

| Arquivo | Mudança |
|---|---|
| `servicos.ts` | `Modelo` ganha `'MDFe'`, com `ARQUIVO.MDFe = 'ACBrMDFeServicos.ini'` |
| `soap.ts` | `Doc` ganha `'mdfe'`. `Chamada` ganha `cabecalho?: string`, o conteúdo interno do header: com ele, `envelope` monta `<soap12:Header><mdfeCabecMsg xmlns="<ns wsdl>">{cabecalho}</mdfeCabecMsg></soap12:Header>`. **Todo** serviço do MDF-e manda `<cUF>…</cUF><versaoDados>…</versaoDados>` (`GerarUFSoap`, `ACBrDFeWebService.pas:349`); a consulta usa o `cUF` da chave (`ACBrMDFeWebServices.pas:1680`), os demais o da UF pedida. O helper `cabecalhoSoap(cUF, versao = '3.00')` fica em `src/mdfe/soap.ts` (parte 05). O MDF-e exige o header (`ACBrMDFeWebServices.pas:534`, `TMDFeWebService.Create`; montagem em `ACBrDFeWebService.pas:318-345` e `GerarCabecalhoSoap` 593). O nome do elemento é `<doc>CabecMsg`; sem `cabecalho`, o envelope fica byte a byte como hoje |
| `data/ACBrMDFeServicos.ini` | Cópia sem alteração de `<acbr>\Fontes\ACBrDFe\ACBrMDFe\ACBrMDFeServicos.ini`. Todas as UFs redirecionam (`Usar=`) para `MDFe_SVRS_P`/`MDFe_SVRS_H`; as chaves de serviço levam `_3.00` |

Versão dos serviços: `urlServico(..., versao = '3.00')`.

### Transporte

Todos vão ao SVRS pela seção da UF do emitente (ou da chave), que redireciona.

| Serviço (`.ini`) | Ação SOAP | Corpo | Retorno |
|---|---|---|---|
| `MDFeStatusServico` | `mdfeStatusServicoMDF` | `consStatServMDFe` (sem `cUF` no corpo; só no header) | `retConsStatServMDFe`, 107 |
| `MDFeRecepcaoSinc` | `mdfeRecepcao` | `<MDFe>` assinado, **gzip + base64** (`ACBrMDFeWebServices.pas:150-156`), até 2048 KB (`:861`) | `retMDFe` + `protMDFe`; só 100 autoriza (o ACBr aceita também 110, 150, 301, 302, herança do CT-e: desvio). Documento final: `mdfeProc` |
| `MDFeConsultaProtocolo` | `mdfeConsultaMDF` | `consSitMDFe` | `retConsSitMDFe`: 100/101/132 + `protMDFe` + `procEventoMDFe` |
| `RecepcaoEvento` | `mdfeRecepcaoEvento` | `eventoMDFe` assinado em `infEvento` | `retEventoMDFe`, 135/136; documento final: `procEventoMDFe` |
| `MDFeConsNaoEnc` | `mdfeConsNaoEnc` | `consMDFeNaoEnc` (CNPJ ou CPF) | `retConsMDFeNaoEnc`: 111 (há) / 112 (não há) + lista `infMDFe` (chave, nProt) |
| `MDFeDistDFeInt` | `mdfeDistDFeInteresse` | `distDFeInt` 1.00 de `src/comum/distribuicao.ts`, só `distNSU`/`consNSU`, sem `cUFAutor`; header com `versaoDados` 1.00 | `retDistDFeInt` |

Namespace do documento: `http://www.portalfiscal.inf.br/mdfe`. Namespace WSDL: `http://www.portalfiscal.inf.br/mdfe/wsdl/<Servico>`. Confira cada ação e o elemento de resultado na parte de cada serviço (`ACBrMDFeWebServices.pas`: status 614, sinc 812-822 e 886-950, consulta 1658-1677, evento 2133, não encerrados 2577, distribuição 2706-2730).

Distribuição: o `DefinirURL` que mandaria ao `AN` está comentado (`ACBrMDFeWebServices.pas:2857-2882`); o ACBr usa a UF pedida, que cai no SVRS pelo `Usar=`. Fazemos o mesmo; não é desvio.

### Geração

Writer: `Base\ACBrMDFe.XmlWriter.pas` (2843 linhas). Ordem do `infMDFe` (`mdfeTiposBasico_v3.00.xsd`, tipo `TMDFe` a partir da linha 6):

```
ide → emit → infModal(versaoModal="3.00": rodo | aereo | aquav | ferrov) → infDoc(infMunDescarga 1..1000)
→ seg* → prodPred? → tot → lacres* → autXML* (≤10) → infAdic? → infRespTec?
depois de assinar: infMDFeSupl(qrCodMDFe em CDATA) entre </infMDFe> e <Signature>
```

- **Chave:** `gerarChave` (`src/comum/util.ts:91`) com `modelo: 58`; `Id="MDFe"+chave`; sem `cMDF`, sorteia (como `cCT` no CT-e, `gerarCodigo`). Recalculada sempre (regra 6).
- **`infDoc` depende de `tpEmit`** (`XmlWriter:1554-1634`): transportadora (1) gera `infCTe`; carga própria (2) e globalizado (3) geram `infNFe`; nos dois casos, só com `indCarregaPosterior` diferente de 1. `infMDFeTransp` só no modal aquaviário, independente de `tpEmit` e de `indCarregaPosterior` (`:1622`).
- **Só no writer, fora do XSD 3.00:** `infCT`, `infNF` (`:1589`, `:1613`) e `tot/qCT`, `qNF`. Não entram no modelo; registrar em §Desvios.
- **Omissões do `ide`** (`XmlWriter:412-512`): `tpTransp` opcional; `dhIniViagem` só se informado; `indCanalVerde` e `indCarregaPosterior` só com `'1'`. Sem `dhCont`/`xJust`: o MDF-e não tem.
- **`seg`** (`XmlWriter:2572-2604`, `infResp` 2613): `infResp/CNPJ` só quando o responsável é o contratante.
- **`prodPred`** (2629-2654): `infLotacao` só com CEP ou latitude/longitude.
- **Números:** `number` no modelo, casas na tag (regra 5). `tot.qCarga` com 4 casas, `vCarga` com 2. Códigos (`cMun`, CEP, placa, RNTRC) são `string`.

| Grupo | Writer | Observação |
|---|---|---|
| `ide` | 412-512 | `infMunCarrega` 1..50, `infPercurso` 0..25 |
| `emit` | 555-626 | CNPJ ou CPF; `xFant` opcional |
| `rodo` | 646-698 | `infANTT?` (700-732: `RNTRC`, `infCIOT*` 734, `valePed` 756-782, `infContratante*` 844-874, `infPag*` 887-1022), `veicTracao` (1023-1073, `prop` 1075, `condutor*` 1115), `veicReboque*` ≤3 (1137-1226), `codAgPorto`, `lacRodo*` (1228) |
| `aereo` | 1247-1268 | ~20 linhas |
| `aquav` | 1270-1458 | terminais, embarcações em comboio, unidades vazias |
| `ferrov` | 1460-1538 | `trem` + `vag*` |
| `infCTe` / `infNFe` | 1636-1878 / 2030-2222 | `peri`, `infUnidTransp`, `infEntregaParcial` (só aéreo), `indPrestacaoParcial` |
| `infMDFeTransp` | 2381-2423 | só aquaviário |
| `tot`, `lacres`, `autXML`, `infAdic`, `infRespTec` | 2702-2812 | |

Particularidades do writer a portar como estão (e testar):

- `infANTT` só sai com `RNTRC`, `infCIOT`, `valePed/disp`, `infContratante` ou `infPag` (`XmlWriter:663-667`). Um `valePed` só com `categCombVeic` some junto, se nada mais disparar o `infANTT`: mantido do ACBr. Se o `infANTT` sair por outro motivo, o ACBr gera `valePed` sem `disp`, que o XSD recusa; aqui vira `ErroDFe` (desvio, parte 03).
- `tpValePed`: o XSD aceita só `01` e `04`; o ACBr gera também `02` e `03`. O tipo do modelo é `'01' | '04'`.
- `ferrov/trem/dhTrem` usa o fuso da UF de `ide.cUF` (`:1487`): `gerarInfModal(m, uf?)` recebe a UF de `gerarMDFe`.
- `infBanc` sai sempre que há `infPag` (943); sem PIX nem `CNPJIPEF`, exige `codBanco` e `codAgencia` (1014-1018).
- `infContrato` só com número **e** valor global (865-866). `infPrazo` só com `indPag` a prazo (931).
- `indAntecipaAdiant` e `indPrestacaoParcial` saem como literal `1` quando ligados.
- `prop` do veículo só com documento, RNTRC ou nome (1048); `IE` do proprietário aceita vazio/`ISENTO`.

### QR Code e contingência

`urlQRCode` (como `src/cte/qrcode.ts`, mas no módulo do MDF-e): URL da chave `URL-QRCode` da seção da UF, `?chMDFe=<chave>&tpAmb=<1|2>`, e com `tpEmis` 2 `&sign=<assinarTexto(chave, cert)>` (RSA-SHA1 em base64, `ACBrMDFe.pas:282-309`; `CalcHash(..., True)` é assinatura, o mesmo do CT-e). `adicionarQRCode` depois de assinar.

Contingência offline: o MDF-e é assinado com `tpEmis` 2 e transmitido depois pela mesma autorização síncrona. `autorizar(xml: string)` envia o assinado sem regerar (mesma chave), como o CT-e 57.

### Eventos

`gerarEvento`/`enviarEvento` próprios em `src/mdfe/evento.ts`, no molde de `src/cte/evento.ts` (`eventoMDFe` versão 3.00, `infEvento` com `cOrgao`, `tpAmb`, `CNPJ`/`CPF`, `chMDFe`, `dhEvento`, `tpEvento`, `nSeqEvento`, `detEvento versaoEvento="3.00"`). Vão ao SVRS pela UF da chave. Montagem do ACBr: `ACBrMDFeWebServices.pas:2057-2330`.

| tpEvento | Evento | XSD | detEvento |
|---|---|---|---|
| 110111 | Cancelamento | `evCancMDFe_v3.00.xsd` | `nProt`, `xJust` |
| 110112 | Encerramento | `evEncMDFe_v3.00.xsd` | `nProt`, `dtEnc`, `cUF`, `cMun`, `indEncPorTerceiro?` |
| 110114 | Inclusão de condutor | `evIncCondutorMDFe_v3.00.xsd` | `condutor` (`xNome`, `CPF`) |
| 110115 | Inclusão de DF-e | `evInclusaoDFeMDFe_v3.00.xsd` | `nProt`, `cMunCarrega`, `xMunCarrega`, `infDoc*` (`cMunDescarga`, `xMunDescarga`, `chNFe`) |
| 110116 | Pagamento da operação | `evPagtoOperMDFe_v3.00.xsd` | `nProt`, `infViagens`, `infPag*` (mesma estrutura do `infPag` do `rodo`) |
| 110117 | Confirmação de serviço | `evConfirmaServMDFe_v3.00.xsd` | `nProt` |
| 110118 | Alteração de pagamento | `evAlteracaoPagtoServMDFe_v3.00.xsd` | `nProt`, `infPag` |

O `infPag` do evento e o do `rodo` usam o mesmo gerador (um só, em `src/mdfe/`). Os XSD de 110116 e 110118 não têm `indAltoDesemp`: o evento recusa o campo com `ErroDFe` (parte 07).

Diferenças para o CT-e: o `nSeqEvento` tem 2 dígitos no `Id` do evento (1 a 99); só 135 e 136 são sucesso (`ACBrMDFeWebServices.pas:2446`); na série 910 a 969, o autor do evento é o CPF (`EnvEvento.pas:250-257`).

### DAMDFE

Referência: o **Fortes** (`DAMDFE\Fortes\ACBrMDFeDAMDFeRLRetrato.pas` + `.dfm`, posições e fontes), o mesmo motor que serviu de base para o DACTE. Decisão do plano. O FPDF (`DAMDFE\FPDF\ACBrMDFeDAMDFeFPDF.pas`) serve para tirar dúvida de regra (o que sai quando), não de layout; o canhoto e a composição de carga dele ficam fora.

- Bandas (`RLRetrato.pas:61-90`): dados do manifesto (emitente, logo, QR Code, código de barras da chave, protocolo), uma banda por modal (rodo 208 px, aéreo 54, aquav 121, ferrov 60; só a do modal aparece), totais, documentos (lista de chaves com quebra de página), observações. As bandas de aéreo e ferroviário não têm campo no Fortes (só o título) e, como as do aquaviário, repetem nas páginas de continuação: mantido (parte 10).
- PDF de evento: `DAMDFE\Fortes\ACBrMDFeDAEventoRLRetrato.pas` (bandas 201-210).
- Motor: `src/comum/pdf.ts` (`banda`, `texto`, `codigoBarras`, `qrCode`, `gerarPdf`) e `src/comum/pdfDados.ts`, na worker thread de `src/comum/threads.ts`, como o DACTE. Lê o `mdfeProc`; sem `protMDFe`, imprime "MDF-E NÃO ENVIADO PARA SEFAZ", como o ACBr; a tarja de homologação só sai com `cStat` > 0.
- Aprovação no olho pelo usuário, com PDF gravado em `saida/`.

### API HTTP (`src/servidor.ts`)

Pedido do usuário: o servidor ganha o MDF-e. O desenho segue as rotas `/cte/*` do modelo 57 (decisão do Claude):

| Rota | Corpo (além de `certificado` e `senha`) | Chama | Parte |
|---|---|---|---|
| `POST /mdfe/status` | `uf`, `tpAmb` | `statusServico` | 05 |
| `POST /mdfe/autorizar` | `mdfe` (objeto `MDFe` ou XML já assinado), `validarXSD?`, `timeoutMs?` | `autorizar` | 05 |
| `POST /mdfe/consultar` | `chave`, `tpAmb` | `consultar` | 05 |
| `POST /mdfe/cancelar` | pedido do cancelamento (`chave`, `nProt`, `xJust`, `tpAmb`…) | cancelamento | 06 |
| `POST /mdfe/encerrar` | pedido do encerramento (`chave`, `nProt`, `dtEnc`, `cUF`, `cMun`, `tpAmb`…) | encerramento | 06 |
| `POST /mdfe/nao-encerrados` | `uf`, `tpAmb`, `CNPJ` ou `CPF` | `consultarNaoEncerrados` | 08 |
| `POST /mdfe/damdfe` | `xml` (o `mdfeProc`, puro no corpo ou no JSON), `logo?`, `cancelado?`, `encerrado?`, `sistema?` (também na query) | `gerarDAMDFE` | 09 |

- Encerrar e não encerrados entram porque, sem eles, quem emite pela API não consegue fechar o manifesto, e um MDF-e aberto bloqueia o próximo da placa.
- Trava própria: `MDFE_PRODUCAO=1` libera `tpAmb` diferente de `'2'` nas rotas `/mdfe/*`. Uma trava não libera a outra. Com `mdfe` no corpo, vale o `tpAmb` dele (do objeto ou do XML), como o `cte` hoje: a linha que lê o `tpAmb` passa a olhar `dados.cte ?? dados.mdfe`.
- `/mdfe/consultar`, `/cancelar` e `/encerrar` recusam com 422 a chave que não seja de modelo 58 (posições 21-22), antes de falar com a SEFAZ, como `chave57`.
- `/mdfe/damdfe` não pede certificado nem passa pela trava, como `/cte/dacte`. XML de outro documento volta 422.
- Testes em `test/mdfe/servidor.test.ts`, no molde de `test/cte/servidor.test.ts` (sem rede: trava, chave de outro modelo, rota inexistente, DAMDFE). README ganha as rotas na seção do servidor (parte 11).
- Ficam sem rota: inclusão de condutor, inclusão de DF-e, eventos de pagamento, distribuição. Entram depois se a camada pedir.

## Contratos de teste

- **Gera o mesmo XML do ACBr (regra 10):** o ACBr não tem XML de referência do MDF-e (`<acbr>\Testes\Recursos\MDFe\` só tem `EventoCancelamento.txt`). A parte 01 escreve à mão `test/mdfe/MDFe-referencia.xml` a partir do demo `<acbr>\Exemplos\ACBrDFe\ACBrMDFe\Delphi\Frm_ACBrMDFe.pas:447-779` (`AlimentarMDFe`, rodoviário), na ordem do writer, com dados fictícios (CNPJ `11222333000181`), e a valida no XSD. Cada modal ganha a sua referência à mão na parte que o gera. É o mesmo caminho do CT-e Simplificado (`test/cte/CTeSimp-referencia.xml`).
- **XSD:** todo XML gerado nos testes passa em `mdfe_v3.00.xsd` + XSD do modal; cada evento no seu `ev*_v3.00.xsd` e em `eventoMDFe_v3.00.xsd`.
- **Serviços:** envio simulado (resposta da SEFAZ em texto fixo), como os testes do CT-e; testes reais ligados por variável.

### Testes reais (homologação, série 888)

Certificado: o mesmo arquivo do CT-e 57, por variáveis próprias (regra: cada documento lê só as suas). Aprovado pelo usuário em 2026-12-18.

| Variável | Uso |
|---|---|
| `MDFE_PFX`, `MDFE_PFX_SENHA`, `MDFE_UF` | Certificado e UF do emitente; sem eles, testes reais pulados |
| `MDFE_IE`, `MDFE_CMUN`, `MDFE_XMUN`, `MDFE_RNTRC`, `MDFE_PLACA` | Cadastro do emitente e do veículo para a emissão |
| `MDFE_EMITIR=1` | Emite, consulta e **encerra** (ou cancela) na mesma rodada. As emissões reais ficam todas na parte 06, que tem os eventos; a 05 só faz o status real |
| `MDFE_CHAVE`, `MDFE_NPROT` | Consulta e eventos sobre um MDF-e já emitido |
| `MDFE_EVENTOS=1`, `MDFE_DISTRIBUICAO=1`, `MDFE_CONTINGENCIA=1` | Eventos, distribuição e offline |

O MDF-e de transportadora cita CT-e autorizados: use um `cteProc` do mesmo emitente em `saida/` (nunca uma chave de `saida/reservadas.txt` que vá ser cancelada; citar não altera o CT-e). Um MDF-e aberto bloqueia o próximo da mesma placa e UF de descarga: todo teste de emissão termina encerrando ou cancelando.

**Critério de pronto:** um MDF-e rodoviário emitido, consultado, encerrado, e outro emitido e cancelado, em homologação (série 888), só pelo código Node; DAMDFE e PDF de evento aprovados no olho.

## Interfaces entre partes

Nomes fixados aqui para que cada parte, lida sozinha, use os mesmos que as vizinhas. Tipos de retorno seguem os do CT-e 57 (`src/cte/`), declarados de novo no MDF-e.

| Arquivo | Exporta | Parte |
|---|---|---|
| `src/mdfe/model.ts` | `MDFe { ide: Ide; emit: Emit; infModal: InfModal; infDoc: InfDoc; seg?: Seg[]; prodPred?: ProdPred; tot: Tot; lacres?: string[]; autXML?: Documento[]; infAdic?: InfAdic; infRespTec?: InfRespTec }`, `Ide` (`tpEmis: '1' \| '2'`, `tpEmit: '1' \| '2' \| '3'`, `modal: '1' \| '2' \| '3' \| '4'`), `Emit`, `InfDoc`, `InfMunDescarga`, `InfCTe`, `InfNFe`, `InfMDFeTransp`, `Seg`, `ProdPred`, `Tot`, `InfAdic`, `InfRespTec`, `Documento` | 02 |
| `src/mdfe/modelModais.ts` | `InfModal = { rodo: Rodo } \| { aereo: Aereo } \| { aquav: Aquav } \| { ferrov: Ferrov }`, `Rodo`, `InfPag` (usado também pelos eventos 110116 e 110118), `Aereo`, `Aquav`, `Ferrov` | 03 (rodo), 04 (demais) |
| `src/mdfe/grupos.ts` | Helpers de tag copiados de `src/cte/grupos.ts` (`V2`, `OB`, `OB2`, `OB4`, `OB6`, `V3`, `digitos`, `alfanum`, `doc`), para não importar do CT-e | 02 |
| `src/mdfe/cabecalho.ts`, `documentos.ts`, `corpo.ts` | `gerarIde`/`gerarEmit`/`gerarCabecalho`; `gerarInfDoc`; `seg` até `infRespTec` (`gerarCorpo`) | 02 |
| `src/mdfe/gerar.ts` | `gerarChaveMDFe(m, cMDF)`, `gerarMDFe(mdfe: MDFe): string` (sem assinatura; chave, `Id`, `cDV` recalculados) | 02 |
| `src/mdfe/modais.ts` | `gerarInfModal(m: InfModal, uf?: UF): string` (provisório na 02, lança erro), `gerarInfPag(p: InfPag[]): string` (só os `<infPag>`) | 02, 03, 04 |
| `src/mdfe/xsd.ts` | `validarMDFe(xml: string): Promise<string[]>` (MDF-e + modal), `validarEventoMDFe(xml: string): Promise<string[]>` (envelope + `detEvento` pelo `tpEvento`) | 01 (MDF-e), 03/04 (modal), 06 (evento) |
| `src/mdfe/soap.ts` | `cabecalhoSoap(cUF, versao = '3.00')`: o conteúdo de `Chamada.cabecalho` para todo serviço | 05 |
| `src/mdfe/qrcode.ts` | `chaveDoXML(xml)`, `urlQRCode(chave, tpAmb, cert?)`, `adicionarQRCode(xmlAssinado, cert?)` | 05 |
| `src/mdfe/status.ts` | `statusServico(uf: UF, tpAmb, cert): Promise<Status>` | 05 |
| `src/mdfe/autorizar.ts` | `ConfigEnvio`, `Autorizacao` (`xmlProc` = `mdfeProc`), `autorizar(mdfe: MDFe \| string, cfg): Promise<Autorizacao>`, `gerarAssinado(mdfe, cert)`, `lerRetorno(...)` | 05 |
| `src/mdfe/consultar.ts` | `consultar(chave, tpAmb, cert): Promise<Consulta>`, `lerConsulta(xml)` | 05 |
| `src/mdfe/avisos.ts` | `verificar(mdfe: MDFe): string[]` | 05 |
| `src/mdfe/evento.ts` | `RetornoEvento`, `PedidoEvento`, `textoEvento`, `protocolo`, `gerarEvento(chave, tpAmb, tpEvento, nSeq, det, dhEvento?)`, `enviarEvento(xml, chave, tpAmb, cert, timeoutMs?)`, `lerRetornoEvento(xmlRetorno, xmlEvento)` | 06 |
| `src/mdfe/eventos.ts` | `cancelar`, `encerrar`, `incluirCondutor`, `incluirDFe` (parte 06); `pagamentoOperacao`, `confirmarServico`, `alterarPagamento` (parte 07). Cada um `(p: Pedido<Nome>, cert, timeoutMs?) => Promise<RetornoEvento>` | 06, 07 |
| `src/mdfe/naoEncerrados.ts` | `PedidoNaoEncerrados { uf; tpAmb; CNPJ?; CPF? }`, `consultarNaoEncerrados(p: PedidoNaoEncerrados, cert, timeoutMs?): Promise<NaoEncerrados>`; `NaoEncerrados { cStat; xMotivo; mdfes: { chave: string; nProt: string }[] }` | 08 |
| `src/mdfe/distribuicao.ts` | `PedidoDistribuicaoMDFe { tpAmb; uf; cnpjCpf; ultNSU?; nsu? }` (sem `chave`), `distribuicaoDFe(p, cert, timeoutMs?): Promise<DistribuicaoMDFe>` | 08 |
| `src/mdfe/damdfe.ts` | `OpcoesDAMDFE { logo?; cancelado?; encerrado?; sistema? }`, `gerarDAMDFE(xml, opcoes?): Promise<Buffer>` (worker thread), `desenharDAMDFE(xml, opcoes?)` (thread atual) | 09, 10 |
| `src/mdfe/pdfEvento.ts` | `gerarPDFEvento(xmlEvento, opcoes?)`, `desenharPDFEvento(...)` | 10 |
| `test/mdfe/apoio.ts` | `ref(nome)`, `REF` (referência rodoviária), `comAssinatura(xml)`, `infModalDe(xml)`, `referencia(): MDFe` (objeto que gera `REF`), `mdfeReal(cert, deslocamento = 0, pasta?): MDFe`, `cteDoEmitente(cnpj, indice = 0, pasta?)`, `aguardarAutorizado`, `simularSefaz`/`restaurarSefaz` reexportados | 01 (`ref`, `REF`, `comAssinatura`, `infModalDe`), 02-03 (`referencia`), 05 (`mdfeReal`, `cteDoEmitente`), 06 (`aguardarAutorizado`) |

## Partes

| Parte | Arquivo | Entrega |
|---|---|---|
| 01 | `01-base.md` | Mudanças aditivas em `src/comum/` (modelo `MDFe`, `Doc` `mdfe`, header SOAP); `.ini` e XSD 3.00 copiados para `data/` e `schemas/mdfe/`; entrada `acbrjs/mdfe`; `PROGRESSO.md`; XML de referência rodoviário à mão, válido no XSD |
| 02 | `02-modelo-cabecalho.md` | Tipos de `src/mdfe/model.ts`; gerador de `ide`, `emit`, `infDoc` (`infCTe`, `infNFe`, `infMDFeTransp`), `seg`, `prodPred`, `tot`, `lacres`, `autXML`, `infAdic`, `infRespTec`; chave |
| 03 | `03-rodoviario.md` | `rodo` completo (`infANTT`, `infPag` compartilhável, veículos, condutores, lacres); teste "gera o mesmo XML" verde contra a referência |
| 04 | `04-outros-modais.md` | `aereo`, `aquav`, `ferrov`, cada um com referência à mão e XSD do modal |
| 05 | `05-autorizar.md` | `validarMDFe`, assinatura, QR Code, `statusServico`, `autorizar` (síncrono, aceita XML assinado), `consultar`, contingência offline; rotas `/mdfe/status`, `/mdfe/autorizar`, `/mdfe/consultar` com `MDFE_PRODUCAO`; só o status real (sem evento, um MDF-e emitido ficaria aberto) |
| 06 | `06-cancelar-encerrar.md` | `gerarEvento`/`enviarEvento`, cancelamento, encerramento, inclusão de condutor, inclusão de DF-e; rotas `/mdfe/cancelar` e `/mdfe/encerrar`; emissões reais (normal e offline), cada uma encerrada ou cancelada na mesma rodada (fecha o critério de pronto do XML) |
| 07 | `07-eventos-pagamento.md` | Pagamento da operação, confirmação de serviço, alteração de pagamento |
| 08 | `08-nao-encerrados-distribuicao.md` | `consultarNaoEncerrados`, `distribuicaoDFe` por último NSU e por NSU; rota `/mdfe/nao-encerrados` |
| 09 | `09-damdfe-rodo.md` | DAMDFE retrato do rodoviário, várias páginas, na worker thread; rota `/mdfe/damdfe` |
| 10 | `10-damdfe-modais-evento.md` | Bandas de aéreo, aquaviário e ferroviário; PDF de evento |
| 11 | `11-acabamento.md` | README (biblioteca e rotas `/mdfe/*`), `.env.example`, `insomnia.json`, `CLAUDE.md` (raiz, `src/`, `test/`, `schemas/`, `data/`), linha do MDF-e na tabela de `/atualizar-acbr`, `CHANGELOG` 3.1.0, critério de pronto conferido |

## Referências no ACBr

Caminhos relativos a `<acbr>\Fontes\ACBrDFe\ACBrMDFe\`.

| O quê | Onde |
|---|---|
| Writer | `Base\ACBrMDFe.XmlWriter.pas` (linhas em §Geração) |
| Classes e enums | `Base\ACBrMDFe.Classes.pas`, `Base\ACBrMDFe.Conversao.pas` (`StrToTpEventoMDFe`) |
| Regras de negócio | `Base\ACBrMDFe.ValidarRegrasdeNegocio.pas` (ativas: 226, 247, 252, 458, 540/541, 638, 639, 666, 897) |
| Serviços e eventos | `ACBrMDFeWebServices.pas`, `ACBrMDFe.pas` (QR Code 282-309), `Base\Servicos\ACBrMDFe.ConsNaoEnc.pas` |
| `.ini` | `ACBrMDFeServicos.ini` (SVRS 165-203) |
| DAMDFE | `DAMDFE\Fortes\ACBrMDFeDAMDFeRLRetrato.pas` (814 linhas) + `.dfm`; evento `ACBrMDFeDAEventoRLRetrato.pas` (508) |
| Demo | `<acbr>\Exemplos\ACBrDFe\ACBrMDFe\Delphi\Frm_ACBrMDFe.pas` (`AlimentarMDFe` 447-779) |
| XSD | `<acbr>\Exemplos\ACBrDFe\Schemas\MDFe\*_v3.00.xsd` e `distDFeInt_v1.00.xsd`; os `_v1.00` não entram |

## Nunca sem aprovação humana

- Enviar com `tpAmb: '1'`, ligar `MDFE_PRODUCAO=1` no servidor, usar série diferente de 888, rodar testes reais `MDFE_*` em loop ou em CI.
- Consultar a distribuição em produção.
- Editar à mão os XSD ou o `.ini` copiados.
- Deixar um MDF-e de teste aberto (sem encerrar nem cancelar).
- Publicar no npm antes da parte 11.

## Deixado para quem executa

- Nomes exatos dos tipos e das funções de cada evento, dentro do padrão do CT-e 57.
- Como dividir `model.ts` e o gerador se passarem de ~600 linhas (o CT-e 57 separou modais em `modelModais.ts`/`modais.ts`).
- As regras de `ValidarRegrasdeNegocio` viram `avisos` (decidido na parte 05: o `Enviar` do ACBr não as chama; só rodam se o aplicativo pedir, `ACBrMDFeManifestos.pas:883`).
