# test/

## Propósito

Testes com `node:test` + `node:assert/strict`, sem framework. Duas camadas:

- **sem rede** (padrão de `npm test`): comparam com o XML do ACBr, validam no XSD, verificam assinatura e leem retornos de exemplo;
- **reais**: só rodam com variáveis de ambiente e falam com a SEFAZ de verdade. Sempre em homologação, nunca em produção.

Ver [`CLAUDE.md raiz`](../CLAUDE.md) (Regras de ouro #10 e #12) e [`src/CLAUDE.md`](../src/CLAUDE.md).

## Conteúdo principal

| Arquivo | O que cobre |
|---|---|
| `apoio.ts` | Não é teste. Só o genérico, usado por todos os documentos: `validar` (= `validarXSD`; o nome do XSD leva a pasta, `'cte/cteOS_v4.00.xsd'`), `pfxDeTeste(senha)` (PFX autoassinado 3DES, válido de 2024-01-01 a 2030-01-01), `titular(cert)` e `reservada(chave)`. O de cada documento fica na pasta dele |
| `util.test.ts` | Chave e cDV da referência, fuso por UF, módulo 11, `gerarCodigo`, `dec`, `limparTexto` |
| `pdf.test.ts` | `quebrarTexto`: mesmas linhas do corte antigo e tempo com palavra de 5.000 caracteres |
| `xml.test.ts` | `lerTag` em XML válido; `lerTag` e `validarInfModal` lineares com XML hostil |
| `soap.test.ts` | `urlServico` com `Usar=` e versões; envelope; `extrairResultado`; erro de conexão; fila por certificado; CAs embutidas |
| `servidor.test.ts` | API HTTP do OS: rotas, JSON, certificado, trava `CTEOS_PRODUCAO`, recusa de chave que não seja de modelo 67, `/dacte`. As rotas `/cte/*` estão em `cte/servidor.test.ts` |
| `threads.test.ts` | PDF na worker thread: volta Buffer, leva o logo, devolve `ErroDFe` com `tipo` e não trava o event loop (comparado com `desenharDACTE`) |

### `cte/` (família CT-e e modelo 57)

Os testes importam de `../../src/cte/` (o 57 e a família) e de `../../src/cte/simp/`. O envio simulado usa `simularSefaz` de `../nfe/apoio.ts`.

| Arquivo | O que cobre |
|---|---|
| `apoio.ts` | `ref(nome)` e `REF` (o XML completo do ACBr sem `<?xml?>`, `infCTeSupl` e `Signature`), `referencia()` (o objeto do `REF`), `comAssinatura`, `validar`, `infModalDe`, `referenciaSimp()` (o objeto de `CTeSimp-referencia.xml`), `cteReal`/`cteRealTomador`/`cteSimpReal` (os CT-e dos testes reais), `CHAVE_NFE_FICTICIA` |
| `dacteApoio.ts` | `comModal`, `comTipo`, `comFluxo`, `CHAVE_SUBSTITUIDA`: variações do `REF` para o DACTE |
| `XMLCompleto_CTe_400.xml` e os outros 19 `XML*_CTe_400.xml` | XML do ACBr (completo, complementar, 7 de ICMS, 5 de documentos, 6 de modal). **Contrato** do gerador |
| `CTeSimp-referencia.xml` | Escrito à mão pelo writer e pelo XSD, a partir do demo do ACBr (o ACBr não tem XML do Simplificado). **Contrato** do `gerarCTeSimp` |
| `entradas.test.ts` | Cada entrada exporta exatamente a lista de nomes de valor do teste: `acbrjs` só o comum, `acbrjs/cteos` os 13 do OS mais distribuição, cadastro e PDF de evento, `acbrjs/cte` o 57, o Simplificado e a família. Nome novo sem estar na lista falha |
| `servicos.test.ts` | `urlServico('CTe', …)` igual a `urlServico('CTeOS', …)` em status, consulta e evento, nas 27 UFs, SVRS e SVC, nos dois ambientes |
| `base.test.ts` | XSD do XML completo e dos modais do ACBr; chave de `referencia()` |
| `gerarCabecalho.test.ts`, `gerarCarga.test.ts`, `gerarModais.test.ts` | Igualdade com o ACBr (completo, `imp`, complementar, `infModal`), XSD, `toma3`/`toma4`, exterior, homologação, *choices* do XSD, muitos `infNFe` |
| `autorizar.test.ts` | `lerRetorno`, `cteProc` no XSD, XML assinado reenviado, recusa de outro modelo, `verificar`; status e emissão reais |
| `contingencia.test.ts` | `tpEmis` 2, 4, 7 e 8 no XSD, `sign`, SVC, `chaveContingenciaCTe`, EPEC; reais |
| `entrega.test.ts`, `eventosEmitente.test.ts`, `eventosTomador.test.ts` | Os eventos no XSD de cada `detEvento`, envio simulado e destino; reais |
| `simp.test.ts`, `simpAutorizar.test.ts` | Simplificado: igualdade com a referência, XSD, regras; `cteSimpProc`; emissão real |
| `distribuicao.test.ts`, `cadastro.test.ts` | Pedido, leitura do retorno, envio simulado; reais |
| `dacte.test.ts`, `dacteA5.test.ts`, `pdfEvento.test.ts` | `montarDados`, páginas de continuação e FOLHA, modais, A5, os 11 eventos com leiaute; PDFs em `saida/` |
| `servidor.test.ts` | Rotas `/cte/*`: trava `CTE_PRODUCAO`, `tpAmb` do XML, recusa de chave e XML de outro modelo, `/cte/dacte` com `leiaute` |

### `cteos/` (CT-e OS)

Os testes importam de `../../src/cte/os/` (o OS) ou `../../src/cte/` (a família).

| Arquivo | O que cobre |
|---|---|
| `apoio.ts` | `referencia()` (modelo com os dados do XML do ACBr), `REF` (o XML como texto), `comAssinatura()` (cola a `Signature` vazia da referência para passar no XSD) e `cteReal(cert)` (o CT-e OS dos testes reais) |
| `XMLCompleto_CTeOS_400.xml` | XML de referência gerado pelo ACBr. **Contrato** do gerador |
| `gerar.test.ts` | Igualdade com o XML do ACBr; XSD do CT-e OS e do rodoOS; `tpServ` 7; cCT sorteado; IBS/CBS (CST 000, todos os grupos opcionais, filtro de CST, `vTotDFe` obrigatório) |
| `assinar.test.ts` | Certificado (senha errada, vencido); assinatura verificável e que quebra se o XML muda; `DigestValue` recalculado à parte; estrutura idêntica à do ACBr; XSD; URL do QR Code; certificado real (opcional) |
| `status.test.ts` | Status real (opcional) |
| `autorizar.test.ts` | `lerRetorno` (autorizado, rejeitado com e sem protocolo); `cteOSProc` no XSD; emissão real (opcional) |
| `evento.test.ts` | Evento de cancelamento (Id, CNPJ, cOrgao, XSD do evento e do `evCancCTe`); CC-e (Id, `nroItemAlterado`, XSD do `evCCeCTe`); `procEventoCTe` no XSD; `lerConsulta`; prefixo do MT; consulta e cancelamento reais (opcionais) |
| `avisos.test.ts` | Validadores de CNPJ, CPF, município e chave; `verificar`; `ErroDFe` com `tipo` |
| `contingencia.test.ts` | Comum (chave de contingência, `sign`, seções SVC, regra de `dhCont`/`xJust`); CT-e OS 2, 7 e 8 no XSD, QR com `sign`, envio ao SVC, DACTE offline; reais com `CTEOS_CONTINGENCIA=1` |
| `dacte.test.ts` | `montarDados` e PDF do DACTE OS; o `documentoDACTE` do `REF` igual a `dacte.snapshot.json` (contrato da extração do `dacteBase.ts`) |

### `nfe/` (NF-e)

| Arquivo | O que cobre |
|---|---|
| `apoio.ts` | `referencia()` (modelo da `NFe-Simples-CST00`), `ref(nome)` (XML do ACBr), `comAssinatura`, `validarEvento` (tira em memória o `TCOrgaoIBGE` repetido dos XSD de manifestação, CC-e e EPEC), `notaReal(cert)` (a NF-e dos testes reais), `simularSefaz`/`restaurarSefaz` (troca `https.request`, devolve as respostas em ordem) |
| `NFe-Simples-*.XML` | 18 XML de referência do ACBr. Os 9 sem `-RT` são o contrato do gerador; os `-RT` passam por `comoNoWriter` antes de comparar |
| `gerar.test.ts` | Igualdade com o ACBr, XSD de cada CST, IBS/CBS/IS |
| `assinar.test.ts`, `status.test.ts`, `autorizar.test.ts` | Assinatura e XSD; status; `enviNFe`, recibo (103/105), `nfeProc`, `verificar`; emissão real |
| `evento.test.ts`, `inutilizar.test.ts`, `manifestar.test.ts`, `distribuicao.test.ts` | Eventos, consulta, cancelamento, CC-e, inutilização, manifestação e NSU, com envio simulado |
| `danfe.test.ts` | `montarDados` (inclusive os dados da reforma), PDF de uma e de várias páginas nos dois leiautes, dados adicionais longos, QR Code do `infNFeSupl` |
| `contingencia.test.ts` | `tpEmis` 2, 4, 5, 6 e 7 no XSD, envio ao SVC (autorização, recibo, consulta, cancelamento), DANFE de FS-DA e EPEC nos dois leiautes, evento EPEC no `envEPEC`/`procEPEC`; reais com `NFE_CONTINGENCIA=1` |
| `danfeEvento.test.ts` | Dados do PDF de cancelamento e CC-e, evento sem retorno, escolha do evento como o ACBr, `imprimir` (DANFE ou evento) |

### `bpe/` (BP-e TM)

| Arquivo | O que cobre |
|---|---|
| `apoio.ts` | `referencia()` (o objeto de `BPeTM-referencia.xml`), `comAssinatura` e `bpeReal(cert)` (o BP-e TM dos testes reais) |
| `BPeTM-referencia.xml` | Escrito à mão pelo writer e pelo XSD, a partir do demo do ACBr. **Contrato** do gerador |
| `servicos.test.ts` | URLs do `.ini` por UF (`Usar=`, SVRS, autorizador sem serviço) |
| `gerar.test.ts` | Igualdade com a referência, XSD, regras de omissão, IBS/CBS |
| `assinar.test.ts` | Assinatura verificável e XSD do BP-e TM assinado |
| `autorizar.test.ts` | `consStatServBPe`, `lerRetorno`, `bpeTMProc` no XSD, envio simulado; status e emissão reais |
| `evento.test.ts` | `consSitBPe`, `lerConsulta`, evento de cancelamento e `procEventoBPe` no XSD, envio simulado; consulta e cancelamento reais |
| `contingencia.test.ts` | Offline no XSD, envio do XML assinado, DABPe com `sign`; real com `BPE_CONTINGENCIA=1` |
| `dabpe.test.ts` | `montarDados` (chave, QR, URL de consulta), cancelamento, PDF de 1 e de 3 páginas em `saida/` |

### `nfse/` (NFS-e Padrão Nacional)

| Arquivo | O que cobre |
|---|---|
| `apoio.ts` | `referencia()` (o objeto de `DPS-referencia.xml`), `minima(tpAmb)` (a DPS mínima) e `simularSefin(status, corpo)` (troca `https.request` e responde JSON; desfaça com `restaurarSefaz` de `../nfe/apoio.ts`) |
| `DPS-referencia.xml` | A DPS do exemplo do ACBr levada para 1.01, no leiaute NT 009. **Contrato** do gerador |
| `NFSe-exemplo.xml` | NFS-e 1.00 do ACBr (`PadraoNacional_01-nfse.xml`), para a leitura do retorno e o DANFSe |
| `servicos.test.ts`, `gerar.test.ts` | URLs; igualdade com a referência, Id da DPS, os dois leiautes no XSD, regras de omissão |
| `emitir.test.ts`, `consultar.test.ts`, `cancelar.test.ts`, `distribuicao.test.ts` | Leitura do JSON (erros, alertas, maiúsculas, base64 dobrado) e envio simulado; os reais |
| `danfse.test.ts` | `montarDados` da 1.01 e da 1.00, PDF de uma página em `saida/`, XML mínimo e textos longos |

### `mdfe/` (MDF-e, modelo 58)

Os testes importam de `../../src/mdfe/`. O envio simulado usa `simularSefaz` de `../nfe/apoio.ts`.

| Arquivo | O que cobre |
|---|---|
| `apoio.ts` | `ref(nome)` e `REF` (a referência rodoviária), `referencia()` (o objeto do `REF`), `comAssinatura`, `infModalDe`, `validar`, `mdfeReal(cert)` (o MDF-e dos testes reais), `cteDoEmitente` (um `cteProc` de `saida/` para citar), `aguardarAutorizado` |
| `MDFe-referencia.xml`, `MDFe-aereo.xml`, `MDFe-aquav.xml`, `MDFe-ferrov.xml` | Escritos à mão pelo writer e pelo XSD, a partir do demo do ACBr (o ACBr não tem XML de MDF-e). **Contrato** do gerador, um por modal |
| `entradas.test.ts` | `acbrjs/mdfe` exporta exatamente a lista de nomes de valor do teste e a raiz `acbrjs` não exporta nenhum deles. Nome novo sem estar na lista falha |
| `servicos.test.ts`, `base.test.ts` | URLs do `.ini` (todas as UF no SVRS); XSD da referência e do modal |
| `gerarCabecalho.test.ts`, `gerarRodo.test.ts`, `gerarModais.test.ts` | Igualdade com as referências, XSD, `tpEmit`, omissões e limites do XSD |
| `autorizar.test.ts` | `lerRetorno`, `mdfeProc`, XML assinado reenviado, offline com `sign`, `verificar`, header SOAP; status real |
| `eventos.test.ts`, `eventosPagamento.test.ts` | Os 7 eventos no XSD de cada `detEvento`, envio simulado, `procEventoMDFe`; reais |
| `naoEncerrados.test.ts`, `distribuicao.test.ts` | Pedido, leitura do retorno, envio simulado; reais |
| `damdfe.test.ts`, `pdfEvento.test.ts` | `montarDados`, paginação por modal, FOLHA, tarjas, os 7 eventos; PDF em `saida/` |
| `servidor.test.ts` | Rotas `/mdfe/*`: trava `MDFE_PRODUCAO`, `tpAmb` só do documento da família na autorização, chave de outro modelo, `/mdfe/damdfe` |

`test/rest.test.ts` cobre o transporte REST (`requisitar`).

## Testes reais em homologação

Cada documento lê só as próprias variáveis, sem recuo para as de outro; sem a variável, o teste é pulado. `CTEOS_*` é do CT-e OS; `CTE_*`, do CT-e modelo 57; `MDFE_*`, do MDF-e.

CT-e modelo 57 (`test/cte/`), todos com `CTE_PFX` e `CTE_PFX_SENHA`. Rode com `node --env-file=.env --test --test-name-pattern=real …`:

| Teste | Liga com | Efeito na SEFAZ |
|---|---|---|
| Status (`autorizar.test.ts`) | só o certificado, opcional `CTE_UF` (padrão MG) | Consulta, sem efeito |
| Emissão (`autorizar.test.ts`) | `CTE_EMITIR=1`, `CTE_UF`, `CTE_IE`, `CTE_CMUN`, `CTE_XMUN` | **Cria um CT-e** e grava o `cteProc` em `saida/` |
| Contingência (`contingencia.test.ts`) | `CTE_CONTINGENCIA=1` + o cadastro da emissão | **Cria 3 CT-e** (offline, SVC-SP, EPEC + evento) |
| Entrega (`entrega.test.ts`) | `CTE_EVENTOS_ENTREGA=1`, `CTE_CHAVE`, `CTE_NPROT` | **Registra 4 eventos** (comprovante, insucesso e os cancelamentos) |
| Emitente (`eventosEmitente.test.ts`) | `CTE_EVENTOS_EMITENTE=1`, `CTE_CHAVE`, `CTE_NPROT` | **Registra** GTV; multimodal e vinculação voltam 679 e 1003 com o CT-e rodoviário de teste |
| Tomador (`eventosTomador.test.ts`) | `CTE_EVENTOS_TOMADOR=1` + o cadastro da emissão | **Cria um CT-e** com o titular como tomador e registra os eventos dele (crédito presumido: 513) |
| Simplificado (`simpAutorizar.test.ts`) | `CTE_SIMP_EMITIR=1` + o cadastro da emissão, opcional `CTE_SIMP_NFE` | **Cria um CT-e Simplificado** |
| Distribuição (`distribuicao.test.ts`) | `CTE_DISTRIBUICAO=1` | Uma consulta; repetir sem esperar 1 h leva ao 656 |
| Cadastro (`cadastro.test.ts`) | `CTE_CADASTRO=1` | Consulta, sem efeito |

O cancelamento e a CC-e são da família: o teste real deles está no OS (`CTEOS_CANCELAR`).

MDF-e (`test/mdfe/`), com `MDFE_PFX` e `MDFE_PFX_SENHA`, opcional `MDFE_UF` (padrão MG). A emissão pede também `MDFE_IE`, `MDFE_CMUN`, `MDFE_XMUN`, `MDFE_RNTRC` e `MDFE_PLACA` (a placa e o RNTRC dos testes são fictícios). Rode com `node --env-file=.env --test --test-name-pattern=real …`. **Todo teste de emissão termina encerrando ou cancelando** o MDF-e em `finally`; um MDF-e aberto bloqueia o próximo da mesma placa, e o que não fechar vai para `saida/mdfe-abertos.txt`:

| Teste | Liga com | Efeito na SEFAZ |
|---|---|---|
| Status (`autorizar.test.ts`) | só o certificado | Consulta, sem efeito |
| Não encerrados (`naoEncerrados.test.ts`) | só o certificado | Consulta, sem efeito (esperado 112 depois das emissões) |
| Emite, consulta e encerra; emite e cancela (`eventos.test.ts`) | `MDFE_EMITIR=1` + o cadastro | **Cria 2 MDF-e** e registra o evento de cada um |
| Offline transmitido depois (`eventos.test.ts`) | `MDFE_CONTINGENCIA=1` + o cadastro | **Cria um MDF-e** `tpEmis` 2 e o encerra |
| Condutor e DF-e (`eventos.test.ts`) | `MDFE_EVENTOS=1` + o cadastro | **Cria um MDF-e** e registra os eventos (a inclusão de DF-e volta 708) |
| Pagamento (`eventosPagamento.test.ts`) | `MDFE_EVENTOS=1` + o cadastro | **Cria um MDF-e** e registra os 3 eventos (110116 volta 723 e 110117, 748) |
| Distribuição (`distribuicao.test.ts`) | `MDFE_DISTRIBUICAO=1` | Uma consulta; repetir sem esperar 1 h leva ao 656 |

`MDFE_EVENTOS=1` liga dois arquivos (`eventos.test.ts` e `eventosPagamento.test.ts`) com a mesma placa, e o `node --test` roda arquivos em paralelo: **rode um arquivo por vez**, senão um MDF-e aberto bloqueia o outro.

O emitente é o titular do certificado. O CT-e citado no MDF-e de transportadora vem de um `cteProc` do mesmo emitente em `saida/` (`tpEmis` 1, `cStat` 100): CT-e de contingência dá 601.

CT-e OS (`test/cteos/`):

| Teste | Liga com | Efeito na SEFAZ |
|---|---|---|
| Certificado real (`assinar.test.ts`) | `CTEOS_PFX`, `CTEOS_PFX_SENHA` | Nenhum (só assina localmente) |
| Status (`status.test.ts`) | `CTEOS_PFX`, `CTEOS_PFX_SENHA`, opcional `CTEOS_UF` (padrão SP) | Consulta, sem efeito |
| Consulta (`evento.test.ts`) | `CTEOS_PFX`, `CTEOS_PFX_SENHA`, `CTEOS_CHAVE` | Consulta, sem efeito |
| Emissão (`autorizar.test.ts`) | `CTEOS_EMITIR=1` + `CTEOS_PFX`, `CTEOS_PFX_SENHA`, `CTEOS_UF` (padrão MG), `CTEOS_IE`, `CTEOS_CMUN`, `CTEOS_XMUN` | **Cria um CT-e OS** e grava o `cteOSProc` em `saida/` |
| Cancelamento (`evento.test.ts`) | `CTEOS_CANCELAR=1` + `CTEOS_PFX`, `CTEOS_PFX_SENHA`, `CTEOS_CHAVE`, `CTEOS_NPROT` | **Cancela o CT-e OS** |
| Contingência (`contingencia.test.ts`) | `CTEOS_CONTINGENCIA=1` + o cadastro da emissão | **Cria um CT-e OS offline** e tenta um no SVC-SP |

O emitente é o titular do certificado (`titular` em `test/apoio.ts`). IE, município e UF vêm das variáveis.

NF-e (`test/nfe/`), todos com `NFE_PFX` e `NFE_PFX_SENHA`:

| Teste | Liga com | Efeito na SEFAZ |
|---|---|---|
| Status (`status.test.ts`) | só o certificado, opcional `NFE_UF` (padrão MG) | Consulta, sem efeito |
| Consulta (`evento.test.ts`) | `NFE_CHAVE` | Consulta, sem efeito |
| Emissão (`autorizar.test.ts`) | `NFE_EMITIR=1`, `NFE_IE`, `NFE_CMUN`, `NFE_XMUN`, `NFE_CEP` | **Cria uma NF-e** (`nNF` do relógio) e grava o `nfeProc` em `saida/` |
| Cancelamento (`evento.test.ts`) | `NFE_CANCELAR=1`, `NFE_CHAVE`, `NFE_NPROT` | **Cancela a NF-e**. Recusa as chaves de `saida/reservadas.txt` |
| Inutilização (`inutilizar.test.ts`) | `NFE_INUTILIZAR=1`, `NFE_NNF` | **Inutiliza 1 número** da série 888 em MG, para sempre |
| Manifestação (`manifestar.test.ts`) | `NFE_MANIFESTAR=1`, `NFE_CHAVE`, opcional `NFE_TIPO` (padrão 210210) | **Registra o evento** no Ambiente Nacional |
| Distribuição (`distribuicao.test.ts`) | `NFE_DISTRIBUICAO=1` | Uma consulta; repetir sem esperar 1 h leva ao 656 |
| Contingência (`contingencia.test.ts`) | `NFE_CONTINGENCIA=1` + o cadastro da emissão | **Cria 3 NF-e** (FS-DA, EPEC + evento no AN, SVC-AN) e grava em `saida/` |

Na NF-e, o município tem de ser o do cadastro do emitente na SEFAZ-MG: com outro, MG rejeita com 480.

BP-e TM (`test/bpe/`), com o certificado do BP-e lido do `.env` (`BPETM_PFX`, `BPETM_PFX_SENHA`). Rode com `node --env-file=.env --test …`:

| Teste | Liga com | Efeito na SEFAZ |
|---|---|---|
| Status (`autorizar.test.ts`) | só o certificado, opcional `BPE_UF` (padrão MG) | Consulta, sem efeito |
| Emissão (`autorizar.test.ts`) | `BPE_EMITIR=1`, `BPE_IE`, `BPE_TAR`, `BPE_CMUN`, `BPE_XMUN`, `BPE_CEP` | **Cria um BP-e TM** (`nBP` do relógio) e grava o `bpeTMProc` em `saida/` |
| Consulta (`evento.test.ts`) | `BPE_CHAVE` | Consulta, sem efeito |
| Cancelamento (`evento.test.ts`) | `BPE_CANCELAR=1`, `BPE_CHAVE`, `BPE_NPROT` | **Cancela o BP-e TM**. Nunca uma chave de `saida/reservadas.txt` |
| Contingência (`contingencia.test.ts`) | `BPE_CONTINGENCIA=1` + o cadastro da emissão | **Cria um BP-e TM offline** e o transmite |

O emitente do BP-e é o titular do certificado (CNPJ e razão saem do CN). IE, TAR, município e CEP são os do cadastro dele em MG, no `.env`.

```bash
CTEOS_EMITIR=1 CTEOS_PFX=caminho/do/certificado.pfx CTEOS_PFX_SENHA=<senha> CTEOS_UF=MG CTEOS_IE=<ie> CTEOS_CMUN=<cMun> CTEOS_XMUN="<município>" node --test --test-name-pattern=emite test/cteos/autorizar.test.ts
```

NFS-e (`test/nfse/`), na produção restrita, com `NFSE_PFX`, `NFSE_PFX_SENHA` e `NFSE_IM` do `.env`. Rode com `node --env-file=.env --test …`:

| Teste | Liga com | Efeito na Sefin |
|---|---|---|
| Emissão (`emitir.test.ts`) | `NFSE_EMITIR=1`, `NFSE_CMUN` | **Cria uma NFS-e** (série 888, `nDPS` do relógio) e grava em `saida/` |
| Consulta (`consultar.test.ts`) | `NFSE_CHAVE` | Consulta a NFS-e, a DPS e o cancelamento, sem efeito |
| Cancelamento (`cancelar.test.ts`) | `NFSE_CANCELAR=1`, `NFSE_CHAVE` | **Cancela a NFS-e**, para sempre |
| Distribuição (`distribuicao.test.ts`) | `NFSE_DISTRIBUICAO=1` | Uma consulta na ADN desde o NSU 0, com `cnpjConsulta` do titular |

O prestador é o titular do certificado (CNPJ do CN). Município que exige a IM rejeita sem ela (E0116).

Use `--test-name-pattern` para rodar um teste real isolado.

## Padrões locais

- **Dados de teste partem de `referencia()`** e alteram só o necessário. É uma função: cada chamada devolve um objeto novo, então mutar é seguro.
- **XSD exige `Signature`**: valide com `comAssinatura(xml)` (XML não assinado) ou com o XML assinado de verdade.
- **Certificado de teste com data fixa**: `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'))`. Sem `agora` fixo, o teste quebra em 2030.
- **Retorno da SEFAZ de exemplo** é montado como string no próprio teste (veja `retorno()` em `cteos/autorizar.test.ts`), com `digVal` tirado do XML assinado.
- **Teste real imprime** `cStat`, `xMotivo` e protocolo com `console.log`, e o `xmlRetorno` inteiro quando falha.

## Pontos de atenção

- **A referência do ACBr reprova no XSD** em 2 campos: `infRespTec/email` (`email@mail`) e a IE do proprietário (15 dígitos). Testes de XSD trocam para `email@mail.com` e `12345678901234`. O teste de igualdade usa os originais.
- **Emissão real usa `nCT` derivado do relógio** (segundos desde 1970, módulo 999.999.999). Duas execuções no mesmo segundo dão duplicidade (539).
- **A emissão real exige IBS/CBS, tomador, `NroRegEstadual` e `dhViagem`** por regras de negócio de MG; cada um foi uma rejeição real (310, 757, 839, 837).
- **Testes reais conferem a série 888** antes de consultar ou cancelar (`serie888()` em `cteos/evento.test.ts`) e o teste de emissão afirma `tpAmb === '2'` e `serie === 888`.
- **`saida/`** é gerada pelo teste de emissão e está no `.gitignore`.

## Como modificar com segurança

### Antes de alterar

- [ ] O teste novo fala com a SEFAZ? Então precisa de `skip` por variável de ambiente, série 888 e `tpAmb: '2'` fixo.
- [ ] Vai mexer em `cteos/XMLCompleto_CTeOS_400.xml`? **Não.** É a saída do ACBr; editá-lo esconde diferenças do gerador.

### Depois de alterar

- [ ] `npm test` sem variáveis de ambiente: os reais ficam pulados (37 em 2026-12-17), o resto passa.
- [ ] `npm run typecheck` (os testes entram no `tsconfig`).
