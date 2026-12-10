# Parte I1: evento da NF-e e manifestação do destinatário

**Objetivo:** montar, assinar e enviar um evento da NF-e, e registrar a manifestação do destinatário no Ambiente Nacional.

**Por que vem antes da emissão:** a distribuição DF-e (parte I2) entrega só o resumo da nota (`resNFe`) enquanto o destinatário não manifesta. O XML completo (`procNFe`) só é liberado depois da Ciência da Operação.

**Pré-requisito:** parte 01 pronta em `PROGRESSO.md`. Não depende do gerador (partes 02 a 06) nem da 07.

## Ler antes

- `src/cte/cancelar.ts` (91 linhas): `gerarEvento` (`:36-47`), `enviarEvento` (`:58-70`), `lerRetornoEvento` (`:72-91`)
- `src/comum/assinar.ts` (24 linhas), `src/comum/soap.ts`, `src/comum/servicos.ts` (seção `AN`)
- `test/evento.test.ts`, `test/apoio.ts` (`pfxDeTeste`)

## Referência no ACBr

- Evento: `ACBrNFe\ACBrNFeWebServices.pas:3079-3905`. Serviço `http://www.portalfiscal.inf.br/nfe/wsdl/NFeRecepcaoEvento4`, ação `nfeRecepcaoEvento`, chave do `.ini` `RecepcaoEvento_4.00`.
- Roteamento para o Ambiente Nacional: `ACBrNFeWebServices.pas:3124-3209`.
- XML do evento: `ACBrNFe\Base\Servicos\ACBrNFe.EnvEvento.pas`: `GerarXML` (244-274), Id (285-287), `Gerar_InfEvento` (942-1092), `detEvento` da manifestação (696-740).
- `cOrgao` e `descEvento`: `ACBrNFe\Base\Servicos\ACBrNFe.EventoClass.pas:719-793`.
- `procEventoNFe`: `ACBrNFeWebServices.pas:3834-3848`.

## Formato do evento

```xml
<envEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00"><idLote>…</idLote>
  <evento versao="1.00"><infEvento Id="ID…">…</infEvento><Signature/></evento>
</envEvento>
```

- Id: `ID` + `tpEvento` + chave + `nSeqEvento` com 2 dígitos (54 caracteres).
- Ordem em `infEvento`: `cOrgao`, `tpAmb`, `CNPJ` ou `CPF`, `chNFe`, `dhEvento`, `tpEvento`, `nSeqEvento`, `verEvento`, `detEvento`.
- Assina-se `infEvento`; a `Signature` fica dentro de `<evento>`. Monte o `envEvento` **depois** de assinar.
- Retorno: lote com cStat `128`; dentro, `retEvento` com `135` ou `136` (sucesso). `573` é duplicidade: o evento já estava registrado.

| Evento | Código | `descEvento` |
|---|---|---|
| Confirmação da operação | 210200 | `Confirmacao da Operacao` |
| Ciência da operação | 210210 | `Ciencia da Operacao` |
| Desconhecimento | 210220 | `Desconhecimento da Operacao` |
| Operação não realizada | 210240 | `Operacao nao Realizada` (leva `xJust`, 15 a 255) |

Confira os textos em `EventoClass.pas:729-793`.

## Entregas

1. **`src/nfe/evento.ts`**: a base de qualquer evento da NF-e.
   - `gerarEvento({ chave, tpAmb, tpEvento, nSeqEvento, det, cnpj?, cOrgao?, dhEvento? })`: sem `cOrgao`, usa a UF da chave; sem `cnpj`, o da chave.
   - `enviarEvento(xmlAssinado, { tpAmb, autorizador, cert })`: `autorizador` é a UF da chave ou `'AN'`.
   - `lerRetornoEvento(retorno, xmlEvento)`: `{ sucesso, cStat, xMotivo, nProt, xmlProc }`. Rejeição é resultado, não exceção.
   - `procEventoNFe` por concatenação: `<procEventoNFe versao="1.00" xmlns="…/nfe">{evento assinado}{retEvento}</procEventoNFe>`.
2. **`src/nfe/manifestar.ts`**: `manifestar(pedido, cert)` com `{ chave, tpAmb, cnpj, tipo, xJust?, nSeqEvento? }`.
   - Endereço: `urlServico('NFe', 'AN', tpAmb, 'RecepcaoEvento')`.
   - `cOrgao`: **91**, passado de forma explícita. O ACBr não faz isso sozinho; aqui é regra.
   - `CNPJ` do `infEvento` é o do destinatário (quem manifesta), não o da chave.
   - `dhEvento` no fuso de quem emite o evento: veja o que `dataHoraUF` precisa receber quando o órgão é 91.
3. **`chaveValida`** está em `src/cte/avisos.ts`, e um documento não importa de outro. Se a manifestação precisar dela, mova os validadores gerais para `src/comum/` e mantenha os testes do CT-e verdes.
4. Exportar em `src/nfe/index.ts`.

## Fora desta parte

Cancelamento e carta de correção (parte 09, que reaproveita `evento.ts`). Eventos de entrega, ator interessado. Manifestar por CPF.

## Testes

`test/nfe/evento.test.ts`:
- O Id tem 54 caracteres e termina com o `nSeqEvento` em 2 dígitos.
- A assinatura do evento é verificável com `pfxDeTeste`.
- Retorno simulado `128` + `135` → sucesso com `procEventoNFe`, que passa em `nfe/procConfRecebtoNFe_v1.00.xsd`.
- Retorno simulado com rejeição → resultado sem exceção.

`test/nfe/manifestar.test.ts`:
- Cada um dos 4 eventos assinados passa em `nfe/envConfRecebto_v1.00.xsd`; o `detEvento` passa no XSD do seu código (`e2102xx_v1.00.xsd`).
- `cOrgao` é 91, o `CNPJ` é o do pedido e a URL é a do Ambiente Nacional.
- 210240 sem `xJust` lança `ErroDFe` de `validacao`.
- **Real** com `NFE_MANIFESTAR=1`, `NFE_CHAVE` e `NFE_TIPO`: uma manifestação em homologação.

O teste real precisa de uma NF-e emitida **contra** o CNPJ do certificado na base de homologação. Se a distribuição da parte I2 não trouxer nenhuma, fica só o simulado; registre.

## Critério de pronto

`npm test` e `npm run typecheck` verdes.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: o que ficou sem teste real, e a mudança em `src/comum/`, se houve.
