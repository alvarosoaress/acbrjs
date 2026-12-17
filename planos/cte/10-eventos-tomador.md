# Parte 10: eventos do tomador (desacordo e crédito presumido)

**Objetivo:** prestação do serviço em desacordo (610110) e o cancelamento (610111), apropriação de crédito presumido (211110) e o estorno (211111), no CT-e modelo 57. O autor do evento é o tomador, não o emitente: `gerarEvento` passa a receber o CNPJ/CPF dele.

**Pré-requisito:** partes 06 e 08 prontas em `planos/cte/PROGRESSO.md` (`cteReal` e `autorizar` para a emissão de teste; `PedidoEvento`, `textoEvento`, `protocolo`).

## Ler antes

- `planos/cte/00-visao-geral.md`: §Eventos, §Critério de pronto (eventos do tomador), §Riscos
- `src/cte/evento.ts` (partes 01, 07, 08): `gerarEvento` (CNPJ da chave em `<CNPJ>`), `enviarEvento` (7º parâmetro `servico`, parte 07)
- `src/comum/servicos.ts:9-26`: `Autorizador` aceita `'SVRS'`
- `test/cte/apoio.ts` (parte 06): `cteReal`; `test/CLAUDE.md`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\Base\Servicos\ACBrCTe.EnvEvento.pas`:

| Linhas | O quê |
|---|---|
| 408-419 | `evPrestDesacordo`: `descEvento`, `indDesacordoOper` (sempre `1`), `xObs` (15-255) |
| 467-477 | `evCancPrestDesacordo`: `descEvento`, `nProtEvPrestDes` (o ACBr lê de `detEvento.nProt`) |
| 421-441 | `evApropriaCredPres`: `descEvento`, `vBCCredPres`, `cCredPres`, `gIBSCredPres`, `gCBSCredPres`, `xDecPag` |
| 1421-1435 | `gIBSCredPres`/`gCBSCredPres` (`pCredPres` 4 casas, `vCredPres` 2): **só saem se `pCredPres` e `vCredPres` forem ≠ 0** |
| 443-465 | `evEstornoApropCredPres`: `descEvento`, `nProt`, `nProtApropCredPres`, `idEvento`, `vCredPresIBS`, `vCredPresCBS` |
| 782-847 | `infEvento`: o autor vem de `InfEvento.CNPJ`; com 14 dígitos sai `<CNPJ>`, senão `<CPF>`; vazio, o da chave |

- `ACBrCTeWebServices.pas:3111-3123` (roteamento): 610110 e 610111 estão na lista da UF da chave (`LayCTeEvento`); 211110 e 211111 **não** estão: o ACBr os manda a `LayCTeEvento` com a UF forçada a `SVRS` (`:3119-3122`), chave `RecepcaoEvento` de `CTe_SVRS_*` (`data/ACBrCTeServicos.ini:438`, `:463`).
- `ACBrCTe.EventoClass.pas:510-560` (`descEvento` sem acento: "Prestacao do Servico em Desacordo", "Cancelamento Prestacao do Servico em Desacordo", "Apropriacao Credito Presumido", "Estorno da Apropriacao do Credito Presumido"); `:694-716`: `DecPag` = `true` preenche `xDecPag` com a declaração.
- `ACBrDFe.Conversao.pas:611-616`: `cCredPres` `01` a `13`.
- Demo: `Frm_ACBrCTe.pas:3470-3500` (desacordo), `:3560-3660` (crédito e estorno). A demo põe o CNPJ do emitente no autor; o autor correto é o do tomador.
- XSD (copiar de `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\` para `schemas/cte/`, sem alterar): `evPrestDesacordo_v4.00.xsd`, `evCancPrestDesacordo_v4.00.xsd`, `evApropriaCredPres_v4.00.xsd`, `evEstornoApropCredPres_v4.00.xsd`. `eventoCTeTiposBasico_v4.00.xsd` aceita `CNPJ` ou `CPF` em `infEvento` ("emissor do evento"). `xDecPag` é enumeração de dois textos (com e sem acento) em `evApropriaCredPres_v4.00.xsd:89-90`. `idEvento` tem 53 caracteres: `tpEvento` + chave + `nSeqEvento` com 3 dígitos, sem o `ID`.

**Modelo 67:** o XSD não distingue modelo e o ACBr não confere. O desacordo poderia valer para o OS, mas o MOC dele não está no repositório, e o crédito presumido é de transporte de carga. **Só o 57**; nada em `acbrjs/cteos`. Pendência em `PROGRESSO.md`: confirmar 610110/610111 no MOC do OS.

## Interfaces

- **Consome:** `PedidoEvento`, `textoEvento`, `protocolo`, `enviarEvento`, `RetornoEvento` (`src/cte/evento.ts`); `Autorizador` (`src/comum/servicos.ts`); `tag`, `grupo`; `cteReal`, `autorizar`, `gerarAssinado` (`test/cte/apoio.ts`, `src/cte/autorizar.ts`, parte 06).
- **Produz:**
  - `src/cte/evento.ts` (muda): `gerarEvento(chave, tpAmb, tpEvento, nSeq, det, dhEvento = new Date(), autor?: string)`. Sem `autor`, igual a hoje (`<CNPJ>` = posições 7-20 da chave). Com `autor` de 14 caracteres `[0-9A-Z]`, `<CNPJ>`; de 11 dígitos, `<CPF>`; outro tamanho → `ErroDFe('validacao', 'autor deve ter 11 (CPF) ou 14 (CNPJ) caracteres')`. `enviarEvento(…, svc = false, servico = 'RecepcaoEvento', destino?: Autorizador)`: `destino`, quando informado, vale no lugar da UF da chave e do SVC.
  - `src/cte/eventosTomador.ts`: `interface PedidoEventoTomador extends PedidoEvento { autor: string }` (CNPJ ou CPF do tomador, só dígitos e letras)
    - `PedidoDesacordo { xObs }` (15 a 255), `gerarEventoDesacordo`, `prestacaoEmDesacordo(p, cert, timeoutMs?)`
    - `PedidoCancelamentoDesacordo { nProtEvPrestDes }`, `gerarEventoCancelamentoDesacordo`, `cancelarPrestacaoEmDesacordo`
    - `PedidoApropriacaoCredito { vBCCredPres: number; cCredPres: string; gIBSCredPres?: GrupoCredito; gCBSCredPres?: GrupoCredito; declaracaoPagamento?: boolean }` com `GrupoCredito { pCredPres: number; vCredPres: number }`, `gerarEventoApropriacaoCredito`, `apropriarCreditoPresumido`
    - `PedidoEstornoApropriacao { nProt; nProtApropCredPres; nSeqApropriacao?: number; idEvento?: string; vCredPresIBS: number; vCredPresCBS: number }`, `gerarEventoEstornoApropriacao`, `estornarApropriacaoCreditoPresumido`
  - `test/cte/apoio.ts`: `cteRealTomador(cert, deslocamento): CTe`

## Entregas

1. **Copiar os 4 XSD** e atualizar `schemas/CLAUDE.md`.
2. **`gerarEvento` com `autor`** e `enviarEvento` com `destino`, sem mudar a ordem dos parâmetros que as partes 01 e 07 fixaram. Os testes de `cancelar`/`cartaCorrecao` do 57 e do OS continuam verdes sem edição.
3. **`src/cte/eventosTomador.ts`**, na ordem do XSD:
   - desacordo (610110): `<indDesacordoOper>1</indDesacordoOper>` fixo; cancelamento (610111) com `nProtEvPrestDes` (15 dígitos). Os dois vão à UF da chave.
   - crédito (211110): `vBCCredPres` 2 casas; `cCredPres` 2 dígitos (o XSD aceita qualquer par; o ACBr só `01` a `13`: vale o XSD); cada grupo só sai com `pCredPres` e `vCredPres` ≠ 0, como no ACBr; `xDecPag` só com `declaracaoPagamento: true`, e é o texto da 2ª enumeração do XSD, **sem passar por `limparTexto`** (tem o travessão `–`, U+2013). Estorno (211111): `idEvento` padrão `211110${chave}${String(nSeqApropriacao ?? 1).padStart(3, '0')}` e deve casar com `[0-9]{12}[A-Z0-9]{12}[0-9]{29}`. Os dois enviam com `destino: 'SVRS'`; `svc` não vale aqui.
   - todo pedido do tomador chama `gerarEvento(…, autor)`. `autor` é obrigatório no tipo; `cOrgao` continua sendo a UF da chave (a demo faz o mesmo).
4. **`cteRealTomador(cert, deslocamento)`** em `test/cte/apoio.ts`: `cteReal(cert, deslocamento)` com `rem` = CNPJ de `titular(cert)`, IE `CTE_IE`, `ender` igual ao do emitente, `xNome` de homologação, e `ide.toma = { toma: '0' }`. O titular emite e é o tomador. Decisão do usuário; uma emissão por execução.
5. **`src/cte/index.ts`:** exporte as quatro funções de envio, as quatro `gerarEvento…` e os tipos.
6. **Desvios** em `PROGRESSO.md`: autor no evento; `cCredPres` pelo XSD; `destino`; só 57.

## Testes

`test/cte/eventosTomador.test.ts`, mesmo certificado, `CHAVE = chaveDoXML(REF)`, `AUTOR = '11444777000161'`, `PROT = '135240000000001'`:

- `gerarEvento sem autor não mudou`: `gerarEvento(CHAVE, '2', '110111', 1, det, DH)` e a chamada com `autor` `undefined` dão o mesmo texto, com `<CNPJ>${CHAVE.slice(6, 20)}</CNPJ>`. Com `autor: '11144477735'` sai `<CPF>11144477735</CPF>` no lugar do `<CNPJ>`; com `'123'` → `ErroDFe`.
- `desacordo leva o CNPJ do tomador, não o do emitente`: `<CNPJ>11444777000161</CNPJ>` (≠ o da chave), id `ID610110${CHAVE}001`, `<indDesacordoOper>1</indDesacordoOper><xObs>`; assinado passa em `cte/eventoCTe_v4.00.xsd` e o `<evPrestDesacordo>` com `xmlns` em `cte/evPrestDesacordo_v4.00.xsd`. `xObs` de 14 caracteres → `ErroDFe`.
- `cancelamento do desacordo` (`ID610111…`, `<nProtEvPrestDes>`) passa em `cte/evCancPrestDesacordo_v4.00.xsd`.
- `crédito: ordem, omissão e declaração`: `vBCCredPres 1000`, `cCredPres '01'`, `gIBSCredPres { pCredPres: 0.1, vCredPres: 1 }` (`<pCredPres>0.1000</pCredPres><vCredPres>1.00</vCredPres>`), `gCBSCredPres { 0.9, 0 }` **não sai**, `declaracaoPagamento: true` → `<xDecPag>` igual ao texto lido do XSD (procure a enumeração que começa por `Declaro, para fins de apropriacao`). Passa em `cte/evApropriaCredPres_v4.00.xsd`; sem a declaração, a tag some.
- `estorno`: `ID211111…`; `<idEvento>211110${CHAVE}001</idEvento>` por padrão, com `nSeqApropriacao: 2` termina em `002`; `vCredPresIBS 1`, `vCredPresCBS 0` → `<vCredPresCBS>0.00</vCredPresCBS>` (obrigatório, não some). Passa em `cte/evEstornoApropCredPres_v4.00.xsd`. `idEvento` com 52 caracteres → `ErroDFe`.
- `roteamento`: com `simularSefaz(retEventoCTe 135)`, o desacordo vai a `urlServico('CTe', <UF da chave>, '2', 'RecepcaoEvento')` e o crédito e o estorno a `urlServico('CTe', 'SVRS', '2', 'RecepcaoEvento')` (e a URL difere da da UF se a UF da chave não for SVRS); `soapAction` termina em `CTeRecepcaoEventoV4/cteRecepcaoEvento"`; `sucesso: true`; `xmlProc` em `cte/procEventoCTe_v4.00.xsd`.

**Real**, `{ skip: process.env.CTE_EVENTOS_TOMADOR !== '1' }`, com `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_UF`, `CTE_IE`, `CTE_CMUN`, `CTE_XMUN`. **Emite um CT-e de verdade** (`cteRealTomador(cert, 35)`, série 888, titular emitente e tomador), e com o `nProt` dele: `prestacaoEmDesacordo` e `cancelarPrestacaoEmDesacordo` (com o `nProt` do evento), `apropriarCreditoPresumido` e, se este for aceito, `estornarApropriacaoCreditoPresumido`. `autor` = CNPJ do titular. Afirme `tpAmb === '2'` e `serie === 888`; afirma `cStat > 0` em cada passo; imprima `cStat`, `xMotivo`, `nProt` e o `xmlRetorno`; grave `cteProc` e `procEventoCTe` em `saida/` e a chave em `saida/reservadas.txt`. A SEFAZ pode recusar evento do tomador quando ele é o próprio emitente, e o crédito presumido pode exigir condições que o CT-e de teste não tem: vira pendência com `cStat`/`xMotivo` (00 §Riscos).

```bash
CTE_EVENTOS_TOMADOR=1 node --env-file=.env --test test/cte/eventosTomador.test.ts
```

Uma execução, nunca em loop.

## Passos

- [ ] Copiar os 4 XSD e atualizar `schemas/CLAUDE.md`.
- [ ] Escrever `test/cte/eventosTomador.test.ts` (sem o real).
- [ ] `node --test test/cte/eventosTomador.test.ts`: falha.
- [ ] `autor` em `gerarEvento` e `destino` em `enviarEvento`; `npm test` verde antes de seguir (nada do emitente mudou).
- [ ] Implementar `src/cte/eventosTomador.ts`; exportar em `index.ts`.
- [ ] Rodar o teste e ver passar; `npm test` e `npm run typecheck` verdes.
- [ ] `cteRealTomador`, o teste real, uma execução, com o usuário ciente.
- [ ] Registrar em `planos/cte/PROGRESSO.md`: parte 10, chave e protocolos, pendências, desvios.
- [ ] `git add schemas/cte/ev*.xsd schemas/CLAUDE.md src/cte/evento.ts src/cte/eventosTomador.ts src/cte/index.ts test/cte/apoio.ts test/cte/eventosTomador.test.ts planos/cte/PROGRESSO.md`; `git diff --cached` sem dado real; commit `feat(cte): eventos do tomador do modelo 57`.

## Fora desta parte

Reexportar em `acbrjs/cteos`; eventos do fisco (310610, 310611, 510630); rotas HTTP; PDF do evento (parte 15).

## Critério de pronto

`npm test` e `npm run typecheck` verdes, contrato do OS verde, eventos do emitente byte a byte como antes. Os quatro XML passam no XSD. O real rodado uma vez (um CT-e emitido), com protocolos ou pendência em `PROGRESSO.md`.
