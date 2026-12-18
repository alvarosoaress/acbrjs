# Parte 03: modal rodoviário do MDF-e

**Objetivo:** `gerarInfModal` gera o `<infModal versaoModal="3.00"><rodo>` igual ao do ACBr, `gerarInfPag` fica pronto para os eventos da parte 07, `validarMDFe` valida também o modal, e o teste "gera o mesmo XML do ACBr" fecha contra `REF`.

**Pré-requisito:** partes 01 e 02 prontas em `planos/mdfe/PROGRESSO.md` (`REF`, `ref`, `comAssinatura`, `validarMDFe` só do principal, `gerarMDFe` sem o modal, `referencia()`).

## Ler antes

- `planos/mdfe/00-visao-geral.md`: §Geração (particularidades), §Contratos de teste, §Interfaces entre partes
- `planos/mdfe/02-modelo-cabecalho.md`: `model.ts` (`Ide.modal`, `Documento`), os helpers de tag (`doc`, `OB`, `OB2`, `digitos`) e o ponto de `gerar.ts` onde o `infModal` entra, entre `emit` e `infDoc`. Se a 02 nomeou diferente, vale o da 02
- `src/cte/modais.ts:11-19` (`gerarRodo`) e `:86-93` (`gerarInfModal`); `src/cte/xsd.ts:9-21` (`validarInfModal`); `src/cte/grupos.ts:7-20` (`OB`, `doc`, `ie`). São o molde; o MDF-e não os importa (00 §Pastas)
- `src/comum/xml.ts:17` (`tag`) e `:42` (`grupo`); `test/cte/apoio.ts:208` (`infModalDe`)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrMDFe\Base\ACBrMDFe.XmlWriter.pas`:

| Linhas | O quê |
|---|---|
| 628-644 | `Gerar_InfModal`: atributo `versaoModal` (`3.00` em `ACBrMDFe.Conversao.pas:287-304`); o modal sai pelo `ide.modal` |
| 646-698 | `Gerar_ModalRodo`: `infANTT`, `veicTracao`, `veicReboque*`, `codAgPorto`, `lacRodo*`. Os ramos `ve100` (`RNTRC`/`CIOT`/`valePed` soltos) ficam fora |
| 663-667 | `infANTT` só com `RNTRC`, `infCIOT`, `valePed/disp`, `infContratante` ou `infPag` |
| 700-731 | `infANTT`: `RNTRC`, `infCIOT*` (734-754), `valePed` (716-719; `disp` 809-842, `categCombVeic` 779), `infContratante*` (844-874; `infContrato` 865-869), `infPag*` |
| 887-948 | `infPag`: `xNome`, `idEstrangeiro` ou CNPJ/CPF, `Comp*` (950-973), `vContrato`, `indAltoDesemp` (918), `indPag`, `vAdiant`, `indAntecipaAdiant` (927-929, literal `1`), `infPrazo*` só com `indPag` 1 (931-938; `nParcela` 3 dígitos, 986-987), `tpAntecip` (940), `infBanc` sempre (943) |
| 1000-1021 | `infBanc`: `PIX`, senão `CNPJIPEF`, senão `codBanco` + `codAgencia` |
| 1023-1073 | `veicTracao`: `capKG` opcional (1042), `prop` só com CNPJ/CPF, RNTRC ou nome (1048), `condutor*` (1115; máx. 10, 1133), `tpRod`, `tpCar`, `UF` opcional |
| 1075-1113 | `prop`: CNPJ/CPF, `RNTRC`, `xNome`, `IE` (`ISENTO` como está; vazio sai `<IE/>`, 1088-1103), `UF`, `tpProp` |
| 1137-1226 | `veicReboque*`: máx. 3 (1184), `capKG` **obrigatório** (1160), `prop` igual ao da tração |
| 1228-1245 | `lacRodo*` (`nLacre`) |

XSD: `<acbr>\Exemplos\ACBrDFe\Schemas\MDFe\mdfeModalRodoviario_v3.00.xsd` (`infANTT` 20, `valePed/disp` 45 e `categCombVeic` 80, `infPag` 156, `infBanc` 272, `veicTracao` 312, `veicReboque` 460). Demo: `Frm_ACBrMDFe.pas:513-640` (valores de `REF`). `tpValePed` do XSD aceita só `01` e `04`; o ACBr aceita também `02` e `03`.

## Interfaces

- **Consome:** `Ide`, `Documento` (02); `gerarMDFe`, `referencia()`; `REF`, `ref`, `comAssinatura` (01); `validarXSD` (`src/comum/xsd.ts`).
- **Produz:**
  - `src/mdfe/modelModais.ts`: `InfModal = { rodo: Rodo } | { aereo: Aereo } | { aquav: Aquav } | { ferrov: Ferrov }` (a 04 troca os três últimos por tipos reais; aqui `Aereo`, `Aquav` e `Ferrov` entram como `interface` vazia com o comentário "parte 04"). `Rodo { infANTT?: InfANTT; veicTracao: VeicTracao; veicReboque?: VeicReboque[]; codAgPorto?: string; lacRodo?: string[] }`; `InfANTT { RNTRC?: string; infCIOT?: { CIOT?: string; CNPJ?: string; CPF?: string }[]; valePed?: { disp: DispValePed[]; categCombVeic?: '02' | '04' | '06' | '07' | '08' | '10' | '11' | '12' | '13' | '14' }; infContratante?: InfContratante[]; infPag?: InfPag[] }`; `DispValePed { CNPJForn: string; CNPJPg?: string; CPFPg?: string; nCompra?: string; vValePed: number; tpValePed?: '01' | '04' }`; `InfContratante { xNome?: string; CNPJ?: string; CPF?: string; idEstrangeiro?: string; infContrato?: { NroContrato: string; vContratoGlobal: number } }`; `InfPag { xNome?: string; CNPJ?: string; CPF?: string; idEstrangeiro?: string; Comp: { tpComp: '01' | '02' | '03' | '04' | '99'; vComp: number; xComp?: string }[]; vContrato: number; indAltoDesemp?: '1'; indPag: '0' | '1'; vAdiant?: number; indAntecipaAdiant?: '1'; infPrazo?: { nParcela: number; dVenc: DataISO; vParcela: number }[]; tpAntecip?: '0' | '1' | '2'; infBanc: { PIX?: string; CNPJIPEF?: string; codBanco?: string; codAgencia?: string } }`; `VeicTracao { cInt?: string; placa: string; RENAVAM?: string; tara: number; capKG?: number; capM3?: number; prop?: PropVeic; condutor?: { xNome: string; CPF: string }[]; tpRod: '01'..'06'; tpCar: '00'..'05'; UF?: UF }`; `VeicReboque` (igual, sem `condutor` e `tpRod`, com `capKG: number`); `PropVeic { CNPJ?: string; CPF?: string; RNTRC: string; xNome: string; IE?: string; UF: UF; tpProp: '0' | '1' | '2' }`. Se a 02 já definiu `DataISO` e `Documento`, reuse; os nomes de campo acima são os do XSD.
  - `src/mdfe/modais.ts`: `gerarInfModal(m: InfModal): string` (`<infModal versaoModal="3.00">`; mais de uma chave lança `ErroDFe`; `aereo`, `aquav` e `ferrov` lançam `ErroDFe('validacao', 'modal X entra na parte 04')`), `gerarInfPag(p: InfPag[]): string` (só os `<infPag>`, sem `rodo` nem `infANTT`: a 07 o usa nos eventos 110116 e 110118).
  - `src/mdfe/xsd.ts`: `validarInfModal(xml)` (tabela `rodo` → `mdfeModalRodoviario`, `aereo`, `aquav`, `ferrov`) e `validarMDFe` = principal + modal.
  - `src/mdfe/gerar.ts`: `gerarMDFe` chama `gerarInfModal(mdfe.infModal)` e lança `ErroDFe` se a chave do modal não bater com `ide.modal` (`rodo` 1, `aereo` 2, `aquav` 3, `ferrov` 4).
  - `src/mdfe/index.ts`: exporta os tipos acima e `gerarInfPag`.

## Entregas

1. **Tipos** em `modelModais.ts`. Números como `number` (`tara`, `capKG`, `capM3`, `vContrato`, `nParcela`); `placa`, `RNTRC`, `RENAVAM`, `CIOT`, CNPJ e CPF como `string`.
2. **`gerarRodo` (interno)** na ordem do XSD: `infANTT`, `veicTracao`, `veicReboque*`, `codAgPorto`, `lacRodo*`. `infANTT` só com o gatilho de `:663-667` (portado; `categCombVeic` sozinho não o dispara).
3. **`infANTT`:** `RNTRC` só dígitos, depois `infCIOT`, `valePed`, `infContratante`, `infPag`. `valePed/disp`: `CPFPg` quando o documento tem 11 dígitos (823-828), `vValePed` `OB2`, `categCombVeic` depois dos `disp`. `valePed` com `categCombVeic` e sem `disp` dentro de um `infANTT` que já existe lança `ErroDFe` (o ACBr emite e o XSD recusa; desvio).
4. **`gerarInfPag`:** `infBanc` sempre, na escolha `PIX` > `CNPJIPEF` > `codBanco` + `codAgencia` (os dois obrigatórios, `ErroDFe` sem eles). `vAdiant` `V2`; `indAltoDesemp` e `indAntecipaAdiant` só saem com `'1'`, como literal; `infPrazo` só com `indPag '1'`, `nParcela` com 3 dígitos; `xComp` e `tpAntecip` opcionais.
5. **`infContratante`:** `idEstrangeiro` ou documento; `infContrato` só com `NroContrato` **e** `vContratoGlobal` diferente de 0.
6. **Veículos:** `veicTracao.capKG` opcional, `veicReboque.capKG` `OB` (0 sai `0`); `prop` só com documento, `RNTRC` ou `xNome` (então `RNTRC`, `xNome`, `UF`, `tpProp` obrigatórios); `IE` `ISENTO` fica, número vira dígitos, vazio sai `<IE/>` (constante no código, com comentário: a única tag fora de `tag()`; o XSD aceita vazio). Mais de 3 reboques ou 10 condutores lançam `ErroDFe` (o ACBr só alerta, `:1184`, `:1133`; desvio).
7. **`validarInfModal`:** o XSD principal tem `xs:any processContents="skip"` no `infModal` (`mdfeTiposBasico_v3.00.xsd:300`); extraia o miolo, ponha `xmlns="http://www.portalfiscal.inf.br/mdfe"` e valide em `mdfe/mdfeModalRodoviario_v3.00.xsd`. Modal desconhecido devolve `['Modal desconhecido: X']`.
8. **`referencia()`** (em `test/mdfe/apoio.ts`) ganha o `infModal` com os valores do `REF` (demo `:513-640`): RNTRC `12345678`, `infCIOT` `123456789012`, 1 `disp`, 1 `infContratante`, 1 `infPag` a prazo com 4 `Comp`, 2 `infPrazo` e `CNPJIPEF`, tração `ABC1234` e 1 reboque `XYZ4567`. O demo não traz `vValePed` (o XSD o exige): o `REF` da 01 precisa tê-lo; se não tem, corrija o `REF` e a `referencia()` juntos e registre. `test/mdfe/apoio.ts` ganha `infModalDe(xml)` (como `test/cte/apoio.ts:208`).

## Testes

`test/mdfe/gerarRodo.test.ts`; `mod(f)` aplica `f` sobre `referencia().infModal.rodo`.

- **"MDF-e rodoviário igual ao REF"** (regra 10): `gerarMDFe(referencia()) === REF`.
- **"raiz, Id e sorteio de cMDF"** (pendente da parte 02): o XML começa com `<MDFe xmlns="http://www.portalfiscal.inf.br/mdfe"><infMDFe Id="MDFe` + chave + `" versao="3.00">`; sem `ide.cMDF`, duas chamadas dão `cMDF` de 8 dígitos, `codigoValido(cMDF, nMDF)` verdadeiro, `cDV` igual ao último dígito do `Id`, e a chave nunca vem do objeto (regra 6).
- **"rodoviário passa no validarMDFe"**: `validarMDFe(comAssinatura(gerarMDFe(referencia())))` é `[]`. Com `RNTRC '1234567'` dá 1 erro contendo `RNTRC` (prova que o modal é validado).
- **"infANTT só com gatilho"** (`:663-667`): sem `RNTRC`, `infCIOT`, `valePed`, `infContratante` e `infPag` não há `<infANTT`; só `valePed: { disp: [], categCombVeic: '06' }` também não (comportamento mantido do ACBr); com `RNTRC` e esse `valePed` vazio, `ErroDFe` `/valePed/`.
- **"valePed: CPFPg e ordem"** (`:823-837`): `CPFPg` de 11 dígitos sai `<CPFPg>`; ordem `CNPJForn`, `CNPJPg`, `nCompra`, `vValePed`, `tpValePed`; `categCombVeic` depois dos `disp`.
- **"infBanc sempre e escolha"** (`:943`, `:1004-1018`): `PIX '…'` → `<infBanc><PIX>…</PIX></infBanc>`; `CNPJIPEF` idem; `codBanco '001'` + `codAgencia '00001'` → os dois; `infBanc: {}` → `ErroDFe` `/codBanco/`; `PIX` e `CNPJIPEF` juntos → só `PIX`.
- **"infContrato só com número e valor"** (`:865-866`): só `NroContrato` → sem `infContrato`; `vContratoGlobal 0` idem; os dois → `<infContrato><NroContrato>…</NroContrato><vContratoGlobal>1000.00</vContratoGlobal>`.
- **"infPrazo só a prazo"** (`:931`): `indPag '0'` com `infPrazo` informado → nenhuma tag `infPrazo`; `indPag '1'` → `<nParcela>001</nParcela>` e `<nParcela>002</nParcela>`.
- **"literais 1"** (`:918`, `:927-929`): `indAntecipaAdiant '1'` → `<vAdiant>…</vAdiant><indAntecipaAdiant>1</indAntecipaAdiant>`; sem ele, nada; `indAltoDesemp '1'` sai antes de `indPag`.
- **"prop do veículo"** (`:1048`, `:1088-1103`): sem documento, RNTRC e nome → sem `<prop>`; só `xNome` → `ErroDFe` `/RNTRC/`; `IE 'ISENTO'` → `<IE>ISENTO</IE>`; `IE '12.345.678-9'` → `<IE>123456789</IE>`; sem `IE` → `<IE/>` e o XSD passa.
- **"reboques e condutores"** (`:1160`, `:1184`, `:1133`): 3 reboques passam; 4 → `ErroDFe` `/veicReboque/`; reboque sem `capKG` → `/capKG/`; tração sem `capKG` passa; 11 condutores → `/condutor/`.
- **"gerarInfPag independe do rodo"**: `gerarInfPag(referencia().infModal.rodo.infANTT.infPag)` começa com `<infPag>`, não contém `rodo` e é igual à fatia de `infModalDe(REF)`.
- **"modal x ide.modal"**: `ide.modal '2'` com `{ rodo }` → `ErroDFe` `/modal/`; objeto com `rodo` e `aereo` → `ErroDFe`; `gerarInfModal({ aereo: {} })` → `/parte 04/`.

## Passos

- [ ] Escrever `test/mdfe/gerarRodo.test.ts` e ajustar `referencia()`/`infModalDe` em `test/mdfe/apoio.ts`.
- [ ] `node --test test/mdfe/gerarRodo.test.ts`: falha por falta de `modais.ts`.
- [ ] `modelModais.ts`, `modais.ts`, `validarInfModal`, a chamada em `gerar.ts`; rodar o teste e ver passar.
- [ ] `npm test` e `npm run typecheck` verdes.
- [ ] `planos/mdfe/PROGRESSO.md`: parte 03 pronta e §Desvios: **`valePed` só com `categCombVeic` some junto com o `infANTT` (mantido do ACBr)**; `valePed` sem `disp` dentro de `infANTT` existente lança erro (ACBr emite, XSD recusa); `tpValePed` só `01` e `04`; reboque acima de 3 e condutor acima de 10 lançam (ACBr alerta); `infModal` x `ide.modal` confere (ACBr só olha o `ide.modal`).
- [ ] `git add src/mdfe/modelModais.ts src/mdfe/modais.ts src/mdfe/gerar.ts src/mdfe/xsd.ts src/mdfe/index.ts test/mdfe/apoio.ts test/mdfe/gerarRodo.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem dado real; commit `feat(mdfe): modal rodoviário e infPag compartilhável`.

## Fora desta parte

`aereo`, `aquav`, `ferrov` (04); `infDoc` e o resto do cabeçalho (02); assinatura, QR Code e envio (05); `gerarInfPag` dentro dos eventos 110116 e 110118 (07); layout 1.00 do `rodo`.

## Critério de pronto

`gerarMDFe(referencia())` igual a `REF`, e o `REF` válido no XSD principal e no do rodoviário. Cada particularidade de §Entregas com teste. `npm test` e `npm run typecheck` verdes. Desvios registrados.
