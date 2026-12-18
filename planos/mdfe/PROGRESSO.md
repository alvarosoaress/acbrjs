# Progresso do MDF-e (modelo 58)

Atualize ao fim de cada sessão. O plano está em `planos/mdfe/00-visao-geral.md`.

## Estado

| # | Parte | Estado | Data |
|---|---|---|---|
| 01 | Base | pronta | 2026-12-18 |
| 02 | Modelo e cabeçalho | pronta | 2026-12-18 |
| 03 | Rodoviário | pronta | 2026-12-18 |
| 04 | Outros modais | pendente | |
| 05 | Autorizar | pendente | |
| 06 | Cancelar e encerrar | pendente | |
| 07 | Eventos de pagamento | pendente | |
| 08 | Não encerrados e distribuição | pendente | |
| 09 | DAMDFE rodoviário | pendente | |
| 10 | DAMDFE dos modais e PDF de evento | pendente | |
| 11 | Acabamento | pendente | |

## O que cada parte entregou

### Parte 01: base do MDF-e (2026-12-18)

- `src/comum/soap.ts`: `Doc` ganha `'mdfe'`; `Chamada.cabecalho?` e o 6º parâmetro de `envelope` põem `<soap12:Header><mdfeCabecMsg xmlns="<wsdl>">…</mdfeCabecMsg></soap12:Header>` antes do `Body`. Sem `cabecalho`, o envelope é idêntico ao de antes (teste dos dois prefixos). `src/comum/servicos.ts`: `Modelo` e `ARQUIVO` ganham `'MDFe'`.
- `data/ACBrMDFeServicos.ini` copiado sem alteração do ACBr; as 27 UF redirecionam para `MDFe_SVRS_*`. Não existe `MDFe_AN_*`.
- `schemas/mdfe/`: 47 XSD copiados sem alteração (43 `*_v3.00.xsd`, `distDFeInt`, `retDistDFeInt`, `tiposDistDFe` 1.00 e `xmldsig-core-schema_v1.01`). Todos compilam juntos no xmllint-wasm.
- `src/mdfe/xsd.ts`: `validarInfModal` (só `rodo`; a parte 04 acrescenta os outros) e `validarMDFe` (XSD principal + modal). `src/mdfe/index.ts` exporta só `validarMDFe`. `./mdfe` em `package.json`.
- `test/mdfe/MDFe-referencia.xml`, escrita à mão na ordem do writer a partir do demo `AlimentarMDFe`, dados fictícios, válida no XSD principal e no do modal rodoviário. `test/mdfe/apoio.ts`: `ref`, `REF`, `comAssinatura`, `infModalDe`, `validar`.
- Testes novos: `test/soap.test.ts` (2), `test/mdfe/servicos.test.ts` (1), `base.test.ts` (5), `entradas.test.ts` (1).

### Parte 02: modelo e cabeçalho (2026-12-18)

- `src/mdfe/model.ts` (tipos fora do modal; `DataISO` declarado aqui, sem importar do CT-e), `grupos.ts`, `cabecalho.ts` (`gerarIde`, `gerarEmit`, `gerarCabecalho`), `documentos.ts` (`gerarInfDoc`, unidades, `peri`), `corpo.ts` (`seg` a `infRespTec`, `gerarCorpo`), `gerar.ts` (`gerarChaveMDFe`, `gerarMDFe`). `modelModais.ts` e `modais.ts` são provisórios: `gerarMDFe` lança até a parte 03.
- `src/mdfe/index.ts` exporta os tipos e `gerarMDFe`; `entradas.test.ts` atualizado.
- `test/mdfe/apoio.ts`: `referencia()`. `test/mdfe/gerarCabecalho.test.ts`: 14 testes; cabeçalho e corpo gerados iguais aos trechos de `MDFe-referencia.xml`, válidos no XSD.

### Parte 03: modal rodoviário (2026-12-18)

- `src/mdfe/modelModais.ts` (tipos do `rodo`; `Aereo`, `Aquav` e `Ferrov` vazios até a 04) e `src/mdfe/modais.ts` (`gerarInfModal`, `gerarInfPag`). `gerarMDFe` chama `gerarInfModal` e confere a chave do modal com `ide.modal`; `gerarInfModal` devolve já o `<infModal versaoModal="3.00">`. `index.ts` exporta os tipos do rodo e `gerarInfPag`.
- `test/mdfe/apoio.ts`: `referencia()` com o modal rodoviário (o `REF` já tinha `vValePed`); `infModalDe` aceita XML com quebra de linha.
- `test/mdfe/gerarRodo.test.ts`: 15 testes; `gerarMDFe(referencia())` igual a `REF`, e válido no XSD principal e no do rodoviário.

## Testes reais em homologação

Nenhum ainda (a parte 05 faz o status real).

## Desvios

- **`qCT`, `qNF`, `infCT`, `infNF` não portados.** O writer do ACBr os gera (`XmlWriter:1589`, `1613`, `2709`, `2715`), mas o XSD 3.00 não os tem (o `tot` do XSD tem `qCTe`, `qNFe`, `qMDFe`). Ficam fora do modelo e do gerador; a parte 02 detalha.
- **`emit/IE` e `enderEmit/CEP` opcionais.** O writer os exige (561, 613); o XSD os tem opcionais (`:256`, `:1375`).
- **`infLotacao` exige os dois locais** (carrega e descarrega). O ACBr geraria um vazio (2652-2662).
- **Limites e `infSeg` lançam `ErroDFe` em vez de alertar.** `infMunCarrega` 1 a 50, `infPercurso` até 25, `infMunDescarga` 1 a 1000, listas de documentos até 20000, `autXML` até 10 (os `maxOccurs` do XSD; as listas das unidades e `peri` são unbounded e o 990 do ACBr é só `wAlerta`, então não limitamos). `seg` sem `infSeg` com `tpEmit` 1 ou 3 também lança: o writer cria o grupo sempre e geraria `xSeg` vazio, que o XSD recusa.
- **`indPrestacaoParcial` e `infNFePrestParcial` em par:** um sem o outro lança (o XSD os pede juntos); o ACBr gera só um dos dois.
- **`qtdRat` de `infUnidCarga` opcional** (writer 1819; XSD 2201).
- **`doc` não completa CNPJ/CPF com zeros** (`ACBrXmlWriter.pas:155`).
- **`procEmi` só `'0'`** (PAA fora do escopo).
- **`valePed` só com `categCombVeic` some junto com o `infANTT`** (mantido do ACBr: só `RNTRC`, `infCIOT`, `valePed/disp`, `infContratante` e `infPag` disparam o grupo). Com o `infANTT` já existente por outro motivo, `valePed` com `categCombVeic` e sem `disp` lança `ErroDFe` (o ACBr emite e o XSD recusa).
- **`tpValePed` só `01` e `04`** (o XSD); o ACBr aceita também `02` e `03`.
- **`infModal` x `ide.modal` é conferido** (o ACBr só olha o `ide.modal`); mais de um modal no objeto lança.
- **`prop` do veículo exige CNPJ ou CPF** quando sai (por `xNome` ou `RNTRC`): o XSD o pede; o ACBr o omitiria e o XSD recusaria.
- **Mais de 3 `veicReboque` ou mais de 10 `condutor` lançam `ErroDFe`**, porque é o `maxOccurs` do XSD; o ACBr só alerta (`:1184`, `:1133`). Sem `condutor` e com `Comp` vazio também lançam (`minOccurs` 1 do XSD).
- **`infCIOT` sem CNPJ nem CPF lança** (`CIOT` é opcional; o documento é choice obrigatório no XSD).
- **`infContratante`/`infPag` sem documento nem `idEstrangeiro` lançam** (choice obrigatório no XSD; o ACBr geraria sem ele).
- Não são desvios: distribuição no SVRS (o `DefinirURL` para o `AN` está comentado no ACBr) e `cUF` no header de todo serviço.

## Pendências

- Nenhuma desta parte.
