# Parte 02: gerador, cabeçalho da nota

**Objetivo:** gerar a raiz `<NFe>` com chave, `ide`, `emit`, `dest`, `retirada`, `entrega` e `autXML`.

**Pré-requisito:** parte 01 pronta em `PROGRESSO.md`.

## Ler antes

- `src/cte/gerar.ts` (327 linhas): constantes `V2`/`OB`/`OB2`/`OB4` (`:9-12`), `digitos`/`alfanum` (`:14-15`), uma função por grupo, montagem da raiz (`:265-327`)
- `src/cte/model.ts`: estilo dos tipos (números `number`, códigos `string`, união com `tipo`)
- `src/comum/xml.ts`, `src/comum/util.ts`
- `test/gerar.test.ts:7-13` e `test/apoio.ts:11-72`: como o teste de igualdade é feito

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrNFe\Base\ACBrNFe.XmlWriter.pas`:

| Linhas | Método |
|---|---|
| 272-385 | `GerarXml` (chave, raiz) |
| 386-449 | `GerarInfNFe` (ordem dos grupos) |
| 450-606 | `GerarIde` |
| 607-721 | NFref: refNFe 634, refNF 649, refNFP 677, refCTe 703, refECF 711 |
| 722-799 | `GerarEmit`, `EnderEmit` |
| 833-942 | `GerarDest`, `EnderDest` |
| 943-1042 | `GerarRetirada`, `GerarEntrega` |
| 1104-1119 | `GerarautXML` |

Chave: `ACBrDFeUtil.pas:196-237`. Tipos: `ACBrNFe.Classes.pas` (TIde na 167).

## Entregas

1. **`src/nfe/model.ts`**: tipos `NFe`, `Ide`, `NFref`, `Emit`, `Dest`, `Endereco`, `LocalRetiradaEntrega`, `AutXML`. Só os campos do escopo.
2. **`src/nfe/gerar.ts`**: `gerarNFe(nfe: NFe): string`, com uma função por grupo. Nesta parte os grupos depois de `autXML` ainda não existem; a função já deve montar a raiz inteira com o que há.
3. Ordem dos filhos de `infNFe`: ide, emit, dest, retirada, entrega, autXML, det, total, transp, cobr, pag, infIntermed, gPgtoVinc, infAdic, compra, infRespTec.
4. Raiz: `<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe Id="NFe{chave}" versao="4.00">`. **`Id` vem antes de `versao`**: confira como `grupo()` ordena atributos.
5. Regras portadas (cada uma com sua linha no `.pas`):
   - `cNF` ausente → sorteado; `cDV` = último dígito da chave (`:317-323`)
   - `dhSaiEnt` só existe no modelo 55 (`:483`): aqui sempre pode sair
   - `dest/xNome` em homologação vira `NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL` (`:856-857`)
   - `emit/CNAE` só sai com `IM` (`:754`)
   - `enderEmit/cPais` é sempre `1058`; endereço no exterior usa `cMun 9999999` e UF `EX` (`:248`)
   - `retirada` e `entrega` só saem com `xLgr`
   - CNPJ ou CPF: até 11 caracteres é CPF (`ACBrXmlWriter.pas:155`)
6. Exportar `gerarNFe` e os tipos em `src/nfe/index.ts`.
7. **`test/nfe/apoio.ts`**: `referencia(nome)` devolve o objeto `NFe` equivalente a um XML de referência. Comece por `NFe-Simples-CST00.XML`.

## Fora desta parte

`avulsa`, `defensivo`, `agropecuario`, campos da reforma em `ide` (`cMunFGIBS`, `tpNFDebito`, `tpNFCredito`, `gCompraGov`, `gPagAntecipado`: parte 06), `det` em diante.

## Testes (`test/nfe/gerar.test.ts`)

- O trecho de `<ide>` até o fim de `</autXML>` (ou até antes de `<det`) é igual ao mesmo trecho de `NFe-Simples-CST00.XML`.
- A chave gerada bate com o `Id` da referência quando `cNF` é informado.
- Sem `cNF`, duas chamadas geram chaves diferentes e `cDV` válido.
- Destinatário em `tpAmb 2` recebe o nome de homologação.
- Obrigatório vazio lança `ErroDFe` de `validacao`.

## Critério de pronto

`npm test` e `npm run typecheck` verdes.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md` o que entrou e cada diferença entre a referência e o `.pas`.
