# Parte 04: modais aéreo, aquaviário e ferroviário do MDF-e

**Objetivo:** `gerarInfModal` atende os quatro modais; cada um tem a sua referência escrita à mão, igual ao que `gerarMDFe` gera, e válida no XSD do modal. Inclui o que o writer amarra ao modal fora do `infModal`: `infMDFeTransp` (aquaviário) e `infEntregaParcial` (aéreo).

**Pré-requisito:** parte 03 pronta em `planos/mdfe/PROGRESSO.md` (`modais.ts` com `gerarInfModal` do `rodo`, `validarInfModal` com a tabela dos 4 XSD, `referencia()`, `infModalDe`).

## Ler antes

- `planos/mdfe/00-visao-geral.md`: §Geração, §Contratos de teste (cada modal ganha a sua referência à mão)
- `planos/mdfe/03-rodoviario.md`: `InfModal`, o `gerarInfModal` com o erro "entra na parte 04" (esta parte o remove), `Aereo`/`Aquav`/`Ferrov` vazios em `modelModais.ts`
- `planos/mdfe/02-modelo-cabecalho.md`: `InfMunDescarga`, `InfCTe` (`infEntregaParcial`, `indPrestacaoParcial`), `InfMDFeTransp`, `Ide.cUF`
- `src/cte/modais.ts:21-58` (`gerarAereo`, `gerarAquav`, `gerarFerrov` do CT-e: molde de estilo, não de campos); `src/comum/util.ts:67` (`dataHoraUF`)
- `test/cte/gerarModais.test.ts:9-12` (`comModal`)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrMDFe\Base\ACBrMDFe.XmlWriter.pas`:

| Linhas | O quê |
|---|---|
| 1247-1268 | `Gerar_ModalAereo`: `nac`, `matr`, `nVoo`, `cAerEmb`, `cAerDes`, `dVoo` (opcional no ACBr; obrigatório no XSD, `dVoo` sem `minOccurs` em `mdfeModalAereo_v3.00.xsd`) |
| 1270-1347 | `Gerar_ModalAquav`: `irin`, `tpEmb`, `cEmbar`, `xEmbar`, `nViag`, `cPrtEmb`, `cPrtDest`, `prtTrans?`, `tpNav?` (1303-1310), `infTermCarreg*` (1349, máx. 5), `infTermDescarreg*` (1371, máx. 5), `infEmbComb*` (1393, máx. 30), `infUnidCargaVazia*` (1416), `infUnidTranspVazia*` (1438), `MMSI?` (1345) |
| 1460-1538 | `Gerar_ModalFerrov`: `trem` (1476-1498: `xPref`, `dhTrem?` com fuso da UF, `xOri`, `xDest`, `qVag`), `vag*` (1500-1537: `pesoBC`, `pesoR`, `tpVag?`, `serie`, `nVag`, `nSeq?`, `TU`; pesos e `TU` com 3 casas) |
| 1622-1629 | `infMDFeTransp` só com `ide.modal` aquaviário; fora do `if` de `indCarregaPosterior` (1581, 1605) |
| 1677-1682 | `infEntregaParcial` (1866-1876, `qtdTotal` e `qtdParcial` com 4 casas) só com `ide.modal` aéreo e algum dos dois diferente de 0 |
| 2381-2423 | `Gerar_infMunDescarga_infMDFeTransp`: `chMDFe`, `indReentrega?`, `infUnidTransp*`, `peri*` (a parte 02 já o gera) |

XSD: `<acbr>\Exemplos\ACBrDFe\Schemas\MDFe\mdfeModalAereo_v3.00.xsd`, `mdfeModalAquaviario_v3.00.xsd` (inclui `mdfeTiposBasico_v3.00.xsd`, não `tiposGeralMDFe`), `mdfeModalFerroviario_v3.00.xsd`. A ordem do XSD do aquaviário é a do writer.

## Interfaces

- **Consome:** `InfModal`, `gerarInfModal`, `validarInfModal`, `validarMDFe` (03); `tag`, `grupo`, `OB`, `OB2` (02); `dataHoraUF`.
- **Produz** (`modelModais.ts`, no lugar dos vazios):
  - `Aereo { nac: string; matr: string; nVoo: string; cAerEmb: string; cAerDes: string; dVoo: DataISO }`
  - `Aquav { irin: string; tpEmb: string; cEmbar: string; xEmbar: string; nViag: string; cPrtEmb: string; cPrtDest: string; prtTrans?: string; tpNav?: '0' | '1'; infTermCarreg?: { cTermCarreg: string; xTermCarreg: string }[]; infTermDescarreg?: { cTermDescarreg: string; xTermDescarreg: string }[]; infEmbComb?: { cEmbComb: string; xBalsa: string }[]; infUnidCargaVazia?: { idUnidCargaVazia: string; tpUnidCargaVazia: '1' | '2' | '3' | '4' }[]; infUnidTranspVazia?: { idUnidTranspVazia: string; tpUnidTranspVazia: '1' | '2' }[]; MMSI?: string }`
  - `Ferrov { trem: { xPref: string; dhTrem?: Date; xOri: string; xDest: string; qVag: number }; vag: { pesoBC: number; pesoR: number; tpVag?: string; serie: string; nVag: number; nSeq?: number; TU: number }[] }`
- `src/mdfe/modais.ts`: `gerarAereo(a: Aereo)`, `gerarAquav(a: Aquav)`, `gerarFerrov(f: Ferrov, uf: UF)` internos; `gerarInfModal(m: InfModal, uf?: UF): string`. **O `uf` é novo e opcional** (a assinatura do 00 não o tem): só o ferroviário o usa, para o fuso do `dhTrem`; `gerarMDFe` passa a UF do `ide.cUF`. `dhTrem` sem `uf` lança `ErroDFe`.

## Entregas

1. **`gerarAereo`:** os cinco campos e `dVoo` com `OB`. Falta de qualquer um lança `ErroDFe` (o ACBr trata `dVoo` como opcional e o XSD o exige: desvio).
2. **`gerarAquav`** na ordem do XSD acima. `tpNav` ausente não sai. As listas de terminais, embarcações e unidades vazias saem na ordem de entrada; acima de 5, 5 e 30 lança `ErroDFe` (o ACBr alerta; desvio). `nViag` é `string` (pattern `[1-9][0-9]{0,9}`).
3. **`gerarFerrov`:** `trem` e depois um `vag` por item; `pesoBC`, `pesoR` e `TU` com 3 casas (`{ obrigatorio: true, casas: 3 }`); `dhTrem` por `dataHoraUF(d, uf)`; `nVag` e `nSeq` inteiros (`nSeq 0` não sai). `vag` vazio lança `ErroDFe` (o ACBr gera `ferrov` só com `trem`, o XSD exige um `vag`).
4. **`gerarInfModal`** passa a atender os quatro; o erro "entra na parte 04" some.
5. **Gates do `infDoc`:** confirme em `gerar.ts` (02) que `infMDFeTransp` só sai com `ide.modal '3'` e **independe** de `tpEmit` e de `indCarregaPosterior`, e que `infEntregaParcial` só sai com `ide.modal '2'` e `qtdTotal` ou `qtdParcial` diferente de 0 (4 casas). Se a 02 não os ligou ao modal, ligue aqui.
6. **Referências à mão** em `test/mdfe/`, cada uma uma cópia do `MDFe-referencia.xml` (mesmo formato: uma linha, sem `Signature` nem `infMDFeSupl`) com `<modal>` e `<infModal>` trocados; a chave e o `Id` não mudam (o modal não entra na chave). Valores fictícios:
   - `MDFe-aereo.xml` (`<modal>2</modal>`): `nac PP`, `matr ABC123`, `nVoo AB12345`, `cAerEmb SBBH`, `cAerDes SBGR`, `dVoo 2026-12-18`; no primeiro `infCTe`, `<infEntregaParcial><qtdTotal>10.0000</qtdTotal><qtdParcial>4.0000</qtdParcial></infEntregaParcial>`.
   - `MDFe-aquav.xml` (`<modal>3</modal>`): `irin IRIN001`, `tpEmb 01`, `cEmbar EMB001`, `xEmbar NAVIO TESTE`, `nViag 1`, `cPrtEmb BRSSZ`, `cPrtDest BRRIO`, `prtTrans PORTO DE TRANSBORDO`, `tpNav 0`, 2 `infTermCarreg` (`T0000001`, `T0000002`), 1 `infTermDescarreg` (`T0000003`), 2 `infEmbComb` (`COMB001`/`BALSA 1`, `COMB002`/`BALSA 2`), 2 `infUnidCargaVazia` (`ABCU1234567` tipo 1, `ABCU7654321` tipo 2), 1 `infUnidTranspVazia` (`XYZU1234567` tipo 1), `MMSI 123456789`; depois do `infCTe`, `<infMDFeTransp><chMDFe>31261211444777000161588880000000021123456781</chMDFe><indReentrega>1</indReentrega></infMDFeTransp>` (DV válido, CNPJ fictício).
   - `MDFe-ferrov.xml` (`<modal>4</modal>`): `xPref XYZ123`, `dhTrem` `2026-12-18T08:00:00-03:00` (UF do `REF` no fuso -03:00; ajuste se não for), `xOri ABC`, `xDest XYZ`, `qVag 2`; `vag` 1: `pesoBC 100.500`, `pesoR 90.250`, `tpVag TV1`, `serie ABC`, `nVag 1234`, `nSeq 1`, `TU 50.500`; `vag` 2: `pesoBC 80.000`, `pesoR 70.000`, `serie DEF`, `nVag 5678`, `TU 40.000`.
   Cada referência passa no XSD principal e no do modal antes de virar contrato.

## Testes

`test/mdfe/gerarModais.test.ts`. `comModal(modal, infModal, f?)` parte de `referencia()`, troca `ide.modal` e `infModal` e aplica `f` (aquaviário: um `infMDFeTransp` no primeiro `infMunDescarga`; aéreo: `infEntregaParcial` 10 e 4 no primeiro `infCTe`).

- **"MDF-e aéreo/aquaviário/ferroviário igual à referência"**, um por modal: `gerarMDFe(comModal(…)) === ref('MDFe-<modal>')` (regra 10).
- **"cada modal passa no validarMDFe"**, um por modal: `validarMDFe(comAssinatura(xml))` é `[]`. Aéreo com `nVoo '1234'` dá 1 erro contendo `nVoo` (prova que o modal é validado).
- **"aéreo: obrigatórios"**: sem `dVoo` → `ErroDFe` `/dVoo/`; sem `matr` → `/matr/`.
- **"aéreo: infEntregaParcial só no aéreo"** (`:1677`): o mesmo `infCTe` com `ide.modal '1'` (rodo da `referencia()`) não leva `infEntregaParcial`; com `'2'` leva; com `qtdTotal 0` e `qtdParcial 0` não leva.
- **"aquav: ordem e omissões"** (`:1281-1346`): `tag` a `tag`, a sequência é a do XSD; sem `prtTrans`, `tpNav`, `MMSI` e listas, nenhuma dessas tags; `tpNav '1'` sai `<tpNav>1</tpNav>` logo depois de `prtTrans`.
- **"aquav: limites"** (`:1367`, `:1389`, `:1412`): 6 `infTermCarreg` → `ErroDFe` `/infTermCarreg/`; 6 `infTermDescarreg`; 31 `infEmbComb`; 5, 5 e 30 passam.
- **"aquav: infMDFeTransp só no aquaviário"** (`:1622`): com `ide.modal '1'` e o grupo informado, ausente; com `'3'`, presente logo depois de `</infCTe>`; com `indCarregaPosterior '1'` o `infCTe` some e o `infMDFeTransp` continua.
- **"ferrov: trem, vag e fuso"** (`:1487`): `dhTrem` sem `uf` → `ErroDFe`; com a UF do `REF`, `-03:00`; sem `dhTrem`, sem a tag; `pesoBC 100.5` → `100.500`; `nSeq 0` omitido, `tpVag` ausente omitido.
- **"ferrov: vag vazio"** → `ErroDFe` `/vag/`.
- **"modal x ide.modal"** e **"um só modal"** (da 03) agora também com `aereo`, `aquav` e `ferrov`; `gerarInfModal({ aereo })` não lança mais "parte 04".

## Passos

- [ ] Escrever as três referências à mão e `test/mdfe/gerarModais.test.ts`; validar cada referência no XSD (uma vez, na mão) antes de usá-la.
- [ ] `node --test test/mdfe/gerarModais.test.ts`: falha ("modal X entra na parte 04").
- [ ] `gerarAereo`, `gerarAquav`, `gerarFerrov` e `gerarInfModal`, um modal por vez, rodando o teste dele.
- [ ] `node --test test/mdfe/*.test.ts` verde; `npm test` e `npm run typecheck` verdes.
- [ ] `planos/mdfe/PROGRESSO.md`: parte 04 pronta e §Desvios: `dVoo` obrigatório; `ferrov` sem `vag` lança; listas aquaviárias acima do limite lançam; o ACBr, sem atribuir, parece emitir `<tpNav>0</tpNav>` (primeiro item do enum, `ACBrDFe.Conversao.pas:494-497`) e aqui `tpNav` ausente omite (confirme no ACBr antes de registrar); o ACBr alerta `xPref` de 14 caracteres (`:1480`) e o XSD aceita de 1 a 10.
- [ ] `git add src/mdfe/modelModais.ts src/mdfe/modais.ts src/mdfe/gerar.ts test/mdfe/MDFe-aereo.xml test/mdfe/MDFe-aquav.xml test/mdfe/MDFe-ferrov.xml test/mdfe/gerarModais.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem dado real; commit `feat(mdfe): modais aéreo, aquaviário e ferroviário`.

## Fora desta parte

DAMDFE dos modais (parte 10); layout 1.00 dos modais; `infDoc` além dos gates acima (02); assinatura e envio (05).

## Critério de pronto

Os três modais iguais às referências à mão e válidos no XSD de cada modal. Gates de `infMDFeTransp` e `infEntregaParcial` testados. `npm test` e `npm run typecheck` verdes; o teste do `REF` rodoviário continua verde. Desvios registrados.
