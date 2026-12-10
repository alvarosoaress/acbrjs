# Parte 09: consulta, cancelamento e carta de correção

**Objetivo:** consultar uma NF-e pela chave e enviar os eventos de cancelamento e carta de correção.

**Pré-requisito:** parte 08 pronta em `PROGRESSO.md`, com uma NF-e autorizada em homologação.

## Ler antes

- `src/cte/consultar.ts` (45 linhas)
- `src/nfe/evento.ts` (parte I1): `gerarEvento`, `enviarEvento`, `lerRetornoEvento`. A base do evento já existe; aqui entram só os `det`
- `src/cte/cce.ts` (49 linhas)
- `test/evento.test.ts`

## Referência no ACBr

- Consulta: `ACBrNFe\ACBrNFeWebServices.pas:2054-2643`. Serviço `…/nfe/wsdl/NFeConsultaProtocolo4`, ação `nfeConsultaNF`, chave do `.ini` `NfeConsultaProtocolo_4.00`. Corpo `consSitNFe` (`tpAmb`, `xServ` = `CONSULTAR`, `chNFe`).
- Evento: `ACBrNFeWebServices.pas:3079-3905`. Serviço `…/nfe/wsdl/NFeRecepcaoEvento4`, ação `nfeRecepcaoEvento`, chave `RecepcaoEvento_4.00`.
- XML do evento: `ACBrNFe\Base\Servicos\ACBrNFe.EnvEvento.pas`: `GerarXML` (244-274), Id (285-287), `Gerar_InfEvento` (942-1092), cancelamento (499-512), carta de correção (559-572).
- Texto fixo da carta de correção: `ACBrNFe.EventoClass.pas:912-927`.
- `procEventoNFe`: `ACBrNFeWebServices.pas:3834-3848`.
- cStat: `ACBrNFe.pas:292-317`.

## Diferenças em relação ao CT-e

| Ponto | CT-e | NF-e |
|---|---|---|
| Envelope do evento | `eventoCTe` direto | `<envEvento versao="1.00"><idLote>…</idLote><evento versao="1.00">…</evento></envEvento>` |
| Versão | 4.00 | 1.00 |
| Assinatura | em `infEvento`, dentro de `eventoCTe` | em `infEvento`, dentro de cada `<evento>`; monte o `envEvento` **depois** de assinar |
| Retorno | um nível | lote `128`; dentro, `retEvento` com `135`, `136` ou `155` |
| Carta de correção | lista estruturada | texto livre `xCorrecao` (15 a 1000) + `xCondUso` fixo |

Id do evento: `ID` + `tpEvento` + chave + `nSeqEvento` com 2 dígitos (54 caracteres).

Ordem em `infEvento`: `cOrgao`, `tpAmb`, `CNPJ` ou `CPF`, `chNFe`, `dhEvento`, `tpEvento`, `nSeqEvento`, `verEvento`, `detEvento`.

`cOrgao` é o código da UF da chave (os 2 primeiros dígitos).

## Entregas

1. **`src/nfe/consultar.ts`**: `consultar(chave, tpAmb, cert)`. Devolve `cStat`, `xMotivo`, o `protNFe` e os `procEventoNFe` que vierem. Autorizada: 100 ou 150. Cancelada: 101, 135, 151 ou 155.
2. **`src/nfe/evento.ts`** já existe (parte I1). Não duplique: `cancelar` e `cartaCorrecao` passam o `det` e a UF da chave como autorizador.
3. **`cancelar(pedido, cert)`**: evento `110111`, `det` com `descEvento` = `Cancelamento`, `nProt`, `xJust` (15 a 255).
4. **`cartaCorrecao(pedido, cert)`**: evento `110110`, `det` com `descEvento` = `Carta de Correcao`, `xCorrecao`, `xCondUso` (copie o texto exato de `EventoClass.pas:912-927`, sem acento).
5. **`procEventoNFe`**: o de `lerRetornoEvento` (parte I1). Confira que passa em `nfe/procEventoCancNFe_v1.00.xsd` e `nfe/procCCeNFe_v1.00.xsd`.
6. Exportar em `src/nfe/index.ts`.

## Fora desta parte

Cancelamento por substituição (110112, NFC-e), EPEC, manifestação (parte I1), o atalho do ACBr que consulta antes de cancelar para descobrir o `nProt`.

## Testes (`test/nfe/evento.test.ts`)

- O evento de cancelamento assinado passa no XSD do `envEvento` de cancelamento; o `detEvento` passa no seu XSD.
- O mesmo para a carta de correção.
- **Real** com `NFE_CHAVE`: a consulta devolve 100 para a nota da parte 08.
- **Real** com `NFE_CANCELAR=1` e `NFE_NPROT`: cancela uma nota emitida para isso.

**Emita uma segunda nota para cancelar e guarde uma autorizada para os testes de consulta e do DANFE.** Anote em `PROGRESSO.md` qual chave não pode ser cancelada.

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Consulta e cancelamento reais feitos uma vez em homologação.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: chaves, protocolos dos eventos, a chave reservada.
