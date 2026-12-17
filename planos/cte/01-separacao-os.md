# Parte 01: separar o CT-e OS

**Objetivo:** o CT-e OS passa a viver em `src/cte/os/`, com a entrada `acbrjs/cteos`. O que os dois modelos usam fica em `src/cte/`, a raiz `acbrjs` fica só com o comum, e cada documento lê só as próprias variáveis de ambiente. Nenhum comportamento muda.

**Pré-requisito:** nenhum. Esta parte cria `planos/cte/PROGRESSO.md`.

## Ler antes

- `planos/cte/00-visao-geral.md`: §Pastas e entradas, §API HTTP, §Testes reais
- `src/index.ts` (10 linhas) e `src/cte/index.ts` (12 linhas): o que é público hoje
- `src/cte/gerar.ts`: funções privadas `doc :18`, `ie :24`, `endereco :26`, `digitos`/`alfanum :15-16`, `gerarToma :84`, `gerarICMS :96`, `ajustes`/`gerarTribSN`/`gerarIBSCBS :162-220` (filtro de CST em `:175-176`); grupos montados dentro de `gerarCTeOS`: compl `:291`, emit `:299`, vPrest `:311`, autXML `:329`, infRespTec `:330`
- `src/cte/model.ts`: tipos comuns (`Compl :71`, `Endereco :85`, `Emit :96`, `Documento :116`, `VPrest :130`, `ICMS :142`, `ICMSUFFim :151`, `Imp :169`, `IBSCBS…  :180-244`, `Pgto :247`, `Cobr :297`, `InfRespTec :321`) e os só do OS (`CTeOS :328`, `InfCTeNorm :308`, `RodoOS :276`…)
- `src/cte/cancelar.ts:37-93`: `gerarEvento`, `enviarEvento`, `lerRetornoEvento` (vão para `evento.ts`)
- `src/cte/status.ts:26`, `consultar.ts:23`, `cancelar.ts:65`: `urlServico('CTeOS', …)`
- `src/servidor.ts` (77 linhas): rotas, `CTE_PRODUCAO :63`
- `test/apoio.ts`: genéricos (`pfxDeTeste :77`, `titular :95`, `reservada :102`, `validar`) usados por `test/nfe/` e `test/bpe/`; os do OS (`referencia :12`, `REF :73`, `comAssinatura :74`, `cteReal :114`)
- `package.json` `exports`; `tsconfig.build.json` (exclui `src/servidor.ts`)

## Interfaces

- **Consome:** nada de outra parte.
- **Produz** (as partes 02 em diante dependem destes nomes):
  - `src/cte/tipos.ts`: `Endereco`, `Emit`, `Documento`, `VPrest`, `Comp`, `ICMS` e variantes, `ICMSUFFim`, a família `IBSCBS`, `CompraGov`, `Pgto`, `Cobr`, `InfRespTec`, `DataISO`, `UF`
  - `src/cte/grupos.ts`: `OB`, `V2`, `OB2`, `OB4`, `digitos`, `alfanum`, `doc`, `ie`, `endereco`, `gerarICMS(i: ICMS): string`, `gerarIBSCBS(i: IBSCBS, sn: RegrasSN, csts: readonly string[]): string`, `gerarTribSN`, `gerarEmit(emit: Emit): string`, `gerarVPrest(v: VPrest): string`, `gerarAutXML(lista: Documento[] | undefined): string`, `gerarInfRespTec(r: InfRespTec | undefined): string`
  - `src/cte/evento.ts`: `gerarEvento(chave, tpAmb, tpEvento, nSeq, det, dhEvento?)`, `enviarEvento(xml, chave, tpAmb, cert, timeoutMs?, svc?): Promise<RetornoEvento>`, `lerRetornoEvento(xmlRetorno, xmlEvento): RetornoEvento`, `type RetornoEvento`
  - `src/cte/cancelar.ts`: `cancelar`, `gerarEventoCancelamento`, `type PedidoCancelamento`, `type Cancelamento = RetornoEvento`
  - `src/cte/qrcode.ts`, `status.ts`, `consultar.ts`, `cce.ts`: mesmas assinaturas de hoje
  - `src/cte/os/index.ts` (`acbrjs/cteos`): os mesmos nomes que `src/cte/index.ts` exporta hoje
  - `src/cte/index.ts` (`acbrjs/cte`): por enquanto, só a família (`statusServico`, `consultar`, `cancelar`, `cartaCorrecao`, `gerarEventoCCe`, `adicionarQRCode`, `chaveDoXML` e os tipos deles)
  - `test/cteos/apoio.ts`: `referencia`, `REF`, `comAssinatura`, `cteReal`. `test/apoio.ts` fica com `pfxDeTeste`, `titular`, `reservada`, `validar`

## Entregas

1. **Módulos da família em `src/cte/`:**
   - `tipos.ts` com os tipos da lista acima, movidos de `model.ts` sem mudar nenhum campo.
   - `grupos.ts` com as funções da lista acima. As que hoje estão inline em `gerarCTeOS` viram funções com o mesmo texto de saída. `gerarIBSCBS` recebe a lista de CST que libera o `gIBSCBS`; o OS passa `['000', '200', '222']`.
   - `evento.ts` com o que sai de `cancelar.ts`. `RetornoEvento` tem os campos do `Cancelamento` de hoje.
   - `status.ts`, `consultar.ts` e `evento.ts` passam a chamar `urlServico('CTe', …)`. As seções `CTeOS_*` só redirecionam com `Usar=` para `CTe_*`, então as URLs não mudam; o teste da entrega 7 prova isso.
2. **OS em `src/cte/os/`:** mover com `git mv` `model.ts` (só o que é do OS, importando `../tipos.ts`), `gerar.ts` (importando `../grupos.ts`), `autorizar.ts`, `avisos.ts`, `xsd.ts`, `dacte.ts`, `dacteLayout.ts`. Imports de `../comum/` viram `../../comum/`. `src/cte/os/` importa de `src/cte/` só os módulos da entrega 1; `src/cte/` nunca importa de `src/cte/os/`. O `autorizar` do OS continua com `'CTeOS'`/`CTeRecepcaoOS`.
3. **Entradas:**
   - `src/cte/os/index.ts`: os mesmos `export` de hoje (`gerarCTeOS`, `adicionarQRCode`, `chaveDoXML`, `autorizar`, `gerarAssinado`, `consultar`, `cancelar`, `cartaCorrecao`, `gerarEventoCCe`, `statusServico`, `verificar`, `validarCTeOS`, `gerarDACTE` e os tipos), mais `export type *` de `./model.ts` e `../tipos.ts`.
   - `src/cte/index.ts`: só a família, com comentário de que o modelo 57 entra a partir da parte 02.
   - `src/index.ts`: tirar `export * from './cte/index.ts'`. O resto fica (inclusive o apelido `ErroCTe`).
   - `package.json` `exports`: acrescentar `"./cteos": { "types": "./dist/cte/os/index.d.ts", "default": "./dist/cte/os/index.js" }`.
4. **`src/servidor.ts`:**
   - Importar de `./cte/os/index.ts` e `./index.ts`.
   - A trava passa a ler `CTEOS_PRODUCAO`, e a mensagem cita `CTEOS_PRODUCAO=1`.
   - `/consultar` e `/cancelar` recusam com `ErroDFe('validacao', 'Chave não é de CT-e OS (modelo 67): …')` a chave cujas posições 21-22 não são `67`.
5. **Testes:**
   - `test/apoio.ts` fica só com o genérico. O que é do OS vai para `test/cteos/apoio.ts`, com `XMLCompleto_CTeOS_400.xml`.
   - `git mv` para `test/cteos/`: `gerar`, `assinar`, `autorizar`, `avisos`, `contingencia`, `dacte`, `evento`. Os imports passam a vir de `../../src/cte/os/` ou `../../src/cte/`.
   - O teste real de status sai de `test/soap.test.ts` e vai para `test/cteos/status.test.ts`.
   - `soap`, `util`, `xsd`, `rest`, `threads` e `servidor` ficam em `test/`. O tipo `UF` vem de `../src/comum/util.ts`, e o `REF`, de `./cteos/apoio.ts`.
6. **Variáveis sem compartilhamento** (tabela em `00` §Testes reais):
   - **OS:** nos testes de `test/cteos/`, toda `CTE_*` vira `CTEOS_*` (`PFX`, `PFX_SENHA`, `UF`, `IE`, `CMUN`, `XMUN`, `EMITIR`, `CANCELAR`, `CHAVE`, `NPROT`, `CONTINGENCIA`). `cteReal` perde o recuo para `NFE_IE`/`NFE_CMUN`/`NFE_XMUN`.
   - **NF-e:** `test/nfe/*` trocam `CTE_PFX`/`CTE_PFX_SENHA` por `NFE_PFX`/`NFE_PFX_SENHA`.
   - **BP-e:** `test/bpe/autorizar.test.ts:65-66` e `test/bpe/contingencia.test.ts:61-62` perdem o `?? process.env.CTE_PFX…`.
   - **Servidor:** `test/servidor.test.ts:33-34` usa `CTEOS_PRODUCAO`.
   - **`.env.example`:** seção do CT-e OS com `CTEOS_*`, seção do CT-e (modelo 57) com `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_PRODUCAO` e o cadastro, ainda sem uso, comentada como "a partir da parte 06". A NF-e ganha `NFE_PFX`/`NFE_PFX_SENHA`; somem os comentários "usa o certificado de CTE_PFX".
7. **Documentação:**
   - `CLAUDE.md`: Estrutura, Como rodar, Publicar, variáveis e Nunca sem aprovação. `ErroCTe` continua apelido.
   - `src/CLAUDE.md`: mapa com `cte/` (família) e `cte/os/`, e a regra de import entre os dois.
   - `test/CLAUDE.md`: `test/cteos/` e a tabela de variáveis.
   - `README.md`: imports do OS de `acbrjs/cteos` (`:52`, `:447`) e `CTEOS_PRODUCAO` (`:413`).
   - `.claude/skills/atualizar-acbr/SKILL.md:26`: `src/cte/os/` e `src/cte/`.
   - `CHANGELOG.md`: seção `## [Não publicado]` com `### Quebras`:
     - o OS sai da raiz e de `acbrjs/cte` (`from 'acbrjs'` / `'acbrjs/cte'` → `'acbrjs/cteos'`);
     - `CTE_PRODUCAO` → `CTEOS_PRODUCAO` no servidor;
     - `/consultar` e `/cancelar` do servidor recusam chave que não seja de modelo 67.

   `PROGRESSO.md` e os planos concluídos não mudam (são histórico).

## Testes

- **Contrato:** `test/cteos/gerar.test.ts` "gera o mesmo XML do ACBr" verde, sem mudar a referência nem o teste.
- **`test/cte/servicos.test.ts` (novo):** para toda UF de `codigoDaUF` e mais `SVRS`, `SVC-RS` e `SVC-SP`, nos dois ambientes, `urlServico('CTe', uf, amb, s)` é igual a `urlServico('CTeOS', uf, amb, s)` para `s` em `CTeStatusServico`, `CTeConsultaProtocolo` e `RecepcaoEvento`. Quando os dois lançam, a mensagem de erro é a mesma.
- **`test/cte/entradas.test.ts` (novo):** `import * as raiz from '../../src/index.ts'` não tem `autorizar`, `gerarCTeOS` nem `gerarDACTE`, e tem `lerCertificado` e `ErroCTe`; `import * as os from '../../src/cte/os/index.ts'` tem os 13 nomes de valor da entrega 3; `src/cte/index.ts` tem `statusServico`, `consultar`, `cancelar` e `cartaCorrecao`, e não tem `gerarCTeOS`.
- **`test/servidor.test.ts`:** com `CTEOS_PRODUCAO` ausente, `tpAmb 1` volta 422 com `CTEOS_PRODUCAO` na mensagem. `/consultar` com uma chave de modelo 57 volta 422 sem chamar a rede (Foco de revisão).
- **Contagem:** `npm test` mostra o mesmo número de testes que antes da parte, mais os novos. Anote os dois números em `PROGRESSO.md`.

## Passos

- [ ] Rodar `npm test` e anotar o total de testes, aprovados e pulados de hoje.
- [ ] Escrever `test/cte/servicos.test.ts` e `test/cte/entradas.test.ts`; rodar `node --test test/cte/*.test.ts` e ver falhar (os módulos não existem).
- [ ] Entrega 1: `tipos.ts`, `grupos.ts`, `evento.ts`; `npm test` verde, inclusive o contrato do OS.
- [ ] Entrega 2: `git mv` dos arquivos do OS para `src/cte/os/`, com imports ajustados; `npm run typecheck` limpo.
- [ ] Entrega 3: entradas e `package.json`; `node --test test/cte/*.test.ts` verde.
- [ ] Entrega 5: mover testes e dividir `test/apoio.ts`; `npm test` verde.
- [ ] Entrega 4: servidor, com o teste da recusa de chave escrito antes; `node --test test/servidor.test.ts` verde.
- [ ] Entrega 6: variáveis. Conferir com `git grep -n "CTE_" -- test/nfe test/bpe test/cteos src/servidor.ts` que só sobram `CTEOS_*` no OS e nenhum `CTE_` na NF-e e no BP-e.
- [ ] `npm test`, `npm run typecheck` e `npm run build`. Conferir que `dist/cte/os/index.js` e `dist/cte/os/index.d.ts` existem.
- [ ] Entrega 7: documentação. Exemplos do `README` sem erro no `tsc`.
- [ ] Criar `planos/cte/PROGRESSO.md`: tabela de partes, contagem de testes antes e depois, e §Desvios vazio.
- [ ] `git diff --cached` sem dado real (regra 15). Commit: `refactor: separa o CT-e OS em acbrjs/cteos`.
- [ ] Mandar ao usuário a lista das variáveis do `.env` dele a renomear (`CTE_*` do OS → `CTEOS_*`, `CTE_PRODUCAO` → `CTEOS_PRODUCAO`) e a criar (`NFE_PFX`, `NFE_PFX_SENHA`).

## Fora desta parte

Qualquer código do modelo 57; extrair bandas do DACTE (parte 13); rotas `/cte/*` (partes 06 e 13); publicar no npm.

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes. O contrato do OS passa sem mudar nada. Nenhum teste do OS some: a contagem só sobe. Variáveis sem compartilhamento. `PROGRESSO.md` criado.
