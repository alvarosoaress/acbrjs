# Progresso do MDF-e (modelo 58)

Atualize ao fim de cada sessão. O plano está em `planos/mdfe/00-visao-geral.md`.

## Estado

| # | Parte | Estado | Data |
|---|---|---|---|
| 01 | Base | pronta | 2026-12-18 |
| 02 | Modelo e cabeçalho | pendente | |
| 03 | Rodoviário | pendente | |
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

## Testes reais em homologação

Nenhum ainda (a parte 05 faz o status real).

## Desvios

- **`qCT`, `qNF`, `infCT`, `infNF` não portados.** O writer do ACBr os gera (`XmlWriter:1589`, `1613`, `2709`, `2715`), mas o XSD 3.00 não os tem (o `tot` do XSD tem `qCTe`, `qNFe`, `qMDFe`). Ficam fora do modelo e do gerador; a parte 02 detalha.
- Não são desvios: distribuição no SVRS (o `DefinirURL` para o `AN` está comentado no ACBr) e `cUF` no header de todo serviço.

## Pendências

- Nenhuma desta parte.
