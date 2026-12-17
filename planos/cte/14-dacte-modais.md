# Parte 14: DACTE dos outros modais e dos outros tipos

**Objetivo:** completar o DACTE A4 do 57 com as bandas de cada modal (aéreo e aquaviário; ferroviário, dutoviário e multimodal como o ACBr os trata), produtos perigosos, veículos novos, lista de CT-e complementados, CT-e substituto e o CT-e Simplificado (`<CTeSimp>`).

**Pré-requisito:** parte 13 **aprovada pelo usuário no olho** e parte 11 pronta (XML de referência do Simplificado em `test/cte/`).

## Ler antes

- `planos/cte/00-visao-geral.md`: §Critério de pronto (PDF para e espera o usuário), §Divergências (o XSD vence)
- `planos/cte/13-dacte-retrato.md` e o que ela deixou em `planos/cte/PROGRESSO.md`
- `src/cte/dacte.ts`, `src/cte/dacteLayout.ts`, `src/cte/dacteBase.ts` (parte 13); `src/cte/os/dacteLayout.ts` não muda
- `test/cte/apoio.ts` (parte 02: `REF`, `ref(nome)`); o XML de referência do Simplificado da parte 11
- Os XML do ACBr em `test/cte/`: `XMLModal*_CTe_400.xml` **são fragmentos** (`CTe > infCte > infCTeNorm > infModal`, sem `ide`, `emit` etc.)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\DACTE\Fortes\ACBrCTeDACTeRLRetrato.pas` e `.dfm`:

| Linhas (`.pas`) | O quê | Banda no `.dfm` |
|---|---|---|
| 1182-1190 | recibo do aéreo (`rlb_01_Recibo_Aereo`, só `tpCTe` 0 e 1, no lugar do recibo comum) | 6261 |
| 2617-2645 | `rlb_12_ModAereo` (altura 97): AWB, minuta, tarifa, retira, características adicionais | 5370 |
| 2363-2382 | `rlb_Fluxo_Carga`: origem, destino e passagens do `compl/fluxo`, **só no aéreo** | 7562 |
| 2646-2687 | `rlb_13_ModAquaviario` (altura 92): BC e valor do AFRMM, navio, tipo de navegação, direção, balsas | 5883 |
| 2688-2705, 2943-2969 | ferroviário e dutoviário: banda de 7 px sem conteúdo, altura 0 (`:2928-2969`) | 6241, 6251 |
| 2774-2801 | `rlb_06_ProdutosPerigosos` | 7024 |
| 2802-2841 | `rlb_06_VeiculosNovos`: chassi, cor, modelo, valor unitário, frete | 7318 |
| 1791-1823 | `rlb_05_Complemento`: chaves dos CT-e complementados em duas colunas (`infCteComp`) | 4234 |
| 2848-2887 | `rlb_Cte_Anulado_Substituido`: número (`chave[26..34]`) e chave do CT-e substituído | 8373 |
| 775-855, 1365, 2174-2220 | Simplificado: documentos de `det[].infNFe`/`infdocAnt`; `rlb_03` desligado, `rlb_03_DadosDACTe_OS` ligado (UF de origem e destino, percurso, tomador de `toma`); `rlb_04` com `det[].Comp` (até 12) | 7718 |

Pontos que o ACBr **não** cobre, vistos no XSD 4.00 e no `ACBrCTe.XmlReader.pas`:

- **Multimodal:** `RLCTeBeforePrint` (`:2928-2969`) não tem ramo para `mdMultimodal`: nenhuma banda.
- **Perigosos:** a banda lê `infCTeNorm.peri`, que o XML 4.00 não tem; o 4.00 só traz `aereo/peri` (`nONU`, `qTotEmb`, `infTotAP/qTotProd`, `uniAP`, `XmlReader.pas:181-193`). Com XML 4.00 a lista é vazia e o ACBr não imprime a banda.
- **Aéreo:** `IdT` e `xLAgEmi` (conta corrente e loja do agente) não existem no XSD 4.00: saem em branco. **Aquaviário:** `prtEmb` e `prtDest` também não existem: saem em branco; `tpNav` existe.
- **Anulação (`tpCTe` 2):** fora do 4.00 e do escopo.

## Interfaces

- **Consome:** `dacteBase.ts`, `montarDados`, `documentoDACTE` (parte 13); `test/cte/apoio.ts`; referência do Simplificado (parte 11).
- **Produz:**
  - `src/cte/dacte.ts`: `montarDados` aceita `tpCTe` 0, 1, 3, 5 e 6 e raiz `CTeSimp`/`cteSimpProc`; `DadosDACTE57` ganha `modalAereo?`, `modalAquaviario?`, `fluxo?`, `perigosos`, `veiculosNovos`, `complementados`, `substituido?`, `simplificado?`. Nenhuma exportação nova.
  - `src/cte/dacteLayout.ts`: as bandas acima, `documentoDACTE` na ordem do `Top` do `.dfm`.
  - `test/cte/dacteApoio.ts`: `comModal(nome: 'Rodoviario' | 'Aereo' | 'Aquaviario' | 'Ferroviario' | 'Dutoviario' | 'Multimodal'): string`, `comTipo(xml, tpCTe: '1' | '3'): string`, `comFluxo(xml): string`.

## Entregas

1. **CT-e completo por modal a partir do fragmento.** `comModal(nome)` parte de `REF` (o `XMLCompleto_CTe_400.xml`, rodoviário) e troca duas coisas: `<modal>01</modal>` pelo código do modal (`02` aéreo, `03` aquaviário, `04` ferroviário, `05` dutoviário, `06` multimodal) e o `<infModal …>…</infModal>` inteiro pelo do `ref('XMLModal<Nome>_CTe_400')`, achado com `/<infModal[\s\S]*?<\/infModal>/`. `comTipo(xml, '3')` põe `<tpCTe>3</tpCTe>` e `<infCteSub><chCte>` (44 dígitos fictícios) antes de `</infCTeNorm>`; `'1'` usa `XMLCompleto_CTe_Comp_400.xml`. `comFluxo` insere `<fluxo><xOrig>`, duas `<pass><xPass>` e `<xDest>` antes de `<Entrega>` (o `REF` não tem fluxo). Texto de homologação nos nomes, como no `REF`.
2. **Aéreo.** `rlb_01_Recibo_Aereo` no lugar do recibo; `rlb_12_ModAereo` com `nOCA` (AWB), `nMinu` (10 dígitos), `tarifa` (`CL`, `cTar`, `vTar`), retira ("SIM"/"NÃO" e `xDetRetira`), `compl/xCaracSer` e `xCaracAd`; `rlb_Fluxo_Carga`. O `nOCA` "01" do fragmento do ACBr reprova no XSD, mas o DACTE não valida: imprime o valor como veio.
3. **Aquaviário.** `rlb_13_ModAquaviario`: `vPrest` e `vAFRMM` (`FormatCurr(',0.00')`), `xNavio`, `tpNav` (INTERIOR, CABOTAGEM), `direc` (NORTE, LESTE, SUL, OESTE) e as `balsa/xBalsa` separadas por `/`. Porto de embarque e destino em branco (não há no 4.00; registre).
4. **Ferroviário, dutoviário e multimodal.** Imprimem as bandas comuns da parte 13 e nada de modal, como o ACBr. Não invente banda: o usuário vê isso no PDF e decide na aprovação se quer mais (fica como pendência em `PROGRESSO.md`).
5. **Perigosos.** Lê `aereo/peri` (o único lugar do 4.00). Colunas do `.dfm`: ONU, nome apropriado, classe, grupo de embalagem e quantidade; só ONU e quantidade (`qTotProd` + `uniAP`) existem no XSD, as demais saem em branco. **Desvio do ACBr**, que lê `infCTeNorm.peri` e não imprime nada com XML 4.00; registre em `PROGRESSO.md` §Desvios.
6. **Veículos novos.** `veicNovos`: chassi, `cCor - xCor`, `cMod`, `vUnit`, `vFrete`, uma linha por veículo; a altura da banda cresce com a lista.
7. **Complementar.** `rlb_05_Complemento` com os `infCteComp/chCTe` em duas colunas (índices pares à esquerda).
8. **Substituto.** `rlb_Cte_Anulado_Substituido`: "NÚMERO   CHAVE  CT-E  SUBSTITUÍDO", número = `substr(chave, 26, 9)` e a chave formatada. `refCteAnu` não existe no 4.00: sem a segunda linha.
9. **Simplificado.** `montarDados` lê `CTeSimp`: `ide` sem `CFOP` e `natOp`, `UFIni`/`UFFim` (sem município, `:2178-2181`), `infPercurso`, `toma` com `enderToma`, `infCarga`, `det[]` (`infNFe`, `infdocAnt`, `Comp` até 12, `vPrest`), `infModal/rodo` (RNTRC). Documentos: "NF-E <chave[26..34]>" com a chave formatada, 2 por registro e a mesma paginação da parte 13. `tpCTe` 5 e 6 (substituto simplificado, com `infCteSub`). Raiz `cteSimpProc` aceita. O recibo vale para `tpCTe` 5 (`:1176`).
10. **Rota.** `/cte/dacte` já serve: sem mudança. Atualize os comentários.

## Testes

`test/cte/dacte.test.ts` (acrescenta; XML por `comModal`, `comTipo`, `comFluxo`):

- Cada modal gera `PDF` (`%PDF-`) e o modelo tem o que o `.pas` lê: aéreo (`awb`, `minuta` `0000000001`, tarifa `G`/`123`/`10,00`, retira, fluxo com 2 passagens), aquaviário (`vAFRMM`, navio, `tpNav`, balsas com `/`), ferroviário, dutoviário e multimodal sem banda de modal.
- Perigosos: os 2 `peri` do fragmento aéreo viram 2 linhas, com ONU `1234` e `5678`; sem `peri`, a banda não existe.
- Veículos novos: o `REF` tem 2 (`veicNovos`); a banda tem 2 linhas.
- Complementar: 3 chaves do `XMLCompleto_CTe_Comp_400.xml` em duas colunas; sem `infCTeNorm` não lança.
- Substituto: número e chave da `infCteSub`; sem `refCteAnu`.
- Simplificado: modelo com UF de origem e destino, tomador, `det`, até 12 componentes (13 componentes dão 12 e não lançam); XML de `tpCTe` 5 e 6; documentos paginados (30 NF-e no `det` dão 1 página; 130 dão 2).
- Contrato do OS e da parte 13 continuam verdes.

## Passos

- [ ] Escrever `test/cte/dacteApoio.ts` e os testes; ver falhar.
- [ ] Entregas 2 e 3 (aéreo, aquaviário); testes passam.
- [ ] Entregas 5 a 8 (perigosos, veículos novos, complementar, substituto); testes passam.
- [ ] Entrega 9 (Simplificado); testes passam.
- [ ] `npm test`, `npm run typecheck` e `npm run build` verdes.
- [ ] Gravar em `saida/`: `dacte57-aereo.pdf` (com fluxo e perigosos), `dacte57-aquaviario.pdf`, `dacte57-ferroviario.pdf`, `dacte57-dutoviario.pdf`, `dacte57-multimodal.pdf`, `dacte57-veiculos.pdf`, `dacte57-complementar.pdf`, `dacte57-substituto.pdf`, `dacte-simplificado.pdf` e `dacte-simplificado-substituto.pdf`.
- [ ] **PARAR:** mostrar os caminhos ao usuário e esperar a aprovação no olho (incluindo se ferroviário, dutoviário e multimodal sem banda estão bons). Sem ok, a parte 15 não começa.
- [ ] Registrar em `planos/cte/PROGRESSO.md`: desvios (perigosos de `aereo/peri`, campos em branco do 4.00), o que o usuário decidiu sobre os modais sem banda.
- [ ] `git diff --cached` sem dado real (regra 15). Commit `feat(cte): DACTE dos modais, complementar, substituto e Simplificado`, `git add` de `src/cte/dacte.ts`, `src/cte/dacteLayout.ts`, `test/cte/dacte.test.ts` e `test/cte/dacteApoio.ts`.

## Fora desta parte

A5 e PDF de evento (parte 15); DACTE da anulação; banda própria para ferroviário, dutoviário e multimodal (só se o usuário pedir na aprovação, e então vira desvio do ACBr); `rlb_11_ModRodLot104` (inalcançável com 4.00, parte 13); marca d'água.

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes; contrato do OS verde; PDFs de `saida/` aprovados pelo usuário no olho.
