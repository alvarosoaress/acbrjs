# Progresso do CT-e modelo 57

Atualize ao fim de cada sessão. O plano está em `planos/cte/00-visao-geral.md`.

## Estado

| # | Parte | Estado | Data |
|---|---|---|---|
| 01 | Separação do CT-e OS | pronta | 2026-12-16 |
| 02 | Base | pronta | 2026-12-16 |
| 03 | Gerador: cabeçalho | pronta | 2026-12-16 |
| 04 | Gerador: carga | — | |
| 05 | Gerador: modais | — | |
| 06 | Autorizar | — | |
| 07 | Contingência | — | |
| 08 | Eventos de entrega | — | |
| 09 | Eventos do emitente | — | |
| 10 | Eventos do tomador | — | |
| 11 | Simplificado | — | |
| 12 | Distribuição e cadastro | — | |
| 13 | DACTE retrato | — | |
| 14 | DACTE dos modais | — | |
| 15 | DACTE A5 e PDF de evento | — | |
| 16 | Acabamento | — | |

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

## Pendências

Nenhuma.
