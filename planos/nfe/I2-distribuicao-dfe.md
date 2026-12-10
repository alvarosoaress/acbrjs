# Parte I2: distribuição DF-e e importação por NSU

**Objetivo:** baixar do Ambiente Nacional as notas emitidas contra um CNPJ, pelo NSU, e entregar cada documento já lido o bastante para a camada do cliente decidir o que fazer.

**Pré-requisito:** parte I1 pronta em `PROGRESSO.md`.

## Ler antes

- `src/comum/soap.ts`: `envelope` (`:31-37`), `extrairResultado`, `chamar`
- `src/comum/servicos.ts`: seção `AN`
- `src/nfe/manifestar.ts` (parte I1)
- `schemas/nfe/resNFe_v1.01.xsd`, `resEvento_v1.01.xsd`, `retDistDFeInt_v1.01.xsd`

## Referência no ACBr

- `<acbr>\Fontes\ACBrDFe\ACBrNFe\ACBrNFeWebServices.pas:4012-4246`: `TDistribuicaoDFe`
- Serviço `http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe`, ação `nfeDistDFeInteresse`
- Chave do `.ini`: `NFeDistribuicaoDFe_1.01`, só na seção `NFe_AN_*`
- **Envelope diferente** (`:4037`, `:4089-4090`): o corpo é `<nfeDistDFeInteresse xmlns="…wsdl/NFeDistribuicaoDFe"><nfeDadosMsg>…</nfeDadosMsg></nfeDistDFeInteresse>`
- Sucesso: cStat `137` (nenhum documento) ou `138` (documentos localizados)

Pedido:

```xml
<distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01"><tpAmb/><cUFAutor/><CNPJ/>
  <distNSU><ultNSU>000000000000000</ultNSU></distNSU>
</distDFeInt>
```

No lugar de `distNSU` pode vir `<consNSU><NSU/></consNSU>` ou `<consChNFe><chNFe/></consChNFe>`. NSU com 15 dígitos.

Resposta: `retDistDFeInt` com `cStat`, `ultNSU`, `maxNSU` e `loteDistDFeInt` com até 50 `<docZip NSU="…" schema="…">` em base64 + gzip.

| `schema` do `docZip` | O que é | `tipo` no resultado |
|---|---|---|
| `resNFe_v1.01.xsd` | Resumo da nota. Vem antes da manifestação | `resNFe` |
| `procNFe_v4.00.xsd` | Nota completa (`nfeProc`). Vem depois da Ciência, ou direto para alguns papéis | `procNFe` |
| `resEvento_v1.01.xsd` | Resumo de evento | `resEvento` |
| `procEventoNFe_v1.00.xsd` | Evento completo (cancelamento, carta de correção) | `procEventoNFe` |

## Fluxo da importação

```
distribuicaoDFe(ultNSU) ──▶ resNFe (resumo) ──manifestar(210210)──▶ aguarda
distribuicaoDFe(ultNSU novo) ──▶ procNFe (XML completo, em NSU novo)
                             ──▶ procEventoNFe 110111 ──▶ a nota importada foi cancelada
```

O XML completo também pode ser pedido pela chave (`consChNFe`) depois da manifestação.

## Entregas

1. **`src/comum/soap.ts`**: permitir o corpo embrulhado no nome da ação, sem conhecer a NF-e (regra 14). Um campo opcional em `Chamada` basta. Confira se `extrairResultado` acha `nfeDistDFeInteresseResult`.
2. **`src/nfe/distribuicao.ts`**: `distribuicaoDFe(pedido, cert)` com `{ tpAmb, ufAutor, cnpj }` e um destes: `ultNSU`, `nsu` ou `chave`.
3. Resultado: `{ cStat, xMotivo, ultNSU, maxNSU, documentos, xml }`. `lerDistribuicao(retorno)` é pura, para teste sem rede.
4. Cada documento: `{ nsu, schema, tipo, xml, chave, resumo? }`.
   - `xml` é o `docZip` aberto com `Buffer.from(b64, 'base64')` + `gunzipSync`.
   - `chave` sai de `chNFe` (resumos e eventos) ou do `Id` de `infNFe` (`procNFe`).
   - `resumo` de `resNFe`: `CNPJ` ou `CPF`, `xNome`, `IE`, `dhEmi`, `tpNF`, `vNF`, `digVal`, `dhRecbto`, `nProt`, `cSitNFe` (1 autorizada, 2 denegada, 3 cancelada).
   - `resumo` de `resEvento` e `procEventoNFe`: `tpEvento`, `nSeqEvento`, `dhEvento`, `xEvento` ou `descEvento`, `nProt`.
   - `schema` desconhecido: `tipo: 'outro'`, com `xml` e sem `resumo`. Não lança.
5. A leitura dos `docZip` precisa de repetição: use regex global. Os campos do resumo saem com `lerTag`.
6. Exportar em `src/nfe/index.ts`.
7. **`README.md`**: seção "Importar notas pelo NSU" com o fluxo acima e as regras de uso abaixo. Não espere a parte 14.

## Regras de uso (documentar no código e no README)

- Quem chama guarda o `ultNSU` e o envia na próxima consulta. Na primeira, `ultNSU` zero: a SEFAZ entrega os documentos dos últimos 90 dias.
- `ultNSU` menor que `maxNSU`: há mais lotes; pode consultar de novo em seguida.
- `ultNSU` igual a `maxNSU`, ou cStat `137`: não há mais nada. Esperar 1 hora antes de consultar de novo.
- Consultar sem esperar leva à rejeição `656` (consumo indevido) e a bloqueio temporário do CNPJ.
- A biblioteca não faz laço, não guarda NSU e não manifesta sozinha: isso é regra do cliente.

## Fora desta parte

Laço automático até `maxNSU`, armazenamento de NSU, manifestação automática. Leitura do `nfeProc` para o objeto `NFe` (itens, impostos): o cliente recebe o XML completo. DANFE da nota importada (partes 12 e 13).

## Testes (`test/nfe/distribuicao.test.ts`)

- O pedido de cada uma das 3 formas passa em `nfe/distDFeInt_v1.01.xsd`.
- Um retorno simulado com `resNFe`, `procNFe`, `resEvento` e `procEventoNFe` (gerados no teste com `gzipSync`) devolve 4 documentos com o XML original, o `tipo`, a `chave` e o `resumo` certos.
- `schema` desconhecido devolve `tipo: 'outro'`.
- Retorno `137` devolve lista vazia.
- NSU é preenchido com zeros até 15 dígitos.
- Os testes do CT-e continuam passando depois da mudança em `soap.ts`.
- **Real** com `NFE_DISTRIBUICAO=1`: uma consulta com `ultNSU` zero em homologação devolve 137 ou 138. **Uma chamada só**, por causa do 656.

## Produção

A base de homologação quase não tem notas contra o CNPJ de testes. Importar notas de verdade exige `tpAmb: '1'`.

- A consulta em produção só lê, mas conta para o limite do 656.
- A manifestação em produção é um evento fiscal real.
- As duas só rodam com aprovação do usuário, em uma chamada isolada. Nunca em laço nem em CI.

## Critério de pronto

`npm test` e `npm run typecheck` verdes.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: cStat da consulta real, `maxNSU` visto, os `schema` que apareceram, a mudança em `soap.ts`.
