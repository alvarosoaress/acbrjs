# Parte 02: modelo e gerador do MDF-e fora do modal

**Objetivo:** tipos de `src/mdfe/model.ts` e `gerarMDFe` para tudo que não é `infModal`: `ide`, `emit`, `infDoc`, `seg`, `prodPred`, `tot`, `lacres`, `autXML`, `infAdic`, `infRespTec`, mais a chave (modelo 58).

**Pré-requisito:** parte 01 pronta em `planos/mdfe/PROGRESSO.md` (referência, XSD, `test/mdfe/apoio.ts`).

## Ler antes

- `planos/mdfe/00-visao-geral.md`: §Geração (ordem, `tpEmit`, omissões), §Interfaces entre partes
- `src/comum/xml.ts:17-45` (`tag`, `grupo`: atributos saem na ordem do objeto), `src/comum/util.ts:50` (`gerarCodigo`), `:67` (`dataHoraUF`), `:91` (`gerarChave`)
- `src/cte/grupos.ts:6-30` (`V2`, `OB`, `OB2`, `OB4`, `digitos`, `alfanum`, `doc`) e `src/cte/tipos.ts:55-59` (`Documento`): **copie e adapte**, não importe (`src/mdfe/` só importa de `src/comum/`)
- `test/cte/gerarCabecalho.test.ts` (molde dos testes); `test/mdfe/apoio.ts` e `MDFe-referencia.xml` (01)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrMDFe\Base\ACBrMDFe.XmlWriter.pas`:

| Linhas | O quê |
|---|---|
| 305-311, 365-410 | Chave (`modelo` 58), `Id`, `cDV`, `cMDF` relido da chave; ordem de `infMDFe`; `seg` e `prodPred` só no 3.00 |
| 412-512 | `ide`: `tpTransp` 431, `dhEmi` **depois de `modal`** 453-459, `dhIniViagem` 494, `indCanalVerde` 505, `indCarregaPosterior` 509; `dhCont` não existe |
| 514-553 | `infMunCarrega` (aviso acima de 50), `infPercurso` (acima de 25) |
| 555-626 | `emit` (`IE` só dígitos 562) e `enderEmit` (`AjustarMunicipioUF` 262-278 só troca para exterior: o emitente é sempre Brasil) |
| 1554-1634 | `infMunDescarga`: `tpEmit` 1 só `infCTe`/`infCT`, 2 e 3 só `infNFe`/`infNF`, tudo só se `indCarregaPosterior` ≠ 1; `infMDFeTransp` só se `modal` 3 |
| 1636-1698, 1700-1772 | `infCTe` (`SegCodBarra` 1656, `indReentrega` 1660, `infUnidTransp`, `peri`, `infEntregaParcial` só com `modal` 2 e `qtd` ≠ 0 em 1677, `indPrestacaoParcial` 1684, `infNFePrestParcial` 1847), `infUnidTransp`, `peri` |
| 1794-1825, 1867-1877 | `infUnidCarga` (`qtdRat` 3 casas), `infEntregaParcial` (4 casas) |
| 2030-2070, 2381-2423 | `infNFe` (mesma ordem, sem prestação parcial); `infMDFeTransp` (`chMDFe`, `indReentrega`, `infUnidTransp`, `peri`) |
| 2572-2627 | `seg`; `infResp/CNPJ` só com `respSeg` 2 (2613); `infSeg` se `tpEmit` 1 ou 3, ou com `xSeg` e CNPJ (2585) |
| 2629-2700 | `prodPred` (só com `xProd`, 388); `infLotacao` se há CEP ou latitude/longitude (2645); CEP vence latitude/longitude |
| 2702-2812 | `tot`, `lacres`, `autXML`, `infAdic` (só com `infAdFisco` ou `infCpl` não vazios, 2772), `infRespTec` (CSRT fora, como no CT-e) |

XSD `mdfeTiposBasico_v3.00.xsd`: `ide` 17-232, `emit` 233-293, `infDoc` 331-759, `seg` 760, `prodPred` 863, `infLotacao` 939 (*choice* CEP × latitude+longitude), `tot` 1017, `infRespTec` 1156, atributos de `infMDFe` 1217-1233; `TEndeEmi` 1375, `TUnidadeTransp` 2137, `TRespTec` 2254; `tiposGeralMDFe_v3.00.xsd`: `TDec_0302_0303` 261.

## Interfaces

- **Consome:** `tag`, `grupo`, `ErroDFe`, `UF`, `ufDoCodigo`, `gerarChave`, `gerarCodigo`, `dataHoraUF`.
- **Produz:**
  - `src/mdfe/grupos.ts` (nome novo, fora da tabela do 00): `V2`, `OB`, `OB2`, `OB4`, `OB6`, `V3`, `digitos`, `alfanum`, `doc(d: Documento)` (`CNPJ` por `alfanum`, senão `CPF`; nenhum dos dois lança). As outras partes importam daqui.
  - `src/mdfe/model.ts`, nomes do 00 mais os de apoio `InfMunCarrega`, `UnidTransp`, `UnidCarga`, `Peri`, `EnderEmit`, `LocalLotacao`, `InfEntregaParcial`; reexporta `UF`. Campos na ordem do XSD:
    - `MDFe` como no 00 (`infModal: InfModal`, de `modelModais.ts`)
    - `Ide { cUF: number; tpAmb: '1'|'2'; tpEmit: '1'|'2'|'3'; tpTransp?: '1'|'2'|'3'; serie: number; nMDF: number; cMDF?: number; modal: '1'|'2'|'3'|'4'; dhEmi: Date; tpEmis: '1'|'2'; procEmi: '0'; verProc: string; UFIni: UF|'EX'; UFFim: UF|'EX'; infMunCarrega: InfMunCarrega[]; infPercurso?: (UF|'EX')[]; dhIniViagem?: Date; indCanalVerde?: '1'; indCarregaPosterior?: '1' }` (`mod` e `cDV` não são campo: fixo 58 e calculado)
    - `Emit extends Documento { IE?: string; xNome; xFant?; enderEmit: EnderEmit }`; `EnderEmit { xLgr; nro; xCpl?; xBairro; cMun: string; xMun; CEP?: string; UF: UF; fone?; email? }`
    - `InfDoc { infMunDescarga: InfMunDescarga[] }`; `InfMunDescarga { cMunDescarga: string; xMunDescarga; infCTe?: InfCTe[]; infNFe?: InfNFe[]; infMDFeTransp?: InfMDFeTransp[] }`; `InfCTe { chCTe; SegCodBarra?; indReentrega?: '1'; infUnidTransp?: UnidTransp[]; peri?: Peri[]; infEntregaParcial?: { qtdTotal: number; qtdParcial: number }; indPrestacaoParcial?: '1'; infNFePrestParcial?: string[] }`; `InfNFe { chNFe; SegCodBarra?; indReentrega?; infUnidTransp?; peri? }`; `InfMDFeTransp { chMDFe; indReentrega?; infUnidTransp?; peri? }`
    - `UnidTransp { tpUnidTransp: '1'…'7'; idUnidTransp; lacUnidTransp?: string[]; infUnidCarga?: UnidCarga[]; qtdRat?: number }`; `UnidCarga { tpUnidCarga: '1'…'4'; idUnidCarga; lacUnidCarga?: string[]; qtdRat?: number }`; `Peri { nONU; xNomeAE?; xClaRisco?; grEmb?; qTotProd: string; qVolTipo? }`
    - `Seg { infResp: Documento & { respSeg: '1'|'2' }; infSeg?: { xSeg: string; CNPJ: string }; nApol?: string; nAver?: string[] }`
    - `ProdPred { tpCarga: '01'…'12'; xProd; cEAN?; NCM?; infLotacao?: { infLocalCarrega: LocalLotacao; infLocalDescarrega: LocalLotacao } }`; `LocalLotacao = { CEP: string } | { latitude: number; longitude: number }`
    - `Tot { qCTe?: number; qNFe?: number; qMDFe?: number; vCarga: number; cUnid: '01'|'02'; qCarga: number }`; `InfAdic { infAdFisco?; infCpl? }`; `InfRespTec { CNPJ; xContato; email; fone }`
  - `src/mdfe/modelModais.ts`: **provisório**, `export interface Rodo {}` e `export type InfModal = { rodo: Rodo }`. A 03 completa o `Rodo` e a 04 acrescenta `aereo | aquav | ferrov`.
  - `src/mdfe/cabecalho.ts`: `gerarIde(ide: Ide, cMDF: number, cDV: string): string`, `gerarEmit(e: Emit): string`, `gerarCabecalho(m: MDFe, cMDF: number, cDV: string): string` (de `<ide>` a `</emit>`).
  - `src/mdfe/documentos.ts`: `gerarInfDoc(d: InfDoc, ide: Pick<Ide, 'tpEmit' | 'modal' | 'indCarregaPosterior'>): string`, `gerarUnidTransp(u: UnidTransp[] | undefined): string`, `gerarPeri(p: Peri[] | undefined): string`.
  - `src/mdfe/corpo.ts`: `gerarSeg(s: Seg[] | undefined, tpEmit: Ide['tpEmit']): string`, `gerarProdPred`, `gerarTot`, `gerarLacres`, `gerarAutXML`, `gerarInfAdic`, `gerarInfRespTec` e `gerarCorpo(m: MDFe): string` (de `<infDoc>` a `</infRespTec>`).
  - `src/mdfe/modais.ts`: `gerarInfModal(m: InfModal): string`, **provisório**: lança `ErroDFe('validacao', 'infModal entra na parte 03')`.
  - `src/mdfe/gerar.ts`: `gerarChaveMDFe(m: MDFe, cMDF: number): string` e `gerarMDFe(m: MDFe): string`: `<MDFe xmlns="http://www.portalfiscal.inf.br/mdfe"><infMDFe Id="MDFe<chave>" versao="3.00">` + cabeçalho + `<infModal versaoModal="3.00">` + modal + corpo, sem `versao` na raiz.
  - `test/mdfe/apoio.ts`: `referencia(): MDFe` (objeto novo a cada chamada, igual a `MDFe-referencia.xml`, com `infModal: { rodo: {} }` até a 03).

## Entregas

1. **Chave:** `cMDF = ide.cMDF || gerarCodigo(ide.nMDF)`; `gerarChave({ cUF, dhEmi, cnpj: CNPJ ou CPF do emit, modelo: 58, serie, numero: nMDF, tpEmis, codigo: cMDF })`; `cDV` = último dígito. Nunca lida do objeto (regra 6).
2. **`gerarIde`:** ordem do XSD: `cUF, tpAmb, tpEmit, tpTransp?, mod 58, serie, nMDF, cMDF, cDV, modal, dhEmi, tpEmis, procEmi, verProc, UFIni, UFFim, infMunCarrega+, infPercurso*, dhIniViagem?, indCanalVerde?, indCarregaPosterior?`. `dhEmi` e `dhIniViagem` com `dataHoraUF(d, ufDoCodigo(cUF))`. Limites com `ErroDFe('validacao')`: `infMunCarrega` 1 a 50, `infPercurso` até 25 (o ACBr só alerta).
3. **`gerarEmit`:** `CNPJ|CPF` (`doc`; sem nenhum, `tag` obrigatório lança), `IE` com `digitos`, `xNome`, `xFant`, `enderEmit` (`xLgr, nro, xCpl, xBairro, cMun, xMun, CEP, UF, fone, email`).
4. **`gerarInfDoc`:** 1 a 1000 `infMunDescarga`; por município `cMunDescarga`, `xMunDescarga`, depois **só** a lista do `tpEmit` (1: `infCTe`; 2 e 3: `infNFe`) e **só** se `indCarregaPosterior` ≠ `'1'`; `infMDFeTransp` só com `modal` `'3'`. A lista que não cabe é descartada em silêncio, como o ACBr (a 05 faz o `verificar` avisar). Cada lista até 20000. `infCTe`: `chCTe, SegCodBarra, indReentrega, infUnidTransp*, peri*, infEntregaParcial, indPrestacaoParcial, infNFePrestParcial+`; `infEntregaParcial` só com `modal` `'2'`; `indPrestacaoParcial` e a lista de chaves andam juntos (um sem o outro: `ErroDFe`, o XSD os pede em par). `infNFe`: `chNFe, SegCodBarra, indReentrega, infUnidTransp*, peri*`. `infMDFeTransp`: `chMDFe, indReentrega, infUnidTransp*, peri*`. `infUnidTransp`: `tpUnidTransp, idUnidTransp, lacUnidTransp*, infUnidCarga*, qtdRat`; `infUnidCarga`: `tpUnidCarga, idUnidCarga, lacUnidCarga*, qtdRat`; `qtdRat` 3 casas, opcional. Listas internas até 990.
5. **`gerarSeg`:** `seg` > `infResp` (`respSeg`; `CNPJ` ou `CPF` só com `'2'`) > `infSeg` (`xSeg`, `CNPJ`) > `nApol` > `nAver*`. Com `tpEmit` `'1'` ou `'3'`, um `seg` sem `infSeg` lança `ErroDFe` (o writer cria o grupo sempre).
6. **`gerarProdPred`:** `tpCarga, xProd, cEAN, NCM, infLotacao`; `infLotacao` > `infLocalCarrega`, `infLocalDescarrega`, cada um `CEP` ou `latitude`+`longitude` com 6 casas (`OB6`, aceita 0).
7. **`gerarTot`:** `qCTe, qNFe, qMDFe` inteiros e opcionais (0 some), `vCarga` `OB2`, `cUnid`, `qCarga` `OB4`. **`gerarLacres`**/**`gerarAutXML`** (`doc`, até 10, senão `ErroDFe`) / **`gerarInfAdic`** (`infAdFisco`, `infCpl`; some sem nenhum) / **`gerarInfRespTec`** (`CNPJ, xContato, email, fone`).
8. **`gerarMDFe`:** monta como em Interfaces. Com `gerarInfModal` provisório, ele lança; os testes desta parte usam `gerarCabecalho` e `gerarCorpo` e trocam os trechos na referência.

**Desvios a registrar em `PROGRESSO.md` §Desvios:** `qCT`, `qNF`, `infCT`, `infNF` não portados (o XSD 3.00 não os tem; `XmlWriter:1589`, `1613`, `2709`, `2715`); `emit/IE` e `enderEmit/CEP` opcionais (XSD `:256`, `:1375`; o writer exige, 561 e 613); `infLotacao` exige os dois locais (o ACBr geraria um vazio, 2652-2662); limites e `infSeg` lançam em vez de alertar; `qtdRat` de `infUnidCarga` opcional (writer 1819, XSD 2201); `doc` não completa com zeros (`ACBrXmlWriter.pas:155`); `procEmi` só `'0'` (PAA fora).

## Testes

`test/mdfe/gerarCabecalho.test.ts`. `montar(m: MDFe)` troca em `REF` os trechos `<ide>…</emit>` e `<infDoc>…</infRespTec>` pelos gerados, para validar no XSD com `comAssinatura`.

- **"cabeçalho e corpo iguais aos da referência"**: `gerarCabecalho(referencia(), 12345678, '9')` e `gerarCorpo(referencia())` são os trechos de `REF`; `montar(referencia())` passa em `mdfe/mdfe_v3.00.xsd` (`[]`).
- **"chave modelo 58"**: `gerarChaveMDFe(referencia(), 12345678)` é `35261211222333000181580010000000011123456789`; sem `cMDF`, o código sai de `gerarCodigo(1)` e o `cDV` fecha o módulo 11.
- **"ide: opcionais"**: sem `tpTransp`, `dhIniViagem`, `indCanalVerde`, `indCarregaPosterior`, nenhuma das 4 tags aparece; com `tpTransp '2'` sai `<tpEmit>1</tpEmit><tpTransp>2</tpTransp><mod>58</mod>`; com os três finais, `</infPercurso><dhIniViagem>2026-12-10T12:00:00-03:00</dhIniViagem><indCanalVerde>1</indCanalVerde><indCarregaPosterior>1</indCarregaPosterior>`.
- **"dhEmi depois de modal, no fuso da UF"**: `cUF 51` (MT), instante `2026-12-10T10:00:00-03:00` → `<modal>1</modal><dhEmi>2026-12-10T09:00:00-04:00</dhEmi><tpEmis>`.
- **"tpEmit decide a lista de documentos"**: município com `infCTe` e `infNFe`: `tpEmit '1'` só `<infCTe>`; `'2'` e `'3'` só `<infNFe>`.
- **"indCarregaPosterior 1 tira os documentos"**: o município fica `<infMunDescarga><cMunDescarga>…</cMunDescarga><xMunDescarga>…</xMunDescarga></infMunDescarga>`; XSD `[]`.
- **"infMDFeTransp só no aquaviário"**: `modal '3'` gera `<infMDFeTransp><chMDFe>…</chMDFe><indReentrega>1</indReentrega>`; `modal '1'` não.
- **"infCTe na ordem do XSD"**: `SegCodBarra, indReentrega, infUnidTransp, peri, infEntregaParcial, indPrestacaoParcial, infNFePrestParcial` (modal `'2'`, `qtdTotal 10`, `qtdParcial 4` → `<qtdTotal>10.0000</qtdTotal><qtdParcial>4.0000</qtdParcial>`); com `modal '1'` o `infEntregaParcial` some; `indPrestacaoParcial '1'` sem chaves lança `ErroDFe` `/infNFePrestParcial/`.
- **"unidades: qtdRat com 3 casas"**: `<qtdRat>1.000</qtdRat>` em `infUnidCarga` e em `infUnidTransp`; sem `qtdRat`, nenhuma tag.
- **"seg: infResp e infSeg"**: `respSeg '1'` com `CNPJ` informado não gera `<CNPJ>` em `infResp`; `'2'` gera; `tpEmit '1'` sem `infSeg` lança `/infSeg/`; `tpEmit '2'` sem `infSeg` gera `seg` sem ele (XSD `[]`).
- **"prodPred: infLotacao"**: sem `infLotacao`, nada; `{ CEP: '14800000' }` nos dois; `{ latitude: -12.9716, longitude: -38.5013 }` → `<latitude>-12.971600</latitude><longitude>-38.501300</longitude>`; `{ latitude: 0, longitude: 0 }` → `0.000000` nos dois; XSD `[]`.
- **"tot: casas e omissão"**: `qCTe 0`, `qNFe` ausente somem; `vCarga 0` → `<vCarga>0.00</vCarga>`; `qCarga 2.8` → `<qCarga>2.8000</qCarga>`; `qCTe 12` → `<qCTe>12</qCTe>`.
- **"infAdic e infRespTec"**: `infAdic: { infCpl: '' }` e sem `infRespTec` não geram tag; com os dois campos, `<infAdFisco>` antes de `<infCpl>`.
- **"emit: CPF, IE só dígitos, sem CEP"**: `CPF '11144477735'`, `IE '123.456.789.012'` → `<CPF>…</CPF><IE>123456789012</IE>`; sem `IE` e sem `CEP`, nenhuma das tags; XSD `[]`; sem CNPJ e CPF lança `/CNPJ|CPF|obrigatório/`.
- **"limites lançam ErroDFe"**: 51 `infMunCarrega`, 26 `infPercurso`, 11 `autXML`, 0 `infMunDescarga` (tipo `validacao`).

## Passos

- [ ] Escrever `test/mdfe/gerarCabecalho.test.ts` e `referencia()` em `test/mdfe/apoio.ts`.
- [ ] `node --test test/mdfe/gerarCabecalho.test.ts`: falha (módulos ausentes).
- [ ] `grupos.ts`, `model.ts`, `modelModais.ts`, `cabecalho.ts`, `documentos.ts`, `corpo.ts`, `modais.ts`, `gerar.ts`; em `src/mdfe/index.ts` acrescente `export type * from './model.ts';`.
- [ ] `node --test test/mdfe/gerarCabecalho.test.ts`: passa; `npm test` e `npm run typecheck` verdes.
- [ ] `planos/mdfe/PROGRESSO.md`: parte 02 pronta e os desvios acima.
- [ ] `git add src/mdfe/ test/mdfe/apoio.ts test/mdfe/gerarCabecalho.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem dado real; commit `feat(mdfe): modelo e gerador do cabeçalho do MDF-e`.

## Fora desta parte

`rodo` e `infPag` (03), `aereo`, `aquav`, `ferrov` (04), o teste "gera o mesmo XML do ACBr" da raiz inteira, de `Id` antes de `versao` e do sorteio de `cMDF` em `gerarMDFe` (03, quando o modal deixa de lançar), assinatura, QR Code e `verificar` (05).

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Cabeçalho e corpo gerados iguais aos trechos da referência, `montar(referencia())` válido no XSD, chave de modelo 58 conferida, desvios registrados.
