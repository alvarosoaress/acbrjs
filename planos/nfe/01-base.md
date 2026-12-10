# Parte 01: base da NF-e

**Objetivo:** deixar XSD, endereços e o subcaminho `acbrjs/nfe` prontos, sem gerar XML ainda.

**Pré-requisito:** nenhum.

## Ler antes

- `schemas/CLAUDE.md`, `data/CLAUDE.md`, `src/CLAUDE.md` (passo "documento novo", linhas ~66-71)
- `src/comum/servicos.ts` (77 linhas, inteiro)
- `src/comum/util.ts:4-43` (`UF`, códigos bloqueados)
- `package.json` (`exports`)

## Referência no ACBr

- `<acbr>\Fontes\ACBrDFe\ACBrNFe\ACBrNFeServicos.ini`: seções `NFe_<UF>_<P|H>`, `NFe_AN_*`, `NFe_SVRS_*`, `NFe_SVAN_*`
- `<acbr>\Fontes\ACBrDFe\ACBrDFe.pas:456-594`: busca da chave (versão exata → maior menor ou igual → sem sufixo; `Usar=`)
- `<acbr>\Fontes\ACBrDFe\ACBrDFeUtil.pas:979-988`: sequências de cNF proibidas
- `<acbr>\Exemplos\ACBrDFe\Schemas\NFe\`: XSD

## Entregas

1. **`schemas/nfe/`**: copiar, sem alterar e com os mesmos nomes, só o que o escopo usa:
   - nota: `nfe_v4.00.xsd`, `leiauteNFe_v4.00.xsd`, `tiposBasico_v4.00.xsd`, `DFeTiposBasicos_v1.00.xsd`, `xmldsig-core-schema_v1.01.xsd`, `enviNFe_v4.00.xsd`, `retEnviNFe_v4.00.xsd`, `procNFe_v4.00.xsd`, `consReciNFe_v4.00.xsd`, `retConsReciNFe_v4.00.xsd`
   - serviços: `consStatServ_v4.00.xsd`, `retConsStatServ_v4.00.xsd`, `consSitNFe_v4.00.xsd`, `retConsSitNFe_v4.00.xsd`, `inutNFe_v4.00.xsd`, `retInutNFe_v4.00.xsd`, `leiauteConsStatServ_v4.00.xsd`, `leiauteConsSitNFe_v4.00.xsd`, `leiauteInutNFe_v4.00.xsd`
   - evento genérico 1.00: `envEvento_v1.00.xsd`, `retEnvEvento_v1.00.xsd`, `procEventoNFe_v1.00.xsd`, `leiauteEvento_v1.00.xsd`
   - cancelamento: `envEventoCancNFe_v1.00.xsd`, `eventoCancNFe_v1.00.xsd`, `retEnvEventoCancNFe_v1.00.xsd`, `procEventoCancNFe_v1.00.xsd`, `leiauteEventoCancNFe_v1.00.xsd`, `e110111_v1.00.xsd`
   - carta de correção: `envCCe_v1.00.xsd`, `CCe_v1.00.xsd`, `retEnvCCe_v1.00.xsd`, `procCCeNFe_v1.00.xsd`, `leiauteCCe_v1.00.xsd`, `e110110_v1.00.xsd`
   - manifestação: `envConfRecebto_v1.00.xsd`, `confRecebto_v1.00.xsd`, `retEnvConfRecebto_v1.00.xsd`, `procConfRecebtoNFe_v1.00.xsd`, `leiauteConfRecebto_v1.00.xsd`, `e210200_v1.00.xsd`, `e210210_v1.00.xsd`, `e210220_v1.00.xsd`, `e210240_v1.00.xsd`
   - inutilização: também `procInutNFe_v4.00.xsd`
   - distribuição: `distDFeInt_v1.01.xsd`, `retDistDFeInt_v1.01.xsd`, `resNFe_v1.01.xsd`, `resEvento_v1.01.xsd`, `tiposDistDFe_v1.01.xsd`
   - Os nomes foram conferidos na pasta de origem em 2026-11-12. Siga os `xs:include` de cada arquivo e copie o que faltar. Os 3.10 e os demais eventos ficam de fora.
2. **`data/ACBrNFeServicos.ini`**: copiar do ACBr sem alteração.
3. **`src/comum/servicos.ts`**:
   - `Modelo` ganha `'NFe'`, apontando para `ACBrNFeServicos.ini`.
   - O parâmetro de UF passa a aceitar também `'AN'` e `'SVRS'` (seções `NFe_AN_H`, `NFe_SVRS_H`). Não mexa no tipo `UF` de `util.ts`.
   - Confira que o fallback de versão cobre `RecepcaoEvento_4.00` e `NFeDistribuicaoDFe_1.01`.
4. **`package.json`**: acrescentar em `exports`
   ```json
   "./nfe": { "types": "./dist/nfe/index.d.ts", "default": "./dist/nfe/index.js" }
   ```
5. **`src/nfe/index.ts`**: entrada vazia por enquanto (as próximas partes exportam).
6. **`test/nfe/`**: copiar os `NFe-Simples-*.XML` (com e sem `-RT`) de `<acbr>\Testes\Recursos\Arquivos-Comparacao\NFeNFCe\XML\`.
7. **cNF proibido:** comparar a lista de `ACBrDFeUtil.pas:979-988` com `CODIGOS_BLOQUEADOS` em `src/comum/util.ts:40-43`. Se diferir, registrar; só mudar o código se a lista da NF-e for maior.
8. **`schemas/CLAUDE.md` e `data/CLAUDE.md`**: uma linha cada sobre a pasta e o arquivo novos.

## Fora desta parte

Modelo de dados e gerador (parte 02). XSD da NFC-e e seções `NFCe_*` (ficam no `.ini`, sem uso).

## Testes (`test/nfe/servicos.test.ts`)

- `urlServico('NFe', 'SP', '2', 'NfeStatusServico')` devolve uma URL `https://`.
- O mesmo para `MG`, e para uma UF que redireciona com `Usar=` (ex.: `AC` → SVRS).
- `urlServico('NFe', 'AN', '2', 'RecepcaoEvento')` e `…'NFeDistribuicaoDFe', '1.01'` resolvem.
- `gerarChave` com os dados de `ide`/`emit` de um `NFe-Simples-*.XML` reproduz o `Id` do arquivo.
- `validarXSD` carrega `nfe/nfe_v4.00.xsd` sem erro de include (um XML qualquer pode reprovar; o que importa é o schema abrir).

## Critério de pronto

`npm test`, `npm run typecheck` e `npm run build` verdes; os testes do CT-e continuam passando.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: arquivos copiados (quantos XSD), resultado da comparação do cNF, pendências.
