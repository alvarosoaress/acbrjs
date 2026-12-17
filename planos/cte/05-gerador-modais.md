# Parte 05: gerador dos outros modais

**Objetivo:** `gerarInfModal` gera os modais aéreo, aquaviário, ferroviário, dutoviário e multimodal, cada `<infModal>` igual ao do `XMLModal*` do ACBr e cada modal válido no próprio XSD (`validarCTe`).

**Pré-requisito:** parte 04 pronta em `planos/cte/PROGRESSO.md` (`modais.ts` com `gerarRodo`, `validarInfModal` com a tabela dos 6 XSD).

## Ler antes

- `planos/cte/00-visao-geral.md`: §Geração (Modais), §Divergências, §Contratos de teste (Modais)
- `planos/cte/02-base.md`: `InfModal` e o teste "cada modal do ACBr passa no XSD do modal, menos o nOCA do aéreo"
- `planos/cte/04-gerador-carga.md`: `gerarInfModal(m, modal)`, a linha que lança "modal N entra na parte 05", `infModalDe`, `validarInfModal`
- `src/cte/modais.ts` (04) e `test/cte/gerarCarga.test.ts`: o padrão dos testes de modal (`rodo`)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\Base\ACBrCTe.XmlWriter.pas` (versão 4.00 sempre pelo ramo `VersaoDF >= ve300`):

| Linhas | O quê |
|---|---|
| 3687-3770 | `Gerar_ModalAereo`: `nMinu`, `nOCA`, `dPrevAereo`, `natCarga` (`:3734`), `tarifa` (`:3758`), `peri` (`Gerar_Peri :2450`, ramo 3.00+) |
| 3772-3990 | `Gerar_ModalAquav`: `vPrest`, `vAFRMM`, `xNavio`, `balsa` (até 3), `nViag`, `direc`, `irin`, `detCont` (`lacre` até 3, `infDoc`), `tpNav` por último |
| 3992-4193 | `Gerar_ModalFerrov`: `tpTraf`, `trafMut` só com `tpTraf` mútuo (`Gerar_TrafMut300 :4051`, com `ferroEnv :4085`, `enderFerro :4121`), `fluxo`. `idTrem`, `vFrete`, `detVag` (`:4163`) são do 2.00 |
| 4195-4225 | `Gerar_ModalDuto`: `vTar` (6 casas), `dIni`, `dFim`, `dRefPgto`, `classDuto`, `tpContratacao`, `codPontoEntrada`, `codPontoSaida`, `nContrato` |
| 4227-4264 | `Gerar_ModalMultimodal`: `COTM`, `indNegociavel`, `seg` (`infSeg`, `nApol`, `nAver`) só com `xSeg` informado |
| `ACBrCTe.Conversao.pas:895` | `versaoModal` `4.00` |

XSD em `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\` (`_v4.00.xsd`): `cteModalAereo` (`aereo` 5, `natCarga` 41, `tarifa` 121, `peri` 166), `cteModalAquaviario` (`aquav` 5, `detCont` 90, `infDoc` *choice* 127), `cteModalFerroviario` (`TEnderFer` 6, `ferrov` 93, `trafMut` 118), `cteModalDutoviario` (`duto` 6), `cteMultiModal` (`multimodal` 6, `seg` 38). XML: `<acbr>\Testes\Recursos\CTe\XMLModal{Aereo,Aquaviario,Ferroviario,Dutoviario,Multimodal}_CTe_400.xml`, todos fragmentos (`<CTe><infCte><infCTeNorm><infModal …>`).

## Interfaces

- **Consome:** `InfModal` e os tipos dos modais (`model.ts`/`modelModais.ts`, 02); `tag`, `grupo`, `OB`, `V2`, `OB2`, `doc`, `ie`, `digitos`; `gerarInfModal`, `validarInfModal`, `validarCTe`, `infModalDe` (04).
- **Produz** (`src/cte/modais.ts`): `gerarAereo(a: Aereo): string`, `gerarAquav(a: Aquav): string`, `gerarFerrov(f: Ferrov): string`, `gerarDuto(d: Duto): string`, `gerarMultimodal(m: Multimodal): string`; `gerarInfModal` passa a atender os 6.
- Campos usados (nomes do XSD; se a 02 nomeou diferente, vale o da 02):
  - `Aereo { nMinu?: string; nOCA?: string; dPrevAereo: DataISO; natCarga: { xDime?: string; cInfManu?: string[] }; tarifa: { CL: 'M' | 'G' | 'E'; cTar?: string; vTar: number }; peri?: { nONU: string; qTotEmb: string; infTotAP: { qTotProd: string; uniAP: '1' | '2' | '3' | '4' | '5' } }[] }`
  - `Aquav { vPrest: number; vAFRMM: number; xNavio: string; balsa?: string[]; nViag?: string; direc: 'N' | 'S' | 'L' | 'O'; irin: string; detCont?: { nCont: string; lacre?: string[]; infDoc?: { infNF?: { serie: string; nDoc: string; unidRat?: number }[]; infNFe?: { chave: string; unidRat?: number }[] } }[]; tpNav?: '0' | '1' }`
  - `Ferrov { tpTraf: '0' | '1' | '2' | '3'; trafMut?: { respFat: '1' | '2'; ferrEmi: '1' | '2'; vFrete: number; chCTeFerroOrigem?: string; ferroEnv?: { CNPJ: string; cInt?: string; IE?: string; xNome: string; enderFerro: { xLgr: string; nro?: string; xCpl?: string; xBairro?: string; cMun: string; xMun: string; CEP: string; UF: UF } }[] }; fluxo: string }`
  - `Duto { vTar?: number; dIni: DataISO; dFim: DataISO; dRefPgto?: DataISO; classDuto?: '1' | '2' | '3'; tpContratacao?: '0' | '1' | '2'; codPontoEntrada?: string; codPontoSaida?: string; nContrato?: string }`
  - `Multimodal { COTM: string; indNegociavel: '0' | '1'; seg?: { infSeg: { xSeg: string; CNPJ?: string }; nApol: string; nAver: string } }`

## Entregas

1. **`gerarAereo`:** `nMinu` (9 dígitos), `nOCA` (11 dígitos), `dPrevAereo` `OB`, `natCarga` (`xDime`, um `cInfManu` por código), `tarifa` (`CL`, `cTar`, `vTar` `OB2`), `peri` (`nONU`, `qTotEmb`, `infTotAP`). `natCarga` sem `xDime` e sem `cInfManu` lança `ErroDFe('validacao', 'aereo/natCarga: informe xDime ou cInfManu')` (o grupo é obrigatório no XSD, `:41`). `cInfManu` sai como o chamador informa (`'01'`..`'15'`, `'99'`).
2. **`gerarAquav`:** ordem do ACBr acima; `vPrest` e `vAFRMM` `OB2`; `balsa` → `<balsa><xBalsa>`; `lacre` → `<lacre><nLacre>`; `unidRat` 2 casas. `infDoc` do `detCont` com `infNF` e `infNFe` juntos lança `ErroDFe` (o XSD é *choice*: use um `detCont` por lista, como o XML do ACBr).
3. **`gerarFerrov`:** `tpTraf '1'` exige `trafMut` (`ErroDFe` sem ele) e só ele o aceita (`ErroDFe` com outro `tpTraf`); `vFrete` `OB2`; `ferroEnv` → `CNPJ`, `cInt`, `IE`, `xNome`, `enderFerro` (`CEP` obrigatório, `nro` e `xBairro` opcionais).
4. **`gerarDuto`:** `vTar` com 6 casas (`{ obrigatorio: false, casas: 6 }`; `0.5` → `0.500000`); o resto opcional na ordem do XSD.
5. **`gerarMultimodal`:** `seg` só com `infSeg`; sem `CNPJ` sai `<CNPJ/>` (o XSD o exige, `TCnpjOpc` aceita vazio): constante no código, a única tag fora de `tag()`/`grupo()`, com comentário. `nApol` e `nAver` `OB`.
6. **`gerarInfModal`:** os 6 casos; o aviso "entra na parte 05" some.

**Divergências do 00 que caem aqui** (em §Desvios): `aereo/dPrevAereo` e `natCarga` obrigatórios; `ferrov/trafMut/vFrete` obrigatório; `multimodal/seg/nApol` e `nAver` obrigatórios. Novas: **`cInfManu`**: o ACBr usa `TpInfManuToStrV2` (`ACBrCTe.Conversao.pas:986`: `1`..`9`), que o XSD recusa (`01`..`15`, `99`); **aquav `infDoc`** *choice* (o ACBr gera `infNF` e `infNFe` juntos); **ferroviário**: `trafMut` com `tpTraf` ≠ `1` é ignorado pelo ACBr, aqui lança.

## Testes

`test/cte/gerarModais.test.ts`. `comModal(modal, infModal)` parte de `referencia()` com `ide.modal` e `infCTeNorm.infModal` trocados. Cada objeto leva os valores do `XMLModal*` correspondente.

- **"cada infModal igual ao do ACBr"**, um teste por modal: `infModalDe(gerarCTe(comModal(…)))` igual ao `infModalDe(ref('XMLModal<Nome>_CTe_400'))`. Aéreo: `nMinu '000000001'`, **`nOCA '01'`** (igualdade com o valor do ACBr), `dPrevAereo '2024-01-17'`, `xDime '1234X1234X1234'`, `cInfManu ['01', '02']`, `tarifa { CL 'G', cTar '123', vTar 10 }`, 2 `peri` (`1234`/`5678`). Aquaviário: `vPrest 10`, `vAFRMM 11`, `xNavio 'Titanic'`, balsas `ABC` e `DEF`, `nViag '1'`, `direc 'S'`, `irin 'S'`, 2 `detCont`, `tpNav '0'`. Ferroviário: `tpTraf '1'`, `respFat '1'`, `ferrEmi '1'`, `vFrete 10`, 2 `ferroEnv`, `fluxo '1234567890'`. Dutoviário: `vTar 10`, `dIni '2024-01-15'`, `dFim '2024-01-20'` (`<vTar>10.000000</vTar>`). Multimodal: `COTM '1234'`, `indNegociavel '0'`, `seg` com `CNPJ` do arquivo.
- **"cada modal passa no validarCTe"**, um por modal: `validarCTe(comAssinatura(xml))` é `[]` para aquaviário, ferroviário, dutoviário e multimodal. Aéreo: com `nOCA '01'` dá 1 erro contendo `nOCA`; com `nOCA '12345678901'` dá `[]`.
- **"aereo: natCarga vazio e dPrevAereo"**: `natCarga: {}` → `/natCarga/`; sem `dPrevAereo` → `/dPrevAereo/`.
- **"aquav: infDoc com infNF e infNFe"** → `ErroDFe` `/infDoc/`; `vAFRMM 0` sai `<vAFRMM>0.00</vAFRMM>`.
- **"ferrov: trafMut e tpTraf"**: `tpTraf '1'` sem `trafMut` → `/trafMut/`; `tpTraf '0'` com `trafMut` → `/trafMut/`; `tpTraf '0'` sem ele sai `<tpTraf>0</tpTraf><fluxo>…` e passa no XSD; `vFrete 0` sai `0.00`.
- **"duto: vTar"**: ausente some; `0.5` sai `<vTar>0.500000</vTar>`.
- **"multimodal: seg sem CNPJ"**: `<infSeg><xSeg>…</xSeg><CNPJ/></infSeg>`, XSD `[]`; sem `seg`, nenhuma tag `seg`.
- **"modal diferente de ide.modal"**: `{ duto }` com `modal '01'` → `ErroDFe`; `{ duto }` com `modal '05'` passa.

## Passos

- [ ] Escrever `test/cte/gerarModais.test.ts`.
- [ ] `node --test test/cte/gerarModais.test.ts`: falha ("modal N entra na parte 05").
- [ ] Os cinco geradores em `src/cte/modais.ts`, um modal por vez, rodando o teste dele; `gerarInfModal` completo.
- [ ] `node --test test/cte/*.test.ts`: passa.
- [ ] `npm test` e `npm run typecheck` verdes.
- [ ] `planos/cte/PROGRESSO.md`: desvios acima e o `cInfManu`.
- [ ] Commit `feat(cte): gerador dos modais aéreo, aquaviário, ferroviário, dutoviário e multimodal`, `git add` de `src/cte/modais.ts`, `test/cte/gerarModais.test.ts`, `planos/cte/PROGRESSO.md`.

## Fora desta parte

`detVag`, `idTrem` e os campos 2.00 (fora do layout 4.00); `rodo` (04); modais no Simplificado (11, só 01 a 03); DACTE dos modais (14).

## Critério de pronto

Os 5 `<infModal>` iguais aos do ACBr e cada modal válido no XSD dele (o aéreo com `nOCA` de 11 dígitos). `npm test` e `npm run typecheck` verdes, contrato do OS verde. Desvios registrados.
