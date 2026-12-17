# Parte 11: CT-e Simplificado

**Objetivo:** gerar, validar e autorizar o `<CTeSimp>` (modelo 57, `tpCTe` 5 e 6) em `src/cte/simp/`, com `autorizarSimp` no `CTeRecepcaoSimpV4` e o `cteSimpProc`.

**Pré-requisito:** partes 05 e 06 prontas em `planos/cte/PROGRESSO.md`. A 07 (contingência) também, para o `sign` e o SVC.

## Ler antes

- `planos/cte/00-visao-geral.md`: §Geração, §Divergências, §Serviços, §Contratos de teste (Simplificado), §Critério de pronto
- `planos/cte/06-autorizar.md` (`autorizar`, `ConfigEnvio`, `Autorizacao`, `cteReal`) e `07-contingencia.md` (`sign` no 2 e no 4, `dhCont` só no 2)
- `src/bpe/gerar.ts:143-170, 195-207` e `src/bpe/model.ts:174-195`: `IBSCBSTot` só com `IBSCBS` num `det`; é o mesmo padrão do `total` do Simplificado
- `src/cte/grupos.ts` e `src/cte/tipos.ts` (parte 01); `src/cte/model.ts` (parte 02) e os geradores de grupo do 57 em `src/cte/cabecalho.ts` (03), `src/cte/carga.ts` (04) e `src/cte/modais.ts` (04, 05)
- `test/bpe/` (como o BP-e TM guarda a referência escrita à mão)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\Base\ACBrCTe.XmlWriter.pas`:

| Linhas | O quê |
|---|---|
| 498-519 | ramo `moCTeSimp` de `Gerar_InfCTe`: toma, infCarga, `det`, infModal, cobr, infCteSub, imp, pgtoVinc, total. Depois, no fim (`:545-558`): autXML e infRespTec |
| 677-690, 725 | `ide`: só `UFIni`/`UFFim` (sem município); `retira`/`xDetRetira`. Sem `indIEToma` (`:734`), sem `toma3`/`toma4` (`:747`) |
| 884-925 | `compl` do Simplificado: sem `xEmi`, `Entrega`, `origCalc`, `destCalc` |
| 1340-1390 | `toma`: `toma` + `indIEToma` antes do documento; `xNome` de homologação em `:1366-1370` |
| 3084-3135, 3137-3215 | `infCarga`; `Gerar_Det` (o `:2176` do pedido é só o `chNFe` de `Gerar_InfNFe`, `:2163`) |
| 3295-3308 | `Gerar_InfModalSimp`: só modais 01, 02 e 03 |
| 3311-3318 | **bug**: `Gerar_ModalRodo` testa `CTe.infCTeNorm.rodo.RNTRC = 'ISENTO'`, que no Simplificado é vazio |
| 4266-4332, 4334-4384, 4465-4484 | `cobr`, `infCteSub` (tpCTe 3 e 6), `total` (`IBSCBSTot`, `vTotDFe`) |
| 4598-4660 | raiz `CTeSimp` **sem** `versao`; `cteSimpProc` com `versao` |

`ACBrCTeWebServices.pas`: `:926-929` (`LayCTeRecepcaoSimp`, sem header), `:1020-1024` (`CTeRecepcaoSimpV4`, ação `cteRecepcaoSimp`), `:1094-1113` (um só CT-e, `<CTeSimp>…</CTeSimp>`, gzip + base64), `:1152` (`cteRecepcaoSimpResult`), `:1233` (`cteSimpProc`). `ACBrCTe.Conversao.pas:124-132`: `tpCTe` 5 e 6. `ACBrCTe.pas:346-377`: o QR Code é o mesmo do 57. Demo `Frm_ACBrCTe.pas:846-1306` (`AlimentarCTeSimp`): o bloco "Reforma Tributária" põe o `IBSCBS` em `imp`, que o writer ignora no Simplificado (`:1456`); vale o writer e o XSD.

XSD (`<acbr>\Exemplos\ACBrDFe\Schemas\CTe\`): `cteTiposBasico_v4.00.xsd` `TCTeSimp :1346-2802` (`ide` 1357, `toma` 1951, `det` 2193, `infModal` 2396, `total` 2632), `TRetCTeSimp :1186`; `cteSimp_v4.00.xsd`, `procCTeSimp_v4.00.xsd`, `retCTeSimp_v4.00.xsd`. `.ini`: `CTeRecepcaoSimp_4.00` existe em MG, MS, MT, PR, SP, SVRS e nos dois SVC (`data/ACBrCTeServicos.ini:131`, `:411`).

## Interfaces

- **Consome:**
  - de `src/cte/tipos.ts`: `Documento`, `Endereco`, `ICMS`, `ICMSUFFim`, `IBSCBS`, `Comp`, `Pgto`, `Cobr`, `InfRespTec`, `CompraGov`, `DataISO`; de `model.ts` (02): `Ide`, `Compl`/`ComplCTe`, `EmitCTe`, `EnderecoPais`, `ICMS60`, `InfCarga`, `InfNFe`, `UnidCarga`, `UnidTransp`, `InfCteSub`, `Rodo`, `Aereo`, `Aquav`, `Fluxo`
  - de `src/cte/grupos.ts` (01): `OB`, `V2`, `OB2`, `OB4`, `doc`, `ie`, `endereco`, `gerarIBSCBS(i, sn, csts)`, `gerarAutXML`, `gerarInfRespTec`, `gerarEmit`
  - **geradores do 57 reaproveitados** (de `cabecalho.ts`: `gerarCompl`, `gerarFluxo`, `gerarIdeReforma`, `gerarICMSCTe`, `gerarICMSUFFim`, `gerarPgtoVinc`; de `carga.ts`: `gerarInfCarga`, `gerarInfUnidCarga`, `gerarInfUnidTransp`, `gerarCobr`, `gerarInfCteSub`; de `modais.ts`: `gerarRodo`, `gerarAereo`, `gerarAquav`, `gerarInfModal`; `validarInfModal` de `xsd.ts`).
  - `chaveDoXML`, `adicionarQRCode` (`qrcode.ts`); `ConfigEnvio`, `Autorizacao` (`autorizar.ts`, 06); `assinar`, `chamar`, `urlServico('CTe', …, 'CTeRecepcaoSimp')`, `autorizadorDaChave`; helper de XSD do modal em `src/cte/xsd.ts` (04/05; chamo de `validarInfModal(xml)`)
- **Produz:**
  - `src/cte/simp/model.ts`: `CTeSimp { ide: IdeSimp; compl?: ComplSimp; emit: EmitSimp; toma: TomaSimp; infCarga: InfCarga & { vCarga: number }; det: DetSimp[]; infModal: { rodo: Rodo } | { aereo: Aereo } | { aquav: Aquav }; cobr?: Cobr; infCteSub?: InfCteSub; imp: ImpSimp; pgtoVinc?: Pgto[]; total: TotalSimp; autXML?: Documento[]; infRespTec?: InfRespTec }`
    - `IdeSimp`: `Ide` sem `cMunIni`, `xMunIni`, `cMunFim`, `xMunFim`, `indIEToma`, `indGlobalizado`, `toma`; `tpCTe: '5' | '6'`, `tpServ: '0' | '1' | '2'`, `modal: '01' | '02' | '03'`, `tpEmis: '1' | '2' | '4' | '7' | '8'`
    - `TomaSimp = Documento & { toma: '0'…'4'; indIEToma: '1' | '2' | '9'; IE?; xNome; fone?; enderToma: EnderecoPais; email? }` (sem `xFant`: o XSD não tem)
    - `DetSimp { cMunIni; xMunIni; cMunFim; xMunFim; vPrest; vPrestLiq?; vRec; Comp?: Comp[]; IBSCBS?: IBSCBS; docs: { infNFe: InfNFeSimp[] } | { infDocAnt: InfDocAntSimp[] } }` (o `nItem` é o índice + 1); `InfDocAntSimp { chCTe; tpPrest: '1' | '2'; infNFeTranspParcial?: string[] }`
    - `ImpSimp { ICMS: ICMS | ICMS60; vTotTrib?; infAdFisco?; ICMSUFFim? }`; `TotalSimp { vTPrest; vTPrestLiq?; vTRec; IBSCBSTot?: IBSCBSTot; vTotDFe? }`; `IBSCBSTot` copiado do `src/bpe/model.ts:175` (o 57 não importa do BP-e)
  - `src/cte/simp/gerar.ts`: `gerarCTeSimp(cte: CTeSimp): string`; `src/cte/simp/xsd.ts`: `validarCTeSimp(xml: string): Promise<string[]>` (`cteSimp_v4.00.xsd` + XSD do modal)
  - `src/cte/simp/autorizar.ts`: `autorizarSimp(cte: CTeSimp | string, cfg: ConfigEnvio): Promise<Autorizacao>` (`xmlProc` é o `cteSimpProc`), `gerarAssinadoSimp`, `lerRetornoSimp`, `verificarSimp(cte): string[]`
  - `test/cte/apoio.ts`: `referenciaSimp(): CTeSimp`, `cteSimpReal(cert, deslocamento = 0)`; `test/cte/CTeSimp-referencia.xml`

## Entregas

1. **XSD:** copie sem alterar `cteSimp_v4.00.xsd`, `procCTeSimp_v4.00.xsd` e `retCTeSimp_v4.00.xsd` para `schemas/cte/` (os incluídos já estão lá) e acrescente a `schemas/CLAUDE.md`.
2. **Referência escrita à mão** `test/cte/CTeSimp-referencia.xml`: sem declaração, sem `infCTeSupl` e sem `Signature` (o recorte de `REF`), na ordem do XSD, conferida tag a tag com o writer e o XSD; o cabeçalho do PROGRESSO diz que não é saída do ACBr. Dados do demo trocados pelos fictícios (CNPJ `11222333000181`). Cubra `det` com `infNFe`, `Comp`, `IBSCBS` CST 000 e `total/IBSCBSTot`.
3. **`gerarCTeSimp`:** raiz `<CTeSimp xmlns=…>` sem `versao`; `infCte versao="4.00" Id="CTe<chave>"`; chave recalculada com modelo 57; ordem: ide, compl, emit, toma, infCarga, det, infModal, cobr, infCteSub, imp, pgtoVinc, total, autXML, infRespTec. Regras:
   - `infCteSub` só com `tpCTe` 6 (obrigatório nele; com 5 é erro). `infModal versaoModal="4.00"`; a chave do modal vem do objeto.
   - `toma/xNome` = `CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL` com `tpAmb` 2; `cPais` ≠ 1058 gera `CNPJ` `00000000000000`.
   - `det/infNFe` usa `chNFe`; `det` leva `infNFe` ou `infDocAnt`, nunca os dois (*choice* do XSD).
   - `gIBSCBS` só com CST 000 e 200; `IBSCBSTot` só com algum `det.IBSCBS`, e então obrigatório (como no BP-e TM); `vTotDFe` em `total`. Sem `IBSCBS` em `imp`.
   - `ICMSUFFim` zerado quando `UFIni ≠ UFFim` e `toma.indIEToma = '9'`.
   - `dhCont`/`xJust` só com `tpEmis` 2 (`contingencia(ide, uf, tpEmis === '2')`); `tpEmis` fora de `1, 2, 4, 7, 8` (inclusive 5) e `modal` fora de 01 a 03 → `ErroDFe('validacao')`.
4. **`validarCTeSimp`:** XSD do `CTeSimp` + XSD do modal (`validarInfModal`), como o `validarCTe`.
5. **`autorizarSimp`**, copia do `autorizar` do 57: recusa com `ErroDFe('validacao')`, antes de enviar, XML cuja raiz não é `<CTeSimp ` ou cuja chave não é do modelo 57; `urlServico('CTe', autorizadorDaChave(chave, svc), tpAmb, 'CTeRecepcaoSimp')`, `servico: 'CTeRecepcaoSimpV4'`, `acao: 'cteRecepcaoSimp'`, gzip + base64, limite 500 KB; `lerRetornoSimp` lê `retCTeSimp` e monta `<cteSimpProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">{CTeSimp}{protCTe}</cteSimpProc>`. QR Code, `sign` (2 e 4) e SVC (7, 8) vêm da chave, como no 57. Rejeição é resultado.
6. **`verificarSimp`:** validadores de `src/comum/validadores.ts` em emit, toma, `autXML`, `infRespTec`, municípios de `det`, `cMunEnv`, `chNFe`/`chCTe`, `infCteSub`.
7. **`src/cte/index.ts`:** exporte `gerarCTeSimp`, `validarCTeSimp`, `autorizarSimp`, `gerarAssinadoSimp`, `lerRetornoSimp`, `verificarSimp` e os tipos `CTeSimp`… O `acbrjs/cteos` não exporta nada daqui.
8. **Desvios** em `planos/cte/PROGRESSO.md`: RNTRC `ISENTO` (o ACBr lê o `rodo` errado; usamos o do próprio `rodo`, `ISENTO` ou 8 dígitos); `dhCont` só no 2 (o ACBr gera também no 5); `xNome` do tomador (porta igual); `toma` sem `xFant` e sem `ISUF`; `indIEToma` do `toma` no lugar do `ide` na regra do `ICMSUFFim`; IBS/CBS em `det` e `total` (o demo erra); `IEST` não sai; `IBSCBSTot` obrigatório com `IBSCBS`; EPEC (110113) não existe para o Simplificado (a 07 recusa `tpCTe` ≠ 0), então `tpEmis` 4 só gera.

## Testes

`test/cte/simp.test.ts` (certificado `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'))`):

- **"gera o mesmo XML da referência escrita à mão"**: `gerarCTeSimp(referenciaSimp())` igual por string a `CTeSimp-referencia.xml` (com `cCT` e `dhEmi` fixos).
- **"referência passa no cteSimp_v4.00.xsd"** (com `Signature` vazia, como `comAssinatura`) e o `rodo` no XSD do modal.
- **"tpCTe 6 exige infCteSub; 5 o recusa"**; **"tpAmb 2 troca o xNome do tomador, tpAmb 1 não"**; **"RNTRC ISENTO sai e passa no XSD"**.
- **"IBS/CBS: CST 000 em det gera gIBSCBS e IBSCBSTot; CST 400 omite o grupo; IBSCBSTot ausente com IBSCBS lança"**.
- **"tpEmis 2, 4, 7 e 8 passam no XSD; dhCont só no 2; 5 e modal 04 são recusados"**; **"QR Code com sign no 2 e no 4, sem sign no 8"**.

`test/cte/simpAutorizar.test.ts` (`simularSefaz`):

- **"envia ao CTeRecepcaoSimpV4 em gzip + base64"**: `pedidos[0].url` é `urlServico('CTe', 'SP', '2', 'CTeRecepcaoSimp')`; `soapAction` termina em `CTeRecepcaoSimpV4/cteRecepcaoSimp"`; o corpo volta igual ao XML assinado.
- **"retorno 100 monta o cteSimpProc, que passa em procCTeSimp_v4.00.xsd"**; **"rejeição 539 volta como resultado"**; **"tpEmis 8 vai ao SVC-SP"**.
- **"recusa `<CTe `, `<CTeOS` e chave de modelo 67"**: `ErroDFe('validacao')` e `pedidos.length === 0`; **"XML assinado reenviado: mesma chave e mesmo cCT"**.

**Real**, `{ skip: process.env.CTE_SIMP_EMITIR !== '1' }`, com `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_UF`, `CTE_IE`, `CTE_CMUN`, `CTE_XMUN`: `cteSimpReal(cert)` (`tpAmb '2'`, série 888, `tpCTe '5'`, modal 01, tomador `toma` 0 com o CPF de teste `11144477735`, `ICMS45` CST 40, `rodo/RNTRC 'ISENTO'`; a NF-e do `det` vem de `CTE_SIMP_NFE` se existir, senão uma chave fictícia com DV válido) e `autorizarSimp(cte, { cert, validarXSD: true })`; grava `saida/<chave>-cteSimpProc.xml` e imprime `cStat`, `xMotivo`, `nProt`. Uma execução, nunca em loop:

```bash
CTE_SIMP_EMITIR=1 node --env-file=.env --test --test-name-pattern=real test/cte/simpAutorizar.test.ts
```

Rejeição de negócio (NF-e inexistente, IBS/CBS 310): ajuste o `cteSimpReal` e anote. Recusa externa (UF sem Simplificado, resposta vazia): feche com o envio simulado e a pendência em `PROGRESSO.md` com `cStat`/`xMotivo` (00 §Critério de pronto). **Rejeição de credenciamento do CNPJ: pare e pergunte.**

## Passos

- [ ] Copiar os três XSD; escrever `CTeSimp-referencia.xml` e conferi-lo tag a tag com o writer e o XSD.
- [ ] Escrever `model.ts` do Simplificado, `referenciaSimp()` e `test/cte/simp.test.ts`, `test/cte/simpAutorizar.test.ts` (sem o real); `node --test` falha.
- [ ] `src/cte/simp/gerar.ts` e `xsd.ts`; `simp.test.ts` passa.
- [ ] `src/cte/simp/autorizar.ts` (com `verificarSimp`); `simpAutorizar.test.ts` passa.
- [ ] Exportar em `src/cte/index.ts`; `npm test` e `npm run typecheck` verdes (contrato do OS e do 57 inclusive).
- [ ] `cteSimpReal` e o teste real; rodar uma vez; tratar o resultado como em Testes.
- [ ] `PROGRESSO.md`: parte 11, desvios, chave e `nProt` ou a pendência.
- [ ] `git add schemas/cte/cteSimp_v4.00.xsd schemas/cte/procCTeSimp_v4.00.xsd schemas/cte/retCTeSimp_v4.00.xsd schemas/CLAUDE.md src/cte/simp src/cte/index.ts test/cte/apoio.ts test/cte/CTeSimp-referencia.xml test/cte/simp.test.ts test/cte/simpAutorizar.test.ts planos/cte/PROGRESSO.md`; `git diff --cached` sem dado real; commit `feat(cte): CT-e Simplificado (CTeSimp, tpCTe 5 e 6)`.

## Fora desta parte

DACTE do Simplificado e a chave de contingência dele (o `chaveContingenciaCTe` da 07 é do `<CTe>`; no Simplificado o tomador sai de `toma`, parte 14); rota HTTP `/cte/simplificado`; EPEC; FS-DA; modais 04 a 06 (o XSD do Simplificado não os aceita); `infSolicNFF`, `infPAA`; eventos (a consulta e o cancelamento da família já servem à chave, que é modelo 57).

## Critério de pronto

`npm test` e `npm run typecheck` verdes, contratos do OS e do 57 verdes. `gerarCTeSimp` igual à referência e válida no XSD. `autorizarSimp` provado por envio simulado. Um CT-e Simplificado autorizado em MG homologação, série 888, com chave e protocolo em `PROGRESSO.md`, ou a pendência externa registrada com `cStat`/`xMotivo`.
