# Parte 07: eventos de pagamento do MDF-e

**Objetivo:** pagamento da operação de transporte (110116), confirmação do serviço de transporte (110117) e alteração do pagamento (110118), reaproveitando `gerarInfPag` da parte 03.

**Pré-requisito:** partes 03 e 06 prontas em `planos/mdfe/PROGRESSO.md` (`gerarInfPag`, `InfPag`, `gerarEvento`, `enviarEvento`, `PedidoEvento`, `protocolo`, `validarEventoMDFe` com os 7 eventos, `aguardarAutorizado`).

## Ler antes

- `planos/mdfe/00-visao-geral.md` §Eventos (tabela) e §Escopo (sem rota HTTP para estes eventos); `planos/mdfe/06-cancelar-encerrar.md` §Entregas 1 a 5
- `src/mdfe/eventos.ts` e `src/mdfe/evento.ts` (parte 06): o molde de pedido, `gerarEvento<Nome>` e envio
- `src/mdfe/modais.ts` (parte 03): `gerarInfPag(p: InfPag[]): string`; `src/mdfe/modelModais.ts`: `InfPag`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrMDFe\Base\Servicos\ACBrMDFe.EnvEvento.pas`:

| Linhas | O quê |
|---|---|
| 433-468 | `evPagtoOperMDFe`: `descEvento`, `nProt`, `infViagens` (`qtdViagens`, `nroViagem`, 5 dígitos cada), `infPag*` |
| 470-535 | `infPag` do evento: `xNome` (2-60, opcional), `idEstrangeiro` ou CNPJ/CPF, `Comp*`, `vContrato`, `indPag`, `vAdiant`, `indAntecipaAdiant` (literal `1`), `infPrazo*` só com `indPag` 1, `tpAntecip`, `infBanc`; **sem `indAltoDesemp`** (o `infPag` do `rodo` tem) |
| 537-617 | `Comp` (`tpComp`, `vComp`, `xComp?`), `infPrazo` (`nParcela` 3 dígitos), `infBanc` (`PIX`, senão `CNPJIPEF`, senão `codBanco` + `codAgencia`) |
| 619-641, 643-652 | `evAlteracaoPagtoServMDFe` (`descEvento`, `nProt`, `infPag*`), `evConfirmaServMDFe` (`descEvento`, `nProt`) |

- `ACBrMDFeWebServices.pas:2214-2312`: o evento copia os campos; no 110118 só o `infPag[0]` (`:2263-2308`), embora o XSD aceite vários. Envio igual ao da parte 06 (`mdfeRecepcaoEvento`, seção da UF da chave).
- `EventoClass.pas:265-267`: `descEvento` sem acento: `Pagamento Operacao MDF-e`, `Confirmacao Servico Transporte`, `Alteracao Pagamento Servico MDFe` (o XSD aceita também a grafia com acento).
- `tpEvento` em `ACBrMDFe.Conversao.pas:233-234`: 110116, 110117, 110118. XSD em `schemas/mdfe/`: `evPagtoOperMDFe_v3.00.xsd` (`infViagens` 31, `infPag` 60), `evConfirmaServMDFe_v3.00.xsd`, `evAlteracaoPagtoServMDFe_v3.00.xsd` (`infPag` 28).
- Demo `Frm_ACBrMDFe.pas:1557-1685` (pagamento da operação; o único com tela).

## Interfaces

- **Consome:** `gerarEvento`, `enviarEvento`, `RetornoEvento`, `PedidoEvento`, `protocolo` (`src/mdfe/evento.ts`); `gerarInfPag` (`src/mdfe/modais.ts`); `InfPag` (`modelModais.ts`); `tag`, `grupo`, `ErroDFe`.
- **Produz** (em `src/mdfe/eventos.ts`, ao lado dos da 06; todo envio é `enviarEvento(…, p.chave, p.tpAmb, cert, timeoutMs)`):
  - `type InfPagEvento = Omit<InfPag, 'indAltoDesemp'>`
  - `PedidoPagamentoOperacao extends PedidoEvento { nProt: string; infViagens: { qtdViagens: number; nroViagem: number }; infPag: InfPagEvento[] }`, `gerarEventoPagamentoOperacao(p): string`, `pagamentoOperacao(p, cert, timeoutMs?): Promise<RetornoEvento>`
  - `PedidoConfirmacaoServico extends PedidoEvento { nProt: string }`, `gerarEventoConfirmacaoServico(p)`, `confirmarServico(p, cert, timeoutMs?)`
  - `PedidoAlteracaoPagamento extends PedidoEvento { nProt: string; infPag: InfPagEvento[] }`, `gerarEventoAlteracaoPagamento(p)`, `alterarPagamento(p, cert, timeoutMs?)`
  - `src/mdfe/index.ts`: exporte as três funções, as três `gerarEvento…` e os pedidos.

## Entregas

1. **`gerarEventoPagamentoOperacao`** (`tpEvento 110116`, `nSeq` do pedido, padrão 1): `<evPagtoOperMDFe><descEvento>Pagamento Operacao MDF-e</descEvento><nProt>…</nProt><infViagens><qtdViagens>00001</qtdViagens><nroViagem>00001</nroViagem></infViagens>` + `gerarInfPag(p.infPag)`. As duas contagens são inteiros de 1 a 99999, escritos com 5 dígitos (`padStart`); fora disso, `ErroDFe`.
2. **`gerarEventoConfirmacaoServico`** (`110117`): `<evConfirmaServMDFe><descEvento>Confirmacao Servico Transporte</descEvento><nProt>…</nProt>`.
3. **`gerarEventoAlteracaoPagamento`** (`110118`): `<evAlteracaoPagtoServMDFe><descEvento>Alteracao Pagamento Servico MDFe</descEvento><nProt>…</nProt>` + `gerarInfPag(p.infPag)`. Aceita a lista inteira (o XSD permite; o ACBr só copia o primeiro, desvio a registrar).
4. **Validações comuns** antes de gerar: `nProt` por `protocolo` (15 dígitos); `infPag` de 1 a 990 itens; cada `Comp` com ao menos 1 item (o XSD exige); `indAltoDesemp` presente em tempo de execução (vindo de um `InfPag` do `rodo`) → `ErroDFe('validacao', 'indAltoDesemp não existe no evento de pagamento')`, em vez de gerar XML que o XSD recusa. O resto (`infBanc`, `infPrazo` só a prazo, literais `1`) é do `gerarInfPag` e não se repete aqui.
5. **Sem rota HTTP** (00 §Escopo): quem precisar pede depois. A parte 11 só os cita no README.
6. **`validarEventoMDFe`** já cobre os três (parte 06, Entregas 4); aqui só se acrescentam os testes.

## Testes

`test/mdfe/eventosPagamento.test.ts` (certificado `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'))`; `CHAVE = chaveDoXML(REF)`, `PROT = '135240000000001'`; `PAG = (referencia().infModal as { rodo: Rodo }).rodo.infANTT!.infPag!` com `indAltoDesemp` apagado, se houver):

- `pagamento da operação: ordem, Id e XSD`: `Id` `ID110116${CHAVE}01`; `<evPagtoOperMDFe><descEvento>Pagamento Operacao MDF-e</descEvento><nProt>${PROT}</nProt><infViagens><qtdViagens>00001</qtdViagens><nroViagem>00002</nroViagem></infViagens><infPag>`; a fatia entre `</infViagens>` e `</evPagtoOperMDFe>` é igual a `gerarInfPag(PAG)`; o evento assinado passa em `validarEventoMDFe` (`[]`). `qtdViagens: 100000` e `0` → `ErroDFe`.
- `confirmação do serviço`: `Id` `ID110117${CHAVE}01`; `<evConfirmaServMDFe><descEvento>Confirmacao Servico Transporte</descEvento><nProt>${PROT}</nProt></evConfirmaServMDFe>`; XSD `[]`; `nProt` de 14 dígitos → `/15 dígitos/`.
- `alteração do pagamento com dois infPag`: `Id` `ID110118${CHAVE}01`; `<evAlteracaoPagtoServMDFe><descEvento>Alteracao Pagamento Servico MDFe</descEvento><nProt>`; dois `<infPag>` (conta por regex = 2); XSD `[]`; `infPag: []` → `/infPag/`; um `Comp: []` → `ErroDFe`.
- `infPag do evento não leva indAltoDesemp`: `{ ...PAG[0], indAltoDesemp: '1' }` → `ErroDFe` `/indAltoDesemp/` nos dois pedidos; o mesmo `PAG` sem ele não tem `indAltoDesemp` na saída.
- `infPag a prazo e banco`: `indPag '1'` com dois `infPrazo` → `<nParcela>001</nParcela>` e `<nParcela>002</nParcela>`; `infBanc { codBanco: '001', codAgencia: '00001' }` → os dois; vindo do `gerarInfPag`, sem lógica duplicada aqui.
- `os três vão ao RecepcaoEvento da UF da chave`: `simularSefaz(retEventoMDFe 135)` (o mesmo `retorno` do teste da 06, com `tpEvento` do pedido) → `pedidos[0].url === urlServico('MDFe', 'MG', '2', 'RecepcaoEvento', '3.00')`; `soapAction` termina em `MDFeRecepcaoEvento/mdfeRecepcaoEvento"`; `sucesso: true`; `xmlProc` passa em `mdfe/procEventoMDFe_v3.00.xsd`; com `cStat 573` → `sucesso: false`.

**Real**, `{ skip: process.env.MDFE_EVENTOS !== '1' }`, `real: eventos de pagamento` (`MDFE_PFX`, `MDFE_PFX_SENHA` e o cadastro `MDFE_*`; `tpAmb '2'`, série 888): emite `mdfeRecepcao` com `mdfeReal(cert, 21)` (rodoviário **sem** `infPag`), `aguardarAutorizado`, e envia `confirmarServico`, `pagamentoOperacao` (`qtdViagens 1`, `nroViagem 1`, um `infPag` de teste com `CNPJ` do titular, um `Comp`, `indPag '0'`, `infBanc.PIX`) e `alterarPagamento` com o mesmo `infPag`. **É esperado que a SEFAZ recuse os três**, porque o MDF-e emitido não tem pagamento nem contratante que os acolha: a asserção é só `cStat > 0` em cada passo, com `cStat` e `xMotivo` impressos e anotados em `PROGRESSO.md` como pendência (não é falha da parte). Se algum for registrado, grave o `procEventoMDFe` em `saida/`. Em `finally`, `encerrar` o MDF-e (parte 06), para não deixar um aberto.

```bash
MDFE_EVENTOS=1 node --env-file=.env --test --test-name-pattern="real: eventos de pagamento" test/mdfe/eventosPagamento.test.ts
```

Uma vez, nunca em loop; cria um MDF-e na base de homologação.

## Passos

- [ ] Escrever `test/mdfe/eventosPagamento.test.ts` (sem o real).
- [ ] `node --test test/mdfe/eventosPagamento.test.ts`: falha (faltam as funções em `eventos.ts`).
- [ ] Implementar as três `gerarEvento…` e as três funções de envio em `src/mdfe/eventos.ts`; exportar em `index.ts`.
- [ ] Rodar o teste e ver passar; `npm test` e `npm run typecheck` verdes.
- [ ] Escrever o teste real e rodá-lo uma vez, com o usuário ciente; conferir que o MDF-e ficou encerrado.
- [ ] Registrar em `planos/mdfe/PROGRESSO.md`: parte 07 pronta, `cStat`/`xMotivo` de cada evento real (protocolos só em `saida/`), pendência do positivo, desvios: `alterarPagamento` aceita vários `infPag`; `indAltoDesemp` recusado no evento.
- [ ] `git add src/mdfe/eventos.ts src/mdfe/index.ts test/mdfe/eventosPagamento.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem dado real; commit `feat(mdfe): eventos de pagamento da operacao, confirmacao e alteracao`.

## Fora desta parte

Rotas HTTP destes eventos; verificar se o MDF-e tem `infPag` antes de enviar (a SEFAZ decide); eventos do fisco; PDF de evento (parte 10, que decide o leiaute destes três).

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Os três eventos passam em `validarEventoMDFe` e no envio simulado. O real rodado uma vez, com resultado ou rejeição esperada anotada em `PROGRESSO.md`, e nenhum MDF-e aberto.
