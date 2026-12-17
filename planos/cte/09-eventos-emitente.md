# Parte 09: eventos do emitente (multimodal, GTV, vinculação de pagamento)

**Objetivo:** registro multimodal (110160), informações da GTV (110170) e vinculação de pagamento (110300) com o cancelamento dela (110301), no CT-e modelo 57.

**Pré-requisito:** parte 08 pronta em `planos/cte/PROGRESSO.md` (`PedidoEvento`, `textoEvento`, `protocolo` em `src/cte/evento.ts`).

## Ler antes

- `planos/cte/00-visao-geral.md`: §Eventos, §Critério de pronto (falha externa)
- `src/cte/evento.ts` (partes 01 e 08) e `src/cte/entrega.ts` (parte 08): o molde de pedido, `gerarEvento…` e envio
- `src/cte/grupos.ts` (parte 01): `doc(d: Documento)`, `ie(v)`, `OB`, `V2`; `src/cte/tipos.ts`: `Documento`, `Pgto`, `DataISO`, `UF`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\Base\Servicos\ACBrCTe.EnvEvento.pas`:

| Linhas | O quê |
|---|---|
| 394-406 | `evRegMultimodal`: `descEvento`, `xRegistro` (15-1000), `nDoc` (opcional, 1-43) |
| 479-497 | `evGTV`: `descEvento` + lista `infGTV` |
| 499-557 | `infGTV`: `nDoc`, `id`, `serie`, `subserie`, `dEmi`, `nDV`, `qCarga`, `infEspecie`, `rem`, `dest`, `placa`, `UF`, `RNTRC` |
| 559-576 | `infEspecie`: `tpEspecie` (1 numerário, 2 cheque, 3 moeda, 4 outros), `vEspecie` |
| 578-632 | `rem` e `dest`: CNPJ ou CPF, `IE` (`ISENTO` passa; senão só dígitos), `UF`, `xNome` |
| 1408-1419 | `evVincPgto`: `descEvento`, `nProt`, `pgto` |
| 1437-1453 | `pgto`: atributos `nPag` e `idTransacao`; filhos `tpMeioPgto`, `CNPJReceb`, `CNPJBasePSP` |
| 1455-1469 | `evCancVincPgto`: `descEvento`, `nProt`, `nProtVincPgto` |

- `ACBrCTeWebServices.pas:3111-3117`: os quatro vão à UF da chave (`LayCTeEvento`, `RecepcaoEvento`).
- `ACBrCTe.EventoClass.pas:510-560`: `descEvento` sem acento: "Registro Multimodal", "Informacoes da GTV", "Vinculacao do Pagamento", "Cancelamento da vinculacao do pagamento". O XSD aceita as duas grafias.
- Demo: `Frm_ACBrCTe.pas:2210-2245` (cancelamento da vinculação), `:3845` (vinculação).
- XSD (copiar de `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\` para `schemas/cte/`, sem alterar): `evRegMultimodal_v4.00.xsd`, `evGTV_v4.00.xsd`, `evVincPgto_v4.00.xsd`, `evCancVincPgto_v4.00.xsd`. `TPagamentoRTC` (`DFeTiposBasicos_v1.00.xsd:1788`) já está na pasta.

**Modelo 67:** o XSD não distingue modelo e o ACBr não confere. O MOC do OS não está no repositório; a GTV pode valer para o transporte de valores (`tpServ 7`), mas isso não está confirmado. **Só o 57**; nada em `acbrjs/cteos`. Pendência em `PROGRESSO.md`: "confirmar no MOC do CT-e OS os eventos 110170 e 110300".

## Interfaces

- **Consome:** `PedidoEvento`, `textoEvento`, `protocolo`, `gerarEvento`, `enviarEvento`, `RetornoEvento` (`src/cte/evento.ts`); `doc`, `ie` (`src/cte/grupos.ts`); `Pgto`, `Documento`, `DataISO`, `UF` (`src/cte/tipos.ts`); `tag`, `grupo`, `esc`.
- **Produz** (`src/cte/eventosEmitente.ts`; todo envio é `enviarEvento(…, p.svc)`):
  - `interface PedidoRegistroMultimodal extends PedidoEvento { xRegistro: string; nDoc?: string }`, `gerarEventoRegistroMultimodal(p): string`, `registroMultimodal(p, cert, timeoutMs?): Promise<RetornoEvento>`
  - `interface InfGTV { nDoc: string; id: string; serie?: string; subserie?: string; dEmi: DataISO; nDV: string; qCarga: number; infEspecie: { tpEspecie: '1' | '2' | '3' | '4'; vEspecie?: number }[]; rem: ParteGTV; dest: ParteGTV; placa?: string; UF?: UF; RNTRC?: string }`; `type ParteGTV = Documento & { IE?: string; UF: UF; xNome: string }`; `interface PedidoGTV extends PedidoEvento { infGTV: InfGTV[] }`; `gerarEventoGTV(p)`, `informacoesGTV(p, cert, timeoutMs?)`
  - `interface PedidoVinculacaoPagamento extends PedidoEvento { nProt: string; pgto: Pgto }`, `gerarEventoVinculacaoPagamento`, `vincularPagamento`
  - `interface PedidoCancelamentoVinculacao extends PedidoEvento { nProt: string; nProtVincPgto: string }`, `gerarEventoCancelamentoVinculacao`, `cancelarVinculacaoPagamento`

## Entregas

1. **Copiar os 4 XSD** e acrescentar as linhas em `schemas/CLAUDE.md`.
2. **`src/cte/eventosEmitente.ts`**, tags com `tag()`/`grupo()`, na ordem do XSD, que é a do ACBr:
   - `evRegMultimodal` (110160): `xRegistro` 15 a 1000 (`textoEvento`); `nDoc` só dígitos, 1 a 44 (o XSD aceita 44; o ACBr diz 43), opcional.
   - `evGTV` (110170): pelo menos um `infGTV`, senão `ErroDFe`. `nDoc` e `id` 1 a 20; `serie`/`subserie` 1 a 3; `nDV` um dígito; `qCarga` com 4 casas; pelo menos um `infEspecie`. `rem`/`dest` com `doc()`, `ie()` e `xNome` 2 a 60. `placa` no padrão `TPlaca`; `RNTRC` 8 dígitos ou `ISENTO` (o ACBr aceita 6 a 8: vale o XSD). A ordem de `infGTV` é a da tabela acima.
   - `evVincPgto` (110300): `pgto` com `nPag="…" idTransacao="…"` nessa ordem, `tpMeioPgto` 2 dígitos, `CNPJReceb` 14, `CNPJBasePSP` 8; `nPag` de 1 a 990. O texto do XSD é `TPagamentoRTC`.
   - `evCancVincPgto` (110301): `nProt` e `nProtVincPgto`, 15 dígitos cada.
3. **`src/cte/index.ts`:** exporte as quatro funções de envio, as quatro `gerarEvento…`, os pedidos e `InfGTV`.
4. **Desvios** em `PROGRESSO.md`: `RNTRC` e `nDoc` pelo XSD; XSD não distingue modelo, MOC do OS não conferido.

## Testes

`test/cte/eventosEmitente.test.ts`, mesmo certificado, `CHAVE = chaveDoXML(REF)` e `PROT = '135240000000001'` da parte 08:

- `evRegMultimodal, assinado, passa no XSD`: `xRegistro` de 20 caracteres, `nDoc` de 44 dígitos → `ID110160${CHAVE}001`, `<evRegMultimodal><descEvento>Registro Multimodal</descEvento><xRegistro>`…`</xRegistro><nDoc>`; o evento assinado passa em `cte/eventoCTe_v4.00.xsd` e o `<evRegMultimodal>` com `xmlns` em `cte/evRegMultimodal_v4.00.xsd`. Sem `nDoc`, a tag não sai; `xRegistro` de 14 caracteres → `ErroDFe`.
- `evGTV com dois infGTV passa no XSD`: o primeiro com `serie '1'`, `qCarga 12.5` (`<qCarga>12.5000</qCarga>`), duas espécies (`tpEspecie '1'` com `vEspecie 100` → `<vEspecie>100.00</vEspecie>`, `'4'` sem valor), `rem` com CNPJ `11222333000181` e `IE: 'ISENTO'`, `dest` com CPF `11144477735` sem IE, `placa 'ABC1D23'`, `UF 'MG'`, `RNTRC '12345678'`; o segundo só com os obrigatórios. Ordem conferida por `indexOf` crescente de `<nDoc>`, `<id>`, `<dEmi>`, `<nDV>`, `<qCarga>`, `<infEspecie>`, `<rem>`, `<dest>`, `<placa>`, `<RNTRC>`. `descEvento` é `Informacoes da GTV`.
- `GTV recusa`: lista vazia, `infEspecie` vazio, `RNTRC '1234567'`, `nDV '12'` → `ErroDFe`.
- `vinculação e cancelamento passam no XSD`: `pgto { nPag: 1, idTransacao: 'TX0001', tpMeioPgto: '01', CNPJReceb: '11444777000161', CNPJBasePSP: '11222333' }` → `<pgto nPag="1" idTransacao="TX0001"><tpMeioPgto>01</tpMeioPgto>`; ids `ID110300…` e `ID110301…`; `<nProtVincPgto>`. `nPag: 991` → `ErroDFe`.
- `os quatro vão ao RecepcaoEvento da UF da chave`: `simularSefaz(retEventoCTe 135)` → `pedidos[0].url === urlServico('CTe', <UF da chave>, '2', 'RecepcaoEvento')`; `soapAction` termina em `CTeRecepcaoEventoV4/cteRecepcaoEvento"`; `sucesso: true`; `xmlProc` em `cte/procEventoCTe_v4.00.xsd`.

**Real**, `{ skip: process.env.CTE_EVENTOS_EMITENTE !== '1' }`, com `CTE_PFX`, `CTE_PFX_SENHA`, `CTE_CHAVE` e `CTE_NPROT` (CT-e 57 autorizado, série 888): `vincularPagamento` e, com o `nProt` do evento, `cancelarVinculacaoPagamento`; `registroMultimodal` e `informacoesGTV` com dados de teste. Afirma `cStat > 0` em cada passo e imprime `cStat`, `xMotivo`, `nProt` e o `xmlRetorno`. É esperado que o multimodal (CT-e que não é modal 06) e a GTV sejam recusados: viram pendência, não falha (00 §Critério de pronto). Grave o que for registrado em `saida/`.

```bash
CTE_EVENTOS_EMITENTE=1 node --env-file=.env --test test/cte/eventosEmitente.test.ts
```

Uma execução, nunca em loop.

## Passos

- [ ] Copiar os 4 XSD e atualizar `schemas/CLAUDE.md`.
- [ ] Escrever `test/cte/eventosEmitente.test.ts` (sem o real).
- [ ] `node --test test/cte/eventosEmitente.test.ts`: falha (falta o módulo).
- [ ] Implementar `src/cte/eventosEmitente.ts`; exportar em `index.ts`.
- [ ] Rodar o teste e ver passar; `npm test` e `npm run typecheck` verdes (contrato do OS inclusive).
- [ ] Escrever o teste real e rodá-lo uma vez, com o usuário ciente.
- [ ] Registrar em `planos/cte/PROGRESSO.md`: parte 09, protocolos, pendências, desvios.
- [ ] `git add schemas/cte/ev*.xsd schemas/CLAUDE.md src/cte/eventosEmitente.ts src/cte/index.ts test/cte/eventosEmitente.test.ts planos/cte/PROGRESSO.md`; `git diff --cached` sem dado real; commit `feat(cte): eventos multimodal, GTV e vinculacao de pagamento do modelo 57`.

## Fora desta parte

Reexportar em `acbrjs/cteos`; GTV-e (modelo 64, `CTeRecepcaoGTVe`); rotas HTTP; PDF do evento (parte 15).

## Critério de pronto

`npm test` e `npm run typecheck` verdes, contrato do OS verde. Os quatro eventos passam no XSD respectivo. O real rodado uma vez, com resultado ou pendência (`cStat`/`xMotivo`) em `PROGRESSO.md`.
