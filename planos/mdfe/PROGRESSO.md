# Progresso do MDF-e (modelo 58)

Atualize ao fim de cada sessão. O plano está em `planos/mdfe/00-visao-geral.md`.

## Estado

| # | Parte | Estado | Data |
|---|---|---|---|
| 01 | Base | pronta | 2026-12-18 |
| 02 | Modelo e cabeçalho | pronta | 2026-12-18 |
| 03 | Rodoviário | pronta | 2026-12-18 |
| 04 | Outros modais | pronta | 2026-12-18 |
| 05 | Autorizar | pendente | |
| 06 | Cancelar e encerrar | pendente | |
| 07 | Eventos de pagamento | pendente | |
| 08 | Não encerrados e distribuição | pendente | |
| 09 | DAMDFE rodoviário | pendente | |
| 10 | DAMDFE dos modais e PDF de evento | pendente | |
| 11 | Acabamento | pendente | |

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

## Testes reais em homologação

Nenhum rodado ainda. Pronto: `node --env-file=.env --test --test-name-pattern="real: status" test/mdfe/autorizar.test.ts` (`MDFE_PFX`, `MDFE_PFX_SENHA`, opcional `MDFE_UF`).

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
- Não são desvios: distribuição no SVRS (o `DefinirURL` para o `AN` está comentado no ACBr) e `cUF` no header de todo serviço.

## Pendências

- Nenhuma desta parte.
