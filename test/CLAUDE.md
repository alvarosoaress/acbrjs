# test/

## Propósito

Testes com `node:test` + `node:assert/strict`, sem framework. Duas camadas:

- **sem rede** (padrão de `npm test`): comparam com o XML do ACBr, validam no XSD, verificam assinatura e leem retornos de exemplo;
- **reais**: só rodam com variáveis de ambiente e falam com a SEFAZ de verdade. Sempre em homologação, nunca em produção.

Ver [`CLAUDE.md raiz`](../CLAUDE.md) (Regras de ouro #10 e #12) e [`src/CLAUDE.md`](../src/CLAUDE.md).

## Conteúdo principal

| Arquivo | O que cobre |
|---|---|
| `apoio.ts` | Não é teste. Os testes importam de `../src/comum/` ou `../src/cte/`; o nome do XSD leva a pasta (`'cte/cteOS_v4.00.xsd'`). Exporta `referencia()` (modelo com os dados do XML do ACBr), `REF` (o XML como texto), `comAssinatura()` (cola a `Signature` vazia da referência para passar no XSD), `validar` (= `validarXSD`), `pfxDeTeste(senha)` (PFX autoassinado 3DES, válido de 2024-01-01 a 2030-01-01) e `cteReal(cert)` (o CT-e OS dos testes reais) |
| `XMLCompleto_CTeOS_400.xml` | XML de referência gerado pelo ACBr. **Contrato** do gerador |
| `util.test.ts` | Chave e cDV da referência, fuso por UF, módulo 11, `gerarCodigo`, `dec`, `limparTexto` |
| `gerar.test.ts` | Igualdade com o XML do ACBr; XSD do CT-e OS e do rodoOS; `tpServ` 7; cCT sorteado; IBS/CBS (CST 000, todos os grupos opcionais, filtro de CST, `vTotDFe` obrigatório) |
| `assinar.test.ts` | Certificado (senha errada, vencido); assinatura verificável e que quebra se o XML muda; `DigestValue` recalculado à parte; estrutura idêntica à do ACBr; XSD; URL do QR Code; certificado real (opcional) |
| `soap.test.ts` | `urlServico` com `Usar=` e versões; envelope; `extrairResultado`; erro de conexão; status real (opcional) |
| `autorizar.test.ts` | `lerRetorno` (autorizado, rejeitado com e sem protocolo); `cteOSProc` no XSD; emissão real (opcional) |
| `evento.test.ts` | Evento de cancelamento (Id, CNPJ, cOrgao, XSD do evento e do `evCancCTe`); CC-e (Id, `nroItemAlterado`, XSD do `evCCeCTe`); `procEventoCTe` no XSD; `lerConsulta`; prefixo do MT; consulta e cancelamento reais (opcionais) |
| `avisos.test.ts` | Validadores de CNPJ, CPF, município e chave; `verificar`; `ErroDFe` com `tipo` |
| `contingencia.test.ts` | Comum (chave de contingência, `sign`, seções SVC, regra de `dhCont`/`xJust`); CT-e OS 2, 7 e 8 no XSD, QR com `sign`, envio ao SVC, DACTE offline; reais com `CTE_CONTINGENCIA=1` |
| `threads.test.ts` | PDF na worker thread: volta Buffer, leva o logo, devolve `ErroDFe` com `tipo` e não trava o event loop (comparado com `desenharDACTE`) |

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

`test/rest.test.ts` cobre o transporte REST (`requisitar`).

## Testes reais em homologação

| Teste | Liga com | Efeito na SEFAZ |
|---|---|---|
| Certificado real (`assinar.test.ts`) | `CTE_PFX`, `CTE_PFX_SENHA` | Nenhum (só assina localmente) |
| Status (`soap.test.ts`) | `CTE_PFX`, `CTE_PFX_SENHA`, opcional `CTE_UF` (padrão SP) | Consulta, sem efeito |
| Consulta (`evento.test.ts`) | `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_CHAVE` | Consulta, sem efeito |
| Emissão (`autorizar.test.ts`) | `CTE_EMITIR=1` + `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_UF`, `CTE_IE`, `CTE_CMUN`, `CTE_XMUN` | **Cria um CT-e** e grava o `cteOSProc` em `saida/` |
| Cancelamento (`evento.test.ts`) | `CTE_CANCELAR=1` + `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_CHAVE`, `CTE_NPROT` | **Cancela o CT-e** |
| Contingência (`contingencia.test.ts`) | `CTE_CONTINGENCIA=1` + o cadastro da emissão (sem `CTE_UF`/`CTE_IE`/`CTE_CMUN`/`CTE_XMUN`, MG e os `NFE_*`) | **Cria um CT-e offline** e tenta um no SVC-SP |

O emitente é o titular do certificado (`titular` em `test/apoio.ts`). IE, município e UF vêm das variáveis.

NF-e (`test/nfe/`), todos com `CTE_PFX` e `CTE_PFX_SENHA`:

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

BP-e TM (`test/bpe/`), com o certificado do BP-e lido do `.env` (`BPETM_PFX`, `BPETM_PFX_SENHA`; sem eles, recua para `CTE_PFX`). Rode com `node --env-file=.env --test …`:

| Teste | Liga com | Efeito na SEFAZ |
|---|---|---|
| Status (`autorizar.test.ts`) | só o certificado, opcional `BPE_UF` (padrão MG) | Consulta, sem efeito |
| Emissão (`autorizar.test.ts`) | `BPE_EMITIR=1`, `BPE_IE`, `BPE_TAR`, `BPE_CMUN`, `BPE_XMUN`, `BPE_CEP` | **Cria um BP-e TM** (`nBP` do relógio) e grava o `bpeTMProc` em `saida/` |
| Consulta (`evento.test.ts`) | `BPE_CHAVE` | Consulta, sem efeito |
| Cancelamento (`evento.test.ts`) | `BPE_CANCELAR=1`, `BPE_CHAVE`, `BPE_NPROT` | **Cancela o BP-e TM**. Nunca uma chave de `saida/reservadas.txt` |
| Contingência (`contingencia.test.ts`) | `BPE_CONTINGENCIA=1` + o cadastro da emissão | **Cria um BP-e TM offline** e o transmite |

O emitente do BP-e é o titular do certificado (CNPJ e razão saem do CN). IE, TAR, município e CEP são os do cadastro dele em MG, no `.env`.

```bash
CTE_EMITIR=1 CTE_PFX=caminho/do/certificado.pfx CTE_PFX_SENHA=<senha> CTE_UF=MG CTE_IE=<ie> CTE_CMUN=<cMun> CTE_XMUN="<município>" node --test --test-name-pattern=emite test/autorizar.test.ts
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
- **Retorno da SEFAZ de exemplo** é montado como string no próprio teste (veja `retorno()` em `autorizar.test.ts`), com `digVal` tirado do XML assinado.
- **Teste real imprime** `cStat`, `xMotivo` e protocolo com `console.log`, e o `xmlRetorno` inteiro quando falha.

## Pontos de atenção

- **A referência do ACBr reprova no XSD** em 2 campos: `infRespTec/email` (`email@mail`) e a IE do proprietário (15 dígitos). Testes de XSD trocam para `email@mail.com` e `12345678901234`. O teste de igualdade usa os originais.
- **Emissão real usa `nCT` derivado do relógio** (segundos desde 1970, módulo 999.999.999). Duas execuções no mesmo segundo dão duplicidade (539).
- **A emissão real exige IBS/CBS, tomador, `NroRegEstadual` e `dhViagem`** por regras de negócio de MG; cada um foi uma rejeição real (310, 757, 839, 837).
- **Testes reais conferem a série 888** antes de consultar ou cancelar (`serie888()` em `evento.test.ts`) e o teste de emissão afirma `tpAmb === '2'` e `serie === 888`.
- **`saida/`** é gerada pelo teste de emissão e está no `.gitignore`.

## Como modificar com segurança

### Antes de alterar

- [ ] O teste novo fala com a SEFAZ? Então precisa de `skip` por variável de ambiente, série 888 e `tpAmb: '2'` fixo.
- [ ] Vai mexer em `XMLCompleto_CTeOS_400.xml`? **Não.** É a saída do ACBr; editá-lo esconde diferenças do gerador.

### Depois de alterar

- [ ] `npm test` sem variáveis de ambiente: os reais ficam pulados (26 em 2026-12-10), o resto passa.
- [ ] `npm run typecheck` (os testes entram no `tsconfig`).
