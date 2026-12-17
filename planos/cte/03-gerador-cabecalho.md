# Parte 03: gerador do cabeçalho do CT-e 57

**Objetivo:** `gerarCTe(cte)` gera o XML sem assinatura do CT-e modelo 57 do `ide` até o `imp`, mais `pgtoVinc`, `infCteComp` (complementar), `autXML` e `infRespTec`. O `infCTeNorm` (tpCTe 0 e 3) entra na parte 04.

**Pré-requisito:** partes 01 e 02 prontas em `planos/cte/PROGRESSO.md`.

## Ler antes

- `planos/cte/00-visao-geral.md`: §Geração, §Divergências, §Contratos de teste, §Foco de revisão
- `planos/cte/01-separacao-os.md` (nomes de `grupos.ts`) e `02-base.md` (`model.ts`: `Ide`, `Toma`, `ComplCTe`, `EmitCTe`, `Participante`, `ICMS60`, `Imp`)
- `src/cte/gerar.ts` do OS (hoje; a parte 01 o leva para `src/cte/os/gerar.ts`): `gerarIde :39-82` (`gCompraGov`/`tpPagAnt`/`gPagAntecipado`/`gMultaJuros` em `:72-80`), `gerarToma :84`, `gerarImp :126`, compl `:291`, emit `:299`, vPrest `:311`, pgtoVinc `:320`, autXML `:329`, infRespTec `:330`, raiz `:338`
- `src/comum/xml.ts`: `tag :17`, `contingencia :31`, `grupo :42`
- `test/cte/apoio.ts` (parte 02): `REF`, `referencia()`, `comAssinatura`, `ref(nome)`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\Base\ACBrCTe.XmlWriter.pas`:

| Linhas | O quê |
|---|---|
| 447-560 | `Gerar_InfCTe`; ramo do 57 em `:520-560`: rem, exped, receb, dest, vPrest, imp, pgtoVinc, infCTeNorm, infCteComp, autXML, infRespTec |
| 562-789 | `Gerar_Ide`. Só no 57: `indGlobalizado` `:626-632`, `retira`/`xDetRetira` `:727-731`, `indIEToma` depois deles `:735`, toma3/toma4 `:749-750`, `dhCont`/`xJust` `:762-776` |
| 800-974 | `Gerar_Compl`; ramo do 57 `:920-974` (ordem: xCaracAd, xCaracSer, xEmi, fluxo, Entrega, origCalc, destCalc, xObs, ObsCont, ObsFisco) |
| 976-1020 | `Gerar_Emit`: `IEST` só no 57 (`:992`), `CRT` obrigatório no 4.00, `tpRegimeIBSCBS` |
| 1064-1124 | `Gerar_Toma03`/`Gerar_Toma4`: toma4 com `cPais` ≠ 1058 leva `CNPJ` `00000000000000` |
| 1197-1337 | `Gerar_Fluxo`, `Gerar_Entrega` (`semData`/`comData`/`noPeriodo`, `semHora`/`comHora`/`noInter`) |
| 1388-1435 | `Gerar_vPrest` e `Comp` (só com `xNome` e `vComp` ≠ 0) |
| 1437-1691 | `Gerar_Imp`, ICMS (`ICMS60` em `:1547`), `Gerar_ICMSUFFim :1656`. O 57 não tem `infTribFed` |
| 2673-2700 | `Gerar_InfCTeComp10` |
| 2726-2906 | `Gerar_Rem`, `Gerar_Dest`, `Gerar_Exped`, `Gerar_Receb`; `xNome` de homologação (`xRazao4`, `ACBrCTe.Consts.pas:46`) |
| 4485-4531 | `Gerar_autXML`, `Gerar_infRespTec` (CSRT fora, como no OS) |
| `..\ACBrDFe.RTC.XmlWriter.pas:413-430` | `Gerar_IBSCBSCTe`: `gIBSCBS` só com CST 000 e 200 |

XSD (`cteTiposBasico_v4.00.xsd`): `ide` 2814 (`retira` 3079, `indIEToma` 3103, `toma3` 3121, `toma4` 3150, `dhCont` 3242), `compl` 3309 (`Entrega` 3420), `emit` 3706, `rem` 3810, `dest` 4002, `vPrest` 4074, `imp` 4124, `pgtoVinc` 4216, `infCteComp` 5036, `TEndereco` 6572.

## Interfaces

- **Consome:** `CTe`, `Ide`, `Toma`, `ComplCTe`, `EmitCTe`, `Participante`, `EnderecoPais`, `ICMS60`, `Imp` (`model.ts`, 02); `OB`, `V2`, `OB2`, `OB4`, `digitos`, `alfanum`, `doc`, `ie`, `endereco`, `gerarICMS`, `gerarIBSCBS(i, sn, csts)`, `gerarVPrest`, `gerarAutXML`, `gerarInfRespTec` (`grupos.ts`, 01); `tag`, `grupo`, `contingencia`; `gerarChave`, `gerarCodigo`, `dataHoraUF`, `ufDoCodigo`, `regrasSN` (`comum/util.ts`).
- **Produz** (`src/cte/cabecalho.ts`, exportados porque o Simplificado, parte 11, reaproveita):
  - `XNOME_HOMOLOGACAO = 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL'`
  - `gerarCabecalho(cte: CTe, cCT: number, cDV: string): string`: de `<ide>` até `</pgtoVinc>`, sem `infCTeNorm`
  - `gerarIde(ide: Ide, cCT: number, cDV: string): string`, `gerarIdeReforma(ide: Pick<Ide, 'gCompraGov' | 'tpPagAnt' | 'gPagAntecipado' | 'gMultaJuros'>): string`
  - `gerarToma(t: Toma): string` (`toma3` ou `toma4`), `gerarEnderecoPais(nome: string, e: EnderecoPais): string`
  - `gerarCompl(c: ComplCTe | undefined): string`, `gerarFluxo(f: Fluxo | undefined): string`
  - `gerarEmitCTe(e: EmitCTe): string`, `gerarParticipante(nome: 'rem' | 'exped' | 'receb' | 'dest', p: Participante | undefined, tpAmb: '1' | '2'): string`
  - `gerarICMSCTe(i: ICMS | ICMS60): string`, `gerarICMSUFFim(u: ICMSUFFim | undefined, ctx: { UFIni: string; UFFim: string; indIEToma: string }): string`, `gerarImp(imp: Imp, cte: Pick<CTe, 'ide' | 'emit'>): string`
  - `gerarPgtoVinc(p: Pgto[] | undefined): string`, `gerarInfCteComp(chaves: string[] | undefined): string`
- **Produz** (`src/cte/gerar.ts`): `gerarCTe(cte: CTe): string`. Raiz `<CTe xmlns="http://www.portalfiscal.inf.br/cte">` sem `versao`; `infCte` com `versao="4.00" Id="CTe<chave>"`.

## Entregas

1. **`gerarCTe`** (`gerar.ts`): `cCT = ide.cCT || gerarCodigo(ide.nCT)`; chave por `gerarChave` com `modelo: 57`; ordem `gerarCabecalho`, depois `infCteComp` se `tpCTe` `'1'` (1 a 10, senão `ErroDFe('validacao')`), `autXML`, `infRespTec`. `tpCTe` `'0'`/`'3'`: nesta parte lança `ErroDFe('validacao', 'infCTeNorm entra na parte 04')`; a 04 troca essa linha.
2. **`gerarIde`**: ordem do XSD, não a do OS: `cUF, cCT, CFOP, natOp, mod 57, serie, nCT, dhEmi, tpImp, tpEmis, cDV, tpAmb, tpCTe, procEmi, verProc, indGlobalizado, cMunEnv, xMunEnv, UFEnv, modal, tpServ, cMunIni…UFFim, retira, xDetRetira, indIEToma, toma3|toma4, dhCont, xJust` e `gerarIdeReforma`. `contingencia(ide, uf, ide.tpEmis === '2')`, a regra do OS. `indGlobalizado` sai só com `'1'`; o alerta da NT 2026.004 fica no `verificar` (06).
3. **`gerarToma`:** `toma` `'0'`..`'3'` → `<toma3><toma>N</toma></toma3>`; `'4'` → `toma4` (`toma, CNPJ|CPF, IE, xNome, xFant, fone, enderToma, email`). O gerador decide a tag; o ACBr decide por `Toma4.xNome` vazio (`:1064`).
4. **`gerarEnderecoPais`** e documento do participante: `cPais` ausente vale `1058` e sai `<cPais>1058</cPais>` (como o ACBr, `:1099`). Com `cPais` ≠ `1058`: `cMun` `9999999`, `xMun` `EXTERIOR`, `UF` `EX` (`AjustarMunicipioUF`, `:330`) e `<CNPJ>00000000000000</CNPJ>`, mesmo com CPF informado. Participante sem CNPJ nem CPF também leva 14 zeros (o ACBr completa com zeros, `ACBrXmlWriter.pas:155`).
5. **`gerarParticipante`:** `rem` (com `xFant`), `exped`, `receb`, `dest` (com `ISUF` entre `fone` e `enderDest`); ender: `enderReme`, `enderExped`, `enderReceb`, `enderDest`. Com `tpAmb '2'` o `xNome` vira `XNOME_HOMOLOGACAO` (o `toma4` não: só o Simplificado troca o tomador).
6. **`gerarCompl`:** ordem do XSD; `fluxo` com `pass` repetido (`<pass><xPass>`); `Entrega` pelo `tpPer`/`tpHor`: `'0'` → `semData`/`semHora`; `'1'`..`'3'` → `comData` (`tpPer`, `dProg`) / `comHora` (`tpHor`, `hProg`); `'4'` → `noPeriodo` (`dIni`, `dFim`) / `noInter` (`hIni`, `hFim`). `ObsCont`/`ObsFisco` como no OS (`xCampo` atributo).
7. **`gerarEmitCTe`:** `CNPJ|CPF`, `IE` opcional, `IEST`, `xNome`, `xFant`, `enderEmit` (com `fone`), `CRT`, `ISUFEmit`, `tpRegimeIBSCBS`. Função própria: o `gerarEmit` da 01 exige CNPJ e IE e é do OS.
8. **`gerarICMSCTe`:** `ICMS60` (`CST, vBCSTRet, vICMSSTRet, pICMSSTRet, vCred, vICMSDeson+cBenef` com `vICMSDeson > 0`, todos `OB2` menos `vCred`); os outros vão a `gerarICMS` da 01. **`gerarICMSUFFim`:** grupo informado sempre sai (como o OS); sem ele, sai zerado se `UFIni ≠ UFFim` e `indIEToma '9'`.
9. **`gerarImp`:** `ICMS, vTotTrib, infAdFisco, ICMSUFFim, IBSCBS` (`gerarIBSCBS(i, regrasSN(emit.CRT, emit.tpRegimeIBSCBS, emit.regrasNT2026005), ['000', '200'])`), `vTotDFe` (`OB2` se há `IBSCBS`). Sem `infTribFed`.
10. **`gerarPgtoVinc`, `gerarInfCteComp`:** iguais ao OS (`nPag` e `idTransacao` atributos); `infCteComp` por `<infCteComp><chCTe>`. `vPrest`, `autXML`, `infRespTec` vêm de `grupos.ts`.

**Divergências do 00 que caem aqui** (registre cada uma em `PROGRESSO.md` §Desvios): `emit` com CPF (o ACBr só gera CNPJ); `emit/IE` opcional (ACBr: obrigatório; XSD `:3728`); `CEP` opcional no endereço; `dhCont`/`xJust` só com `tpEmis` 2; `indGlobalizado` (alerta fora do gerador); `ICMSUFFim` informado e zerado sai (o ACBr o omite).

## Testes

`test/cte/gerarCabecalho.test.ts`. `ref = (p: Partial<CTe>): CTe => ({ ...referencia(), ...p })`.

- **"cabeçalho igual ao do ACBr"**: `gerarCabecalho(referencia(), 12194217, '0')` é igual ao trecho de `REF` de `<ide>` até `</imp>`.
- **"imp igual ao de cada XMLGrupoICMS*"**: para os 7 arquivos, troque `imp` (valores do arquivo: `ICMS00` vBC 1000, pICMS 10, vICMS 100; `ICMS20` pRedBC 5, vICMS 95; `ICMS45` CST 40; `ICMS60` vBCSTRet 1000, vICMSSTRet 100, pICMSSTRet 10, vCred 50; `ICMS90` com vCred 50; `ICMSOutraUF`; `ICMSSN` indSN 1; os de 00 e 90 ainda com `vTotTrib` 17 e o `infAdFisco` do arquivo): o `<imp>…</imp>` gerado é igual ao do arquivo.
- **"complementar: infCteComp, autXML e infRespTec iguais ao XMLCompleto_CTe_Comp_400"**: `tpCTe '1'`, sem `infCTeNorm`, 3 chaves, 2 `autXML`, `infRespTec` do arquivo: o XML gerado de `<infCteComp>` ao fim é igual ao do arquivo (que não traz `ide`).
- **"complementar passa no XSD"**: `validar(comAssinatura(xml), 'cte/cte_v4.00.xsd')` é `[]`; `<mod>57</mod>`; Id com `57` nas posições 20-21 da chave e `cCT` 12194217 no fim (`chaveDoXML`, família).
- **"toma 0 a 3 saem em toma3"**: `toma: { toma: '2' }` → `<toma3><toma>2</toma></toma3>`, sem `toma4`; XSD `[]`.
- **"tomador estrangeiro (Foco)"**: `toma4` com `UF: 'EX'`, `cPais: '0032'`, `xPais: 'ARGENTINA'`, sem CNPJ e CPF, `cMun`/`xMun` quaisquer: sai `<CNPJ>00000000000000</CNPJ>`, `<cMun>9999999</cMun><xMun>EXTERIOR</xMun>`, `<UF>EX</UF><cPais>0032</cPais>`; XSD `[]`. Sem `cPais`: sai `<cPais>1058</cPais>`.
- **"homologação troca o xNome de rem, exped, receb e dest"**: `tpAmb '2'`: 4 ocorrências de `XNOME_HOMOLOGACAO` e o `xNome` do `toma4` intacto; com `tpAmb '1'`, os nomes informados.
- **"valor zero sai 0.00 (Foco)"**: `vTPrest 0`, `vRec 0`, um `Comp` com `vComp 0`: `<vTPrest>0.00</vTPrest>`, `<vRec>0.00</vRec>`, sem `<Comp>`; XSD `[]`.
- **"IBS/CBS: gIBSCBS só com CST 000 e 200"**: CST `000` e `200` geram `<gIBSCBS>`; `222` não (o OS gera); sem `vTotDFe` lança `/vTotDFe/`; com ele sai `<vTotDFe>`.
- **"ICMSUFFim zerado"**: `UFIni 'MG'`, `UFFim 'BA'`, `indIEToma '9'`, `imp` sem `ICMSUFFim` → grupo com 7 tags `0.00`.
- **"dhCont e xJust só no offline"**: `tpEmis '2'` com os dois → saem depois de `</toma4>`; `tpEmis '7'` com `dhCont` → `ErroDFe` `/não podem ser informados/`.
- **"compl: fluxo, Entrega e ordem"**: `xCaracAd`, `fluxo { xOrig, pass ['A', 'B'], xDest, xRota }`, `Entrega` (`comData` `tpPer '1'` `dProg '2024-02-01'`; `noInter` `hIni '08:00:00'` `hFim '12:00:00'`), `origCalc`, `xObs`: a string exata na ordem do XSD; XSD `[]`.
- **"emit com CPF, sem IE e com IEST"**: `<CPF>` no lugar de `<CNPJ>`, sem `<IE>`; `IEST` depois de `IE`; XSD `[]`.
- **"indGlobalizado sai antes de cMunEnv"**: `'1'` → `</verProc><indGlobalizado>1</indGlobalizado><cMunEnv>`.
- **"tpCTe 0 sem infCTeNorm"**: `ErroDFe('validacao')` `/infCTeNorm/` (a 04 troca por "obrigatório").

## Passos

- [ ] Escrever `test/cte/gerarCabecalho.test.ts`.
- [ ] `node --test test/cte/gerarCabecalho.test.ts`: falha (módulos ausentes).
- [ ] `src/cte/cabecalho.ts` na ordem das entregas 2 a 10; `src/cte/gerar.ts` (entrega 1).
- [ ] `node --test test/cte/gerarCabecalho.test.ts`: passa.
- [ ] `npm test` e `npm run typecheck` verdes (contrato do OS verde).
- [ ] `planos/cte/PROGRESSO.md`: as divergências acima em §Desvios.
- [ ] Commit `feat(cte): gerador do cabeçalho do CT-e 57`, `git add` de `src/cte/cabecalho.ts`, `src/cte/gerar.ts`, `test/cte/gerarCabecalho.test.ts`, `planos/cte/PROGRESSO.md`.

## Fora desta parte

`infCTeNorm` e o modal (04, 05); `validarCTe` (04); assinatura, QR Code, `verificar` e envio (06); Simplificado (11, que usa `gerarCompl`, `gerarFluxo`, `gerarIdeReforma`, `gerarICMSCTe`, `gerarICMSUFFim`, `gerarPgtoVinc` daqui); `infTribFed` (só o OS tem).

## Critério de pronto

`npm test` e `npm run typecheck` verdes. O cabeçalho gerado é igual ao do `XMLCompleto_CTe_400.xml`, os 7 `imp` são iguais aos `XMLGrupoICMS*` e o complementar passa no XSD. Contrato do OS verde. Desvios registrados.
