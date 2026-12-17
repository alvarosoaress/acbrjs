# Parte 02: base do modelo 57

**Objetivo:** XSD do 57 em `schemas/cte/`, tipos do modelo 57 em `src/cte/model.ts`, XML de referência do ACBr em `test/cte/` e a entrada `acbrjs/cte` exportando os tipos.

**Pré-requisito:** parte 01 pronta em `planos/cte/PROGRESSO.md`.

## Ler antes

- `planos/cte/00-visao-geral.md`: §Geração, §Divergências, §Contratos de teste
- `src/cte/tipos.ts` (parte 01): `Endereco`, `Emit`, `Documento`, `Compl`/`ObsCampo`, `VPrest`/`Comp`, `ICMS`, `ICMSUFFim`, `IBSCBS`, `CompraGov`, `Pgto`, `Cobr`, `InfRespTec`, `DataISO`, `UF`
- `src/cte/os/model.ts` (antes da parte 01, `src/cte/model.ts:1-343`): estilo dos comentários e das uniões de string
- `test/nfe/apoio.ts:158-166`: `comAssinatura` com `Signature` vazia, o modelo do 57
- `schemas/CLAUDE.md`

## Referência no ACBr

XSD em `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\` (`cteTiposBasico_v4.00.xsd`, tipo `TCTe`):

| Linhas | O quê |
|---|---|
| 2803-5182 | `TCTe` inteiro |
| 2814-3308 | `ide`; `toma3` 3121, `toma4` 3150, `dhCont`/`xJust` 3237-3259 |
| 3309-3705 | `compl`; `fluxo` 3352, `Entrega` 3420-3605, `origCalc` 3606 |
| 3706-3809 | `emit`: CNPJ **ou CPF** (3712), `IE` opcional (3728) |
| 3810, 3884, 3943, 4002 | `rem`, `exped`, `receb`, `dest` (`ISUF` só no dest, 4049; `xFant` só no rem, 3852) |
| 4124-4215 | `imp` (`TImp` 7004: tem `ICMS60`, que o `TImpOS` não tem) |
| 4238-5050 | choice `infCTeNorm` (4239) × `infCteComp` 1..10 (5036) |
| 4345-4648 | `infDoc` (choice 4353), `docAnt` 4649 (`IE`+`UF` em sequência opcional, 4676) |
| 4791-4825 | `infModal`: `xs:any` (4797) e `versaoModal` (4813) |
| 6572 | `TEndereco` (`CEP`, `cPais`, `xPais` opcionais) |
| 7759, 7817 | `TUnidadeTransp`, `TUnidCarga` (`qtdRat` `TDec_0302_0303`) |

Modais: `cteModalRodoviario_v4.00.xsd` (`rodo` 6), `cteModalAereo_v4.00.xsd` (`aereo` 5), `cteModalAquaviario_v4.00.xsd` (`aquav` 5), `cteModalFerroviario_v4.00.xsd` (`TEnderFer` 6, `ferrov` 93), `cteModalDutoviario_v4.00.xsd` (`duto` 6), `cteMultiModal_v4.00.xsd` (`multimodal` 6). Nenhum nome global colide com os XSD já copiados.

Writer: `Base\ACBrCTe.XmlWriter.pas` (linhas no 00, §Referências). Demo: `<acbr>\Exemplos\ACBrDFe\ACBrCTe\Delphi\Frm_ACBrCTe.pas:1307-1932` (`AlimentarCTe`; `fluxo` 1409-1418, `Entrega` 1421-1439).

## Interfaces

- **Consome:** os tipos de `src/cte/tipos.ts` listados em "Ler antes"; `validarXSD(xml, schema): Promise<string[]>` (`src/comum/xsd.ts:29`); `gerarChave(d: DadosChave): string` (`src/comum/util.ts:91`).
- **Produz** (`src/cte/model.ts`), usados pelas partes 03 a 07 e 11:
  - `CTe { ide: Ide; compl?: ComplCTe; emit: EmitCTe; rem?, exped?, receb?, dest?: Participante; vPrest: VPrest; imp: Imp; pgtoVinc?: Pgto[]; infCTeNorm?: InfCTeNorm; infCteComp?: InfCteComp[]; autXML?: Documento[]; infRespTec?: InfRespTec }`
  - `Ide`: os campos do XSD na ordem dele; `tpEmis: '1' | '2' | '4' | '7' | '8'`; `tpCTe: '0' | '1' | '3'`; `modal: '01'…'06'`; `tpServ: '0' | '1' | '2' | '3' | '4'`; `retira: '0' | '1'`; `indGlobalizado?: '1'`; `UFIni`/`UFFim: UF | 'EX'`; `toma: Toma`; `dhCont?`, `xJust?`, `gCompraGov?`, `tpPagAnt?`, `gPagAntecipado?`, `gMultaJuros?` como no OS
  - `Toma = { toma: '0' | '1' | '2' | '3' } | Toma4`; `Toma4 extends Documento { toma: '4'; IE?; xNome; xFant?; fone?; enderToma: EnderecoPais; email? }`; `EnderecoPais = Endereco & { cPais?: string; xPais?: string }`
  - `ComplCTe = Compl & { fluxo?: Fluxo; Entrega?: Entrega; origCalc?: string; destCalc?: string }`; `Fluxo { xOrig?; pass?: string[]; xDest?; xRota? }`; `Entrega { data: { tpPer: '0' } | { tpPer: '1' | '2' | '3'; dProg: DataISO } | { tpPer: '4'; dIni: DataISO; dFim: DataISO }; hora: { tpHor: '0' } | { tpHor: '1' | '2' | '3'; hProg: string } | { tpHor: '4'; hIni: string; hFim: string } }` (hora `hh:mm:ss`)
  - `EmitCTe = Omit<Emit, 'CNPJ' | 'IE'> & Documento & { IE?: string }`
  - `Participante extends Documento { IE?; xNome; xFant? (só rem); fone?; ISUF? (só dest); ender: EnderecoPais; email? }`
  - `ICMS60 { tipo: 'ICMS60'; CST: '60'; vBCSTRet; vICMSSTRet; pICMSSTRet; vCred?; vICMSDeson?; cBenef? }`; `Imp { ICMS: ICMS | ICMS60; vTotTrib?; infAdFisco?; ICMSUFFim?; IBSCBS?; vTotDFe? }` (sem `infTribFed`)
  - `InfCTeNorm { infCarga: InfCarga; infDoc?: InfDoc; docAnt?: DocAnt[]; infModal: InfModal; veicNovos?: VeicNovo[]; cobr?: Cobr; infCteSub?: InfCteSub; infGlobalizado?: { xObs: string }; infServVinc?: string[] }`
  - `InfCarga { vCarga?; proPred; xOutCat?; infQ: InfQ[]; vCargaAverb? }`; `InfQ { cUnid: '00'…'05'; tpMed; qCarga }`
  - `InfDoc { infNF?: InfNF[]; infNFe?: InfNFe[]; infOutros?: InfOutros[]; infDCe?: string[] }`; cada documento com `infUnidCarga?: UnidCarga[]; infUnidTransp?: UnidTransp[]`; `UnidCarga { tpUnidCarga: '1'…'4'; idUnidCarga; lacUnidCarga?: string[]; qtdRat? }`; `UnidTransp { tpUnidTransp: '1'…'7'; idUnidTransp; lacUnidTransp?: string[]; infUnidCarga?: UnidCarga[]; qtdRat? }`
  - `InfNF { nRoma?; nPed?; mod: '01' | '04'; serie; nDoc; dEmi; vBC; vICMS; vBCST; vST; vProd; vNF; nCFOP; nPeso?; PIN?; dPrev? }`; `InfNFe { chave; PIN?; dPrev? }`; `InfOutros { tpDoc: '00' | '10' | '59' | '65' | '99'; descOutros?; nDoc?; dEmi?; vDocFisc?; dPrev? }`
  - `DocAnt extends Documento { IE?; UF?: UF; xNome; idDocAnt: IdDocAnt[] }` (um `emiDocAnt`); `IdDocAnt { idDocAntPap?: IdDocAntPap[]; idDocAntEle?: string[] }`; `IdDocAntPap { tpDoc; serie; subser?; nDoc; dEmi }`
  - `VeicNovo { chassi; cCor; xCor; cMod; vUnit; vFrete }`; `InfCteSub { chCte; indAlteraToma?: '1' }`; `InfCteComp { chCTe: string }`
  - `InfModal = { rodo: Rodo } | { aereo: Aereo } | { aquav: Aquav } | { ferrov: Ferrov } | { duto: Duto } | { multimodal: Multimodal }`, cada um com os campos do XSD do modal (aéreo: `dPrevAereo` e `natCarga { xDime?; cInfManu?: string[] }` obrigatórios; ferroviário: `trafMut.vFrete` obrigatório, `enderFerro` com `nro?`/`xBairro?`; multimodal: `seg?: { infSeg: { xSeg; CNPJ? }; nApol; nAver }`)
- `test/cte/apoio.ts`: `REF: string`, `ref(nome: string): string`, `comAssinatura(xml: string): string`, `referencia(): CTe`, `validar` (= `validarXSD`).

## Entregas

1. **XSD:** copie de `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\` para `schemas/cte/`, sem alterar: `cte_v4.00.xsd`, `procCTe_v4.00.xsd`, `retCTe_v4.00.xsd`, `cteModalRodoviario_v4.00.xsd`, `cteModalAereo_v4.00.xsd`, `cteModalAquaviario_v4.00.xsd`, `cteModalFerroviario_v4.00.xsd`, `cteModalDutoviario_v4.00.xsd`, `cteMultiModal_v4.00.xsd`. Os incluídos (`cteTiposBasico`, `tiposGeralCTe`, `DFeTiposBasicos`, `xmldsig-core-schema`) já estão lá, idênticos ao ACBr (conferido em 2026-12-16). Acrescente as linhas na tabela de `schemas/CLAUDE.md`.
2. **XML de referência:** copie de `<acbr>\Testes\Recursos\CTe\` para `test/cte/`, sem alterar: `XMLCompleto_CTe_400.xml`, `XMLCompleto_CTe_Comp_400.xml`, os 7 `XMLGrupoICMS*_CTe_400.xml`, os 5 `XMLGrupo{InfNFe,infNF,InfOutros,IdDocAntEle,IdDocAntPap}_CTe_400.xml` e os 6 `XMLModal*_CTe_400.xml`. O recorte de `infCTeSupl` e `Signature` fica em `REF` (entrega 5), não no arquivo: a regra de `test/CLAUDE.md` proíbe editar a saída do ACBr.
3. **`src/cte/model.ts`:** os tipos de "Produz", importando de `./tipos.ts` e reexportando `UF` e `DataISO`. Cada campo com a opcionalidade do XSD, não a do ACBr; o comentário do campo diz o valor de cada código. Números são `number`; códigos, chaves, CEP, IE e `nMinu` são `string`. Passou de ~600 linhas: os modais vão para `src/cte/modelModais.ts`, reexportados por `model.ts`.
4. **`src/cte/index.ts`:** acrescente `export type * from './model.ts';` ao que a parte 01 deixou (serviços da família). Nada do OS.
5. **`test/cte/apoio.ts`:**
   - `ref(nome)` lê `test/cte/<nome>.xml`; `REF` é `ref('XMLCompleto_CTe_400')` sem a declaração `<?xml…?>`, sem `<infCTeSupl>…</infCTeSupl>` e sem `<Signature…</Signature>`.
   - `comAssinatura(xml)` põe antes de `</CTe>` uma `Signature` vazia com `Reference URI="#CTe<chave do xml>"`, igual à de `test/nfe/apoio.ts:158-166`. A `Signature` do XML do ACBr não serve: o `DigestValue` dela não é base64.
   - `referencia()` devolve um `CTe` novo a cada chamada, com os dados de `XMLCompleto_CTe_400.xml`: `cCT` 12194217, `dhEmi` `new Date('2024-01-12T17:23:09-03:00')`, `toma` com `toma: '4'`, `Entrega` sem data e sem hora, `infModal: { rodo }`. Em `rem`/`exped`/`receb`/`dest`, `xNome` recebe um nome qualquer (o XML traz o texto de homologação que o gerador põe, parte 03).

## Testes

`test/cte/base.test.ts`:

- **"XML completo do ACBr passa no cte_v4.00.xsd"**: `validar(comAssinatura(REF), 'cte/cte_v4.00.xsd')` é `[]`.
- **"cada modal do ACBr passa no XSD do modal, menos o nOCA do aéreo"**: de cada `XMLModal*`, recorte o elemento do modal (`<rodo>`, `<aereo>`…), ponha `xmlns="http://www.portalfiscal.inf.br/cte"` e valide no XSD dele. Rodoviário, aquaviário, ferroviário, dutoviário e multimodal dão `[]`; o aéreo dá 1 erro, que contém `nOCA`.
- **"referencia() leva à chave do XML do ACBr"**: `gerarChave({ cUF, dhEmi, cnpj: emit.CNPJ, modelo: 57, serie, numero: nCT, tpEmis, codigo: cCT })` com os campos de `referencia()` é igual ao `Id` de `REF` sem o prefixo `CTe`.

O resto do modelo é conferido pelo `npm run typecheck` (o `referencia()` tem de casar com `CTe`) e pelas partes 03 a 05.

## Passos

- [ ] Escrever `test/cte/base.test.ts` e o esqueleto de `test/cte/apoio.ts` (`ref`, `REF`, `comAssinatura`, `validar`).
- [ ] `node --test test/cte/base.test.ts`: falha (XSD e XML ainda não copiados).
- [ ] Copiar os XSD (entrega 1) e os XML (entrega 2).
- [ ] Escrever `src/cte/model.ts` e `referencia()`.
- [ ] Exportar os tipos em `src/cte/index.ts`.
- [ ] `node --test test/cte/base.test.ts`: passa.
- [ ] `npm test` e `npm run typecheck` verdes (o contrato do OS continua verde).
- [ ] Registrar em `planos/cte/PROGRESSO.md`: XSD copiados, a revisão do ACBr, o recorte de `REF`.
- [ ] Commit `feat(cte): XSD, XML de referência e tipos do modelo 57`, com `git add` de `schemas/cte/`, `schemas/CLAUDE.md`, `src/cte/model.ts`, `src/cte/index.ts` e `test/cte/`.

## Fora desta parte

Gerador (partes 03 a 05), `validarCTe` (parte 04), `cteReal` (parte 06), Simplificado (parte 11). Os XSD de eventos, distribuição e cadastro entram nas partes que os usam.

As divergências ACBr × XSD do 00 já ficam decididas no modelo (CPF no `emit`, `CEP` e `vCarga` opcionais, `dPrevAereo`/`natCarga`/`trafMut.vFrete`/`nApol`/`nAver` obrigatórios, listas do *choice* como campos opcionais). Quem as registra em §Desvios é a parte que gera o grupo.

## Critério de pronto

`npm test` e `npm run typecheck` verdes, contrato do OS verde. `test/cte/base.test.ts` passa. `import type { CTe } from 'acbrjs/cte'` compila depois de `npm run build`.
