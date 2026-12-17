# Parte 04: gerador da carga (`infCTeNorm`) e do modal rodoviário

**Objetivo:** `gerarCTe` passa a gerar o `infCTeNorm` (tpCTe 0 e 3) e o `infModal` rodoviário, e o XML de `referencia()` sai **igual** ao `XMLCompleto_CTe_400.xml`. `validarCTe` valida o CT-e e o modal à parte.

**Pré-requisito:** parte 03 pronta em `planos/cte/PROGRESSO.md`.

## Ler antes

- `planos/cte/00-visao-geral.md`: §Geração (Modais), §Divergências, §Foco de revisão
- `planos/cte/02-base.md`: `InfCTeNorm`, `InfCarga`, `InfDoc`, `UnidCarga`, `UnidTransp`, `DocAnt`, `VeicNovo`, `InfCteSub`, `InfModal`, `Rodo`
- `planos/cte/03-gerador-cabecalho.md`: `gerarCTe`, a linha que lança "infCTeNorm entra na parte 04"
- `src/cte/gerar.ts` do OS: `gerarInfCTeNorm :243-273` (`cobr :260`, `infCteSub :258`, `infModal :257` com `versaoModal`)
- `src/cte/xsd.ts`: `validarCTeOS`, que recorta o `rodoOS` e o valida à parte (o modelo de `validarCTe`)
- `test/cte/apoio.ts` (02): `REF`, `ref()`, `referencia()`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\Base\ACBrCTe.XmlWriter.pas`:

| Linhas | O quê |
|---|---|
| 1729-1837 | `Gerar_InfCTeNorm`. Ordem do 57: `infCarga`, `infDoc` (menos com `tpServ` 3 e 4, `:1762-1763`), `docAnt`, `infModal`, `veicNovos`, `cobr`, `infCteSub`, `infGlobalizado`, `infServVinc` |
| 3084-3135 | `Gerar_InfCarga` e `infQ` (`qCarga` 4 casas) |
| 1933-2295 | `infDoc`: `Gerar_InfNF :1977`, `InfUnidCarga :2060`, `InfUnidTransp :2108`, `InfNFe :2163`, `InfOutros :2221`, `InfDCe :2270` |
| 2297-2448 | `DocAnt :2297`, `EmiDocAnt :2312`, `IdDocAnt :2350`, `IdDocAntPap`, `IdDocAntEle` |
| 2511-2590 | `VeicNovos`, `InfGlobalizado :2545`, `InfServVinc :2553` |
| 4266-4332, 4334-4384 | `Gerar_Cobr`, `Gerar_InfCTeSub` (só com `tpCTe` 3) |
| 3273-3293, 3311-3420 | `Gerar_InfModal` (`versaoModal` `4.00`), `Gerar_ModalRodo`, `Gerar_OCC :3388` |

XSD (`cteTiposBasico_v4.00.xsd`): `infCTeNorm` 4239, `infCarga` 4245, `infDoc` 4345 (*choice* 4353), `docAnt` 4649 (`IE`+`UF` em sequência opcional 4676), `infModal` 4791 (`xs:any`, `skip`), `veicNovos` 4826, `cobr` 4892, `infCteSub` 4966, `infGlobalizado` 4990, `infServVinc` 5010. `cteModalRodoviario_v4.00.xsd`: `rodo` 6, `RNTRC` `[0-9]{8}|ISENTO` (`TRNTRC`, `cteTiposBasico:8283`), `occ` 22.

## Interfaces

- **Consome:** `InfCTeNorm` e filhos (`model.ts`, 02); `Cobr` (`tipos.ts`); `doc`, `digitos`, `alfanum`, `OB`, `V2`, `OB2` (`grupos.ts`); `tag`, `grupo`; `ErroDFe`; `validarXSD`.
- **Produz** (`src/cte/carga.ts`, exportados porque o Simplificado reaproveita):
  - `gerarInfCTeNorm(n: InfCTeNorm, cte: Pick<CTe, 'ide'>): string`
  - `gerarInfCarga(c: InfCarga): string`, `gerarInfDoc(d: InfDoc | undefined): string`, `gerarInfUnidCarga(l: UnidCarga[] | undefined): string`, `gerarInfUnidTransp(l: UnidTransp[] | undefined): string`
  - `gerarDocAnt(l: DocAnt[] | undefined): string`, `gerarVeicNovos(l: VeicNovo[] | undefined): string`, `gerarCobr(c: Cobr | undefined): string`, `gerarInfCteSub(s: InfCteSub | undefined, tpCTe: string): string`
- **Produz** (`src/cte/modais.ts`, completado na 05): `gerarRodo(r: Rodo): string`, `gerarInfModal(m: InfModal, modal: Ide['modal']): string` (`<infModal versaoModal="4.00">`). Com modal ≠ `rodo`, lança `ErroDFe('validacao', 'modal N entra na parte 05')`; a 05 troca essa linha.
- **Produz** (`src/cte/xsd.ts`): `validarCTe(xml: string): Promise<string[]>` (XSD do CT-e + `validarInfModal`), `validarInfModal(xml: string): Promise<string[]>` (recorta o `<infModal>`, ponha `xmlns="http://www.portalfiscal.inf.br/cte"` no primeiro filho e valide no XSD do modal: `rodo` → `cteModalRodoviario`, `aereo` → `cteModalAereo`, `aquav` → `cteModalAquaviario`, `ferrov` → `cteModalFerroviario`, `duto` → `cteModalDutoviario`, `multimodal` → `cteMultiModal`, todos `_v4.00.xsd`; a tabela já tem os 6, a 05 testa os outros 5).
- **Produz** (`test/cte/apoio.ts`): `infModalDe(xml: string): string`, o trecho `<infModal …>…</infModal>`.
- Modelo do rodoviário (nomes do XSD): `Rodo { RNTRC: string; occ?: Occ[] }`, `Occ { serie?: string; nOcc: number; dEmi: DataISO; emiOcc: { CNPJ: string; cInt?: string; IE: string; UF: UF; fone?: string } }`. Se a 02 nomeou diferente, vale o da 02.

## Entregas

1. **`gerarInfCTeNorm`:** ordem do 57 acima. `gerarCTe` (03) passa a chamá-lo para `tpCTe` `'0'`/`'3'`; sem `infCTeNorm`, `ErroDFe('validacao', 'infCTeNorm é obrigatório quando tpCTe é 0 ou 3')`.
2. **`infCarga`:** `vCarga` sai se informado (inclusive 0, como `0.00`), some se ausente; `proPred` `OB`; `xOutCat`; `infQ` (`cUnid`, `tpMed`, `qCarga` 4 casas); `vCargaAverb` `V2`.
3. **`infDoc`:** as listas `infNF`, `infNFe` (`chave`), `infOutros`, `infDCe` (`<infDCe><chave>`). Mais de uma lista, ou `infUnidCarga` junto de `infUnidTransp` no mesmo documento, lança `ErroDFe('validacao')` (o XSD é *choice*; o ACBr gera todas em sequência). `infNF`: `nPeso` e `qtdRat` com 3 casas; `vBC`, `vICMS`, `vBCST`, `vST`, `vProd`, `vNF` `OB2`. `infUnidTransp` leva `lacUnidTransp`, `infUnidCarga` e `qtdRat` nessa ordem. Com `tpServ` `'3'` e `'4'` o `infDoc` não sai.
4. **`docAnt`:** um `emiDocAnt` por item: `CNPJ|CPF`, o par `IE`+`UF` só se os dois vêm (um sem o outro lança `ErroDFe`; o ACBr sempre gera `UF` e omite a `IE` vazia), `xNome`, `idDocAnt` (até 2; cada um é `idDocAntPap` **ou** `idDocAntEle`, nunca os dois, senão `ErroDFe`). `idDocAntPap`: `tpDoc, serie, subser, nDoc, dEmi`; `idDocAntEle`: `<chCTe>`.
5. **`veicNovos`, `cobr`, `infCteSub`, `infGlobalizado`, `infServVinc`:** `cobr` com os mesmos filtros do OS (`:260`); `infCteSub` só com `tpCTe '3'` (`chCte` obrigatório, `indAlteraToma` só `'1'`), ignorado nos outros; `infGlobalizado/xObs` se não vazio; `infServVinc` → `<infServVinc><infCTeMultimodal><chCTeMultimodal>`.
6. **`gerarInfModal` e `gerarRodo`:** `RNTRC` `ISENTO` passa como está, o resto só dígitos; `occ` (`serie`, `nOcc`, `dEmi`, `emiOcc`). A chave do objeto tem de bater com `ide.modal` (`rodo` ↔ `'01'`, `aereo` ↔ `'02'`, `aquav` ↔ `'03'`, `ferrov` ↔ `'04'`, `duto` ↔ `'05'`, `multimodal` ↔ `'06'`), senão `ErroDFe('validacao')`.
7. **`validarCTe`/`validarInfModal`** e `infModalDe` (acima).

**Divergências do 00 que caem aqui** (em §Desvios): `infDoc` e `infUnidCarga`/`infUnidTransp` *choice*; `docAnt` `IE`+`UF`; `vCarga` opcional; `indGlobalizado`/`infGlobalizado` (o XSD ainda aceita); `idDocAnt` com `Pap` e `Ele` juntos (o ACBr gera, o XSD recusa). A de `rodo/RNTRC` do Simplificado é da parte 11. **`referencia()` não precisa de ajuste de XSD:** o XML do ACBr passa no `cte_v4.00.xsd` e no `cteModalRodoviario` (as partes 06 e 07 podem partir de `referencia()` como está).

## Testes

`test/cte/gerarCarga.test.ts`.

- **"CT-e completo igual ao XMLCompleto_CTe_400.xml"**: `gerarCTe(referencia())` é igual, por string, a `REF`. É o contrato do 57.
- **"completo passa no validarCTe"**: `validarCTe(comAssinatura(gerarCTe(referencia())))` é `[]`.
- **"infDoc e docAnt iguais aos XMLGrupo* do ACBr"**: com os valores de cada arquivo, o `<infDoc>…</infDoc>` de `XMLGrupoInfNFe`, `XMLGrupoinfNF` e `XMLGrupoInfOutros`, e o `<docAnt>…</docAnt>` de `XMLGrupoIdDocAntEle` e `XMLGrupoIdDocAntPap`, saem iguais. Os arquivos trazem `infUnidCarga` e `infUnidTransp` juntos e `<IE/>` vazia, o que o XSD recusa: o teste corta do esperado o `<infUnidTransp>…</infUnidTransp>` (variante carga) ou o primeiro `<infUnidCarga>…</infUnidCarga>` (variante transporte) e troca `<IE/>` por `<IE>12345678901234</IE>`.
- **"infDoc de uma lista só"**: `infNFe` e `infNF` juntos → `ErroDFe` `/infDoc/`; `infUnidCarga` e `infUnidTransp` juntos → `/infUnidCarga/`.
- **"muitos documentos originários (Foco)"**: 70 `infNFe` com chaves de 44 dígitos (`'3'.repeat(35) + String(i).padStart(9, '0')`): 70 `<infNFe>`, ordem `</infCarga><infDoc>` … `</infDoc><docAnt>` … `<infModal`, e `validarCTe` `[]`.
- **"docAnt: IE sem UF"** → `ErroDFe` `/IE e UF/`; **"idDocAnt com Pap e Ele"** → `ErroDFe`.
- **"tpServ 3 e 4 não levam infDoc"**: com `infDoc` informado, o XML não tem `<infDoc>`.
- **"infCarga"**: `vCarga: 0` sai `<vCarga>0.00</vCarga>`; sem `vCarga`, some e o XSD passa; `qCarga: 1.5` sai `1.5000`.
- **"tpCTe 3: infCteSub, infGlobalizado e infServVinc"**: ordem `</cobr><infCteSub><chCte>…</chCte><indAlteraToma>1</indAlteraToma></infCteSub><infGlobalizado><xObs>…</xObs></infGlobalizado><infServVinc><infCTeMultimodal><chCTeMultimodal>…`; sem `infCteSub` → `/chCte/`; com `tpCTe '0'`, `infCteSub` informado não sai.
- **"tpCTe 0 sem infCTeNorm"** → `/infCTeNorm é obrigatório/`.
- **"infModal diferente de ide.modal"**: `modal '02'` com `{ rodo }` → `ErroDFe` `/modal/`.
- **"rodo igual ao XMLModalRodoviario"**: `infModalDe(gerarCTe(...))` igual ao de `ref('XMLModalRodoviario_CTe_400')` (RNTRC `12345678`, 2 `occ`); `RNTRC: 'ISENTO'` sai `<RNTRC>ISENTO</RNTRC>`.
- **"validarCTe valida o rodo à parte"**: `RNTRC: '1234567'` → o XSD principal dá `[]` (o `xs:any` pula), `validarCTe` devolve um erro com `RNTRC`.

## Passos

- [ ] Escrever `test/cte/gerarCarga.test.ts` e `infModalDe` em `test/cte/apoio.ts`.
- [ ] `node --test test/cte/gerarCarga.test.ts`: falha.
- [ ] `src/cte/carga.ts`, `src/cte/modais.ts` (`gerarRodo`, `gerarInfModal`), `src/cte/xsd.ts`; trocar a linha da 03 em `gerarCTe`.
- [ ] `node --test test/cte/gerarCarga.test.ts test/cte/gerarCabecalho.test.ts`: passa.
- [ ] `npm test` e `npm run typecheck` verdes.
- [ ] `planos/cte/PROGRESSO.md`: desvios acima.
- [ ] Commit `feat(cte): gerador do infCTeNorm e do modal rodoviário do CT-e 57`, `git add` de `src/cte/carga.ts`, `src/cte/modais.ts`, `src/cte/xsd.ts`, `src/cte/gerar.ts`, `test/cte/gerarCarga.test.ts`, `test/cte/apoio.ts`, `planos/cte/PROGRESSO.md`.

## Fora desta parte

Os outros cinco modais (05); `peri` (perigosos) do aéreo (05); assinatura, QR Code, envio (06); Simplificado (11).

## Critério de pronto

`gerarCTe(referencia())` é igual a `REF`. `npm test` e `npm run typecheck` verdes, contrato do OS verde. `validarCTe` valida CT-e e rodo. Desvios registrados.
