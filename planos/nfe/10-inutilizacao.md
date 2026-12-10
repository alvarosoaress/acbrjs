# Parte 10: inutilização

**Objetivo:** inutilizar uma faixa de numeração. A manifestação do destinatário foi para a parte I1.

**Pré-requisito:** parte 09 pronta em `PROGRESSO.md`.

## Ler antes

- `src/comum/assinar.ts`

## Referência no ACBr

- `<acbr>\Fontes\ACBrDFe\Comum\ACBrDFeComum.Inut.pas:137-203`: XML e Id
- `ACBrNFe\ACBrNFeWebServices.pas:2647-2866`: serviço `…/nfe/wsdl/NFeInutilizacao4`, ação `nfeInutilizacaoNF`, chave do `.ini` `NfeInutilizacao_4.00`
- Sucesso: cStat `102`

```xml
<inutNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><infInut Id="ID…"><tpAmb/><xServ>INUTILIZAR</xServ><cUF/><ano/><CNPJ/><mod/><serie/><nNFIni/><nNFFin/><xJust/></infInut></inutNFe>
```

Id: `ID` + cUF (2) + ano (2 últimos dígitos) + CNPJ (14) + mod (2) + série (3) + nNFIni (9) + nNFFin (9).

Assina-se `infInut`; a assinatura fica dentro de `inutNFe`. Justificativa com 15 caracteres no mínimo.

## Entregas

1. **`src/nfe/inutilizar.ts`**: `inutilizar(pedido, cert)` com `{ uf, tpAmb, ano, cnpj, serie, nNFIni, nNFFin, xJust }`. Devolve `cStat`, `xMotivo`, `nProt` e o documento final (pedido assinado + retorno).
2. Exportar em `src/nfe/index.ts`.

## Fora desta parte

CPF na inutilização (regra do MT).

## Testes

`test/nfe/inutilizar.test.ts`:
- O Id tem 43 caracteres (`ID` + 41) e bate com um caso calculado à mão.
- O pedido assinado passa em `nfe/inutNFe_v4.00.xsd`.
- Justificativa curta lança `ErroDFe` de `validacao`.
- **Real** com `NFE_INUTILIZAR=1`: inutiliza **1 número** da série 888 em homologação.

**A inutilização é definitiva: o número não pode mais ser usado. Rode o teste real uma vez, com o usuário ciente, e anote o número.**

## Critério de pronto

`npm test` e `npm run typecheck` verdes.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: número inutilizado, protocolo, o que ficou sem teste real.
