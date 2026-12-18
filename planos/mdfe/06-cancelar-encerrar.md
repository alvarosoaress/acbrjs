# Parte 06: eventos do MDF-e, cancelar e encerrar

**Objetivo:** a base dos eventos (`eventoMDFe` 3.00 assinado, envio ao `RecepcaoEvento`, `procEventoMDFe`), `validarEventoMDFe` dos 7 eventos, os quatro primeiros (cancelamento 110111, encerramento 110112, inclusão de condutor 110114, inclusão de DF-e 110115), as rotas `/mdfe/cancelar` e `/mdfe/encerrar` e os testes reais que fecham o critério de pronto do XML.

**Pré-requisito:** parte 05 pronta em `planos/mdfe/PROGRESSO.md` (`Chamada.cabecalho`, `chaveDoXML`, `autorizar`, `consultar`, `mdfeReal`, `rotasMDFe`). A 05 não emite MDF-e real; as emissões reais começam aqui.

## Ler antes

- `planos/mdfe/00-visao-geral.md` §Eventos, §API HTTP, §Testes reais; `planos/mdfe/05-autorizar.md` §Entregas 7 e 8
- `src/cte/evento.ts:29-101` (`gerarEvento`, `enviarEvento`, `lerRetornoEvento`, `PedidoEvento`, `textoEvento`, `protocolo`) e `src/cte/cancelar.ts`: o molde; o MDF-e não os importa (00 §Pastas)
- `src/cte/xsd.ts` (`validarInfModal`): como extrair o miolo e validar à parte; `src/servidor.ts:21-33`
- `test/cte/eventosEmitente.test.ts` (molde de testes) e `test/nfe/apoio.ts:33-56` (`simularSefaz`)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrMDFe\`:

| Onde | O quê |
|---|---|
| `Base\Servicos\ACBrMDFe.EnvEvento.pas:208-222` | raiz `eventoMDFe` com `xmlns` e `versao`; `Signature` depois do `infEvento` |
| `:224-296` | `infEvento`: **`Id` = `ID` + tpEvento + chave + `nSeqEvento` com 2 dígitos** (`:229-231`; o CT-e usa 3); `cOrgao`, `tpAmb`, CNPJ ou CPF, `chMDFe`, `dhEvento` com fuso da UF (3.00, `:280-284`), `tpEvento`, `nSeqEvento` (1 a 2 dígitos), `detEvento versaoEvento` |
| `:250-257` | série 910-969 = emitente pessoa física: o documento é o CPF (do 4º ao 14º dígito do campo da chave) |
| `:320-355` | `evCancMDFe` (`descEvento`, `nProt`, `xJust` 15-255), `evEncMDFe` (`nProt`, `dtEnc`, `cUF`, `cMun`, `indEncPorTerceiro` só com `1`) |
| `:357-431` | `evIncCondutorMDFe` (`condutor`: `xNome`, `CPF`), `evIncDFeMDFe` (`nProt`, `cMunCarrega`, `xMunCarrega`, `infDoc*`: `cMunDescarga`, `xMunDescarga`, `chNFe`; alerta acima de 990) |
| `Base\Servicos\ACBrMDFe.EventoClass.pas:234-268` | `descEvento` sem acento: `Cancelamento`, `Encerramento`, `Inclusao Condutor`, `Inclusao DF-e` (`:224-232`: `cOrgao` = 2 primeiros dígitos da chave) |
| `ACBrMDFeWebServices.pas:2103-2136` | evento: seção da UF da chave, `RecepcaoEvento`, serviço `MDFeRecepcaoEvento`, ação `mdfeRecepcaoEvento` (header `mdfeCabecMsg`) |
| `:2343-2390` | valida o envelope e o `detEvento` à parte, no XSD do evento |
| `:2434`, `:2446`, `:2468-2480` | resultado `mdfeRecepcaoEventoResult`; sucesso só **135 e 136** (o CT-e aceita 134); `procEventoMDFe` = `eventoMDFe` + `retEventoMDFe` |
| `ACBrMDFe.pas:540-570`, `:644-707` | cancelamento consulta antes e pega o `nProt`; `nSeqEvento` 0 vira 1 |
| Demo `Frm_ACBrMDFe.pas:966-994`, `:1493-1550` | encerramento (`cUF` e `cMun` do 1º `infMunDescarga`; `dtEnc` = hoje), inclusão de DF-e |

XSD (já em `schemas/mdfe/`, parte 01): `eventoMDFe_v3.00.xsd`, `evCancMDFe`, `evEncMDFe`, `evIncCondutorMDFe`, `evInclusaoDFeMDFe` (elemento `evIncDFeMDFe`), `evPagtoOperMDFe`, `evConfirmaServMDFe`, `evAlteracaoPagtoServMDFe` (todos `_v3.00`), `procEventoMDFe_v3.00.xsd`. `.ini`: `RecepcaoEvento_3.00` do SVRS (`:174` P, `:194` H). O `descEvento` do XSD aceita também a grafia com acento nos eventos de pagamento; o ACBr usa a sem acento.

## Interfaces

- **Consome:** `cabecalhoSoap` (05, `src/mdfe/soap.ts`); `chaveDoXML`, `consultar`, `autorizar`, `mdfeReal` (05); `assinar(xml, 'infEvento', cert)`; `chamar`, `urlServico('MDFe', …, '3.00')`, `autorizadorDaChave`; `dataHoraUF`, `ufDoCodigo`, `limparTexto`; `tag`, `grupo`, `esc`.
- **Produz:**
  - `src/mdfe/evento.ts`: `RetornoEvento { sucesso; cStat; xMotivo; nProt?; xmlProc?; xmlEvento; xmlRetorno }`; `gerarEvento(chave, tpAmb, tpEvento, nSeq, det, dhEvento = new Date()): string`; `enviarEvento(xml, chave, tpAmb, cert, timeoutMs?): Promise<RetornoEvento>`; `lerRetornoEvento(xmlRetorno, xmlEvento): RetornoEvento`; `PedidoEvento { chave; tpAmb; nSeqEvento?; dhEvento? }`; `textoEvento(nome, v, min, max)`; `protocolo(nome, v)`
  - `src/mdfe/xsd.ts`: `validarEventoMDFe(xml: string): Promise<string[]>` (envelope + `detEvento` pelo `tpEvento`)
  - `src/mdfe/eventos.ts`: `PedidoCancelamento extends PedidoEvento { nProt; xJust }`, `PedidoEncerramento extends PedidoEvento { nProt; dtEnc?: DataISO; cUF: string; cMun: string; indEncPorTerceiro?: '1' }`, `PedidoInclusaoCondutor extends PedidoEvento { condutor: { xNome: string; CPF: string } }`, `PedidoInclusaoDFe extends PedidoEvento { nProt; cMunCarrega; xMunCarrega; infDoc: { cMunDescarga; xMunDescarga; chNFe }[] }`; para cada um `gerarEvento<Nome>(p): string` e `cancelar`, `encerrar`, `incluirCondutor`, `incluirDFe`, todos `(p, cert, timeoutMs?) => Promise<RetornoEvento>`
  - `src/servidor.ts`: `/mdfe/cancelar`, `/mdfe/encerrar` em `rotasMDFe`

## Entregas

1. **`gerarEvento`**: `<eventoMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><infEvento Id="ID<tpEvento><chave><nSeq 2 dígitos>">` e os filhos na ordem acima, `<detEvento versaoEvento="3.00">${det}</detEvento>`. Chave sem 44 dígitos: `ErroDFe('validacao', 'Chave inválida: …')`. `nSeq` de 1 a 99 (o `Id` do ACBr tem 2 dígitos; acima disso `ErroDFe`). Documento: CNPJ da chave; com série de 910 a 969 (posições 23-25), o CPF. `dhEvento` por `dataHoraUF(dhEvento, UF da chave)`.
2. **`enviarEvento`**: `assinar(xml, 'infEvento', cert)`; `chamar({ doc: 'mdfe', url: urlServico('MDFe', autorizadorDaChave(chave), tpAmb, 'RecepcaoEvento', '3.00'), servico: 'MDFeRecepcaoEvento', acao: 'mdfeRecepcaoEvento', corpo: xmlEvento, cabecalho: cabecalhoSoap(chave.slice(0, 2)), cert, timeoutMs })`. Sem `svc`, sem `destino`, sem prefixo `soap` do MT (pendência: nenhum teste real fora de MG).
3. **`lerRetornoEvento`**: `sucesso` = `cStat` 135 ou 136; `retEventoMDFe` por regex; `xmlProc` = `<procEventoMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00">${xmlEvento}${retEventoMDFe}</procEventoMDFe>`, só com sucesso.
4. **`validarEventoMDFe`**: valida o XML assinado em `eventoMDFe_v3.00.xsd`; extrai o filho de `detEvento`, põe `xmlns` e valida no XSD da tabela `tpEvento` → arquivo (`110111` evCancMDFe, `110112` evEncMDFe, `110114` evIncCondutorMDFe, `110115` evInclusaoDFeMDFe, `110116` evPagtoOperMDFe, `110117` evConfirmaServMDFe, `110118` evAlteracaoPagtoServMDFe). `tpEvento` fora da tabela: `['Evento desconhecido: X']`. Cobre os 7 de uma vez; a 07 só testa.
5. **Pedidos** (tags por `tag()`/`grupo()`): `nProt` 15 dígitos (`protocolo`); `xJust` de 15 a 255 (`textoEvento`); `dtEnc` padrão = hoje no fuso da UF da chave (`dataHoraUF(dhEvento ?? new Date(), uf).slice(0, 10)`); `cUF` 2 e `cMun` 7 dígitos; `indEncPorTerceiro` só sai com `'1'`; `condutor.xNome` de 2 a 60 (o XSD; o ACBr diz 1) e `CPF` 11 dígitos; `infDoc` de 1 a 990, `chNFe` 44 dígitos, `xMunCarrega` e `xMunDescarga` de 2 a 60. Texto livre por `limparTexto`. Cada `cancelar`… = `enviarEvento(assinado de gerarEvento<Nome>(p), p.chave, p.tpAmb, cert, timeoutMs)`.
6. **`nSeqEvento`**: padrão 1. Quem inclui mais de um condutor, ou mais de um DF-e, informa o seguinte (2, 3…): a SEFAZ rejeita o repetido e a biblioteca não consulta. Cancelamento e encerramento são sempre 1.
7. **Rotas**: `chave58` da parte 05 em `/mdfe/cancelar` e `/mdfe/encerrar`: `mdfe.cancelar({ ...d, chave: chave58(d.chave) } as PedidoCancelamento, cert, d.timeoutMs)`, idem `encerrar`. `dhEvento` do corpo vira `Date` (o servidor já converte chaves `dh*`). A trava é a `MDFE_PRODUCAO` da 05.
8. **`index.ts`**: exporte tudo de `evento.ts`, `eventos.ts` e `validarEventoMDFe`.
9. **Ordem e prazo (real e documentação)**: o evento só vale sobre MDF-e autorizado; cancelamento só em até 24 h da autorização (prazo do MOC, não conferido aqui). Depois de `autorizar`, o `nProt` já vem no retorno, mas a base da SEFAZ pode demorar: o helper `aguardarAutorizado(chave, cert)` de `test/mdfe/apoio.ts` consulta até 5 vezes com 2 s entre elas, até `cStat` 100 (ele não entra na biblioteca).

## Testes

`test/mdfe/eventos.test.ts` (certificado `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'))`; `CHAVE = chaveDoXML(REF)`, `PROT = '135240000000001'`, `DH = new Date('2026-12-18T13:00:00Z')`):

- `gerarEvento: Id com 2 dígitos e ordem`: `<infEvento Id="ID110111${CHAVE}01"><cOrgao>`…`</cOrgao><tpAmb>2</tpAmb><CNPJ>` (da chave)`</CNPJ><chMDFe>${CHAVE}</chMDFe><dhEvento>`, depois `<tpEvento>110111</tpEvento><nSeqEvento>1</nSeqEvento><detEvento versaoEvento="3.00">`; `nSeq 3` → `…03`; `nSeq 100` → `ErroDFe`. Com chave de série `915` (dígitos 23-25) → `<CPF>` de 11 dígitos. Chave `'1'` → `/Chave inválida/`. Chave de MG: `dhEvento` `2026-12-18T10:00:00-03:00`.
- `cancelar: passa no XSD`: `<evCancMDFe><descEvento>Cancelamento</descEvento><nProt>${PROT}</nProt><xJust>`; o assinado passa em `validarEventoMDFe` (`[]`); `xJust` de 14 → `/15 a 255/`; `nProt` de 14 dígitos → `/15 dígitos/`.
- `encerrar: dtEnc, cUF, cMun`: com `cUF '31'`, `cMun '3106200'`, `dtEnc '2026-12-18'` → `<dtEnc>2026-12-18</dtEnc><cUF>31</cUF><cMun>3106200</cMun></evEncMDFe>`; com `indEncPorTerceiro '1'` → `<indEncPorTerceiro>1</indEncPorTerceiro>` antes do fechamento; sem `dtEnc` e com `dhEvento` `2026-12-19T01:30:00Z` (MG) → `<dtEnc>2026-12-18</dtEnc>`; `cMun` de 6 dígitos → `ErroDFe`; passa no XSD.
- `incluirCondutor`: `<evIncCondutorMDFe><descEvento>Inclusao Condutor</descEvento><condutor><xNome>`…`</xNome><CPF>11144477735</CPF></condutor>`; `CPF` de 10 dígitos → `ErroDFe`; `nSeqEvento 2` → `Id` termina em `02`; XSD.
- `incluirDFe`: `<evIncDFeMDFe><descEvento>Inclusao DF-e</descEvento><nProt>` … `<cMunCarrega>`, `<xMunCarrega>`, dois `<infDoc>` na ordem `cMunDescarga`, `xMunDescarga`, `chNFe`; `infDoc: []` → `ErroDFe`; `chNFe` de 43 dígitos → `ErroDFe`; XSD.
- `enviarEvento vai ao RecepcaoEvento da UF da chave`: `simularSefaz(retEventoMDFe 135)`; `pedidos[0].url === urlServico('MDFe', 'MG', '2', 'RecepcaoEvento', '3.00')` (`https://mdfe-homologacao.svrs.rs.gov.br/ws/mdferecepcaoevento/MDFeRecepcaoEvento.asmx`); `soapAction` termina em `MDFeRecepcaoEvento/mdfeRecepcaoEvento"`; o corpo tem `<soap12:Header><mdfeCabecMsg xmlns="http://www.portalfiscal.inf.br/mdfe/wsdl/MDFeRecepcaoEvento"><cUF>31</cUF><versaoDados>3.00</versaoDados>` e `<mdfeDadosMsg` com `<eventoMDFe` e `<Signature`; `sucesso: true`; `xmlProc` passa em `mdfe/procEventoMDFe_v3.00.xsd`.
- `cStat de sucesso`: 136 → `sucesso`; 134 e 573 → `sucesso: false`, `xmlProc` undefined, `xMotivo` lido.
- `rotas`: em `test/mdfe/servidor.test.ts`, `/mdfe/cancelar` e `/mdfe/encerrar` com chave de modelo 57 → 422 `modelo 58`; com `tpAmb '1'` → `MDFE_PRODUCAO`; `pedidos.length === 0`.

**Reais** (`test/mdfe/eventos.test.ts`; `MDFE_PFX`, `MDFE_PFX_SENHA`, cadastro `MDFE_*`; sempre `tpAmb '2'`, série 888; cada um grava em `saida/` e imprime `cStat`, `xMotivo` e o `xmlRetorno` se falhar):

1. `{ skip: MDFE_CONTINGENCIA !== '1' }` `real: offline transmitido depois e encerrado` (`mdfeReal(cert, 21)` com `tpEmis '2'`): `gerarAssinado`, grava o XML, `autorizar(xml)` → `autorizado` com a mesma chave (`sign` no QR Code); `aguardarAutorizado`; `encerrar` → `sucesso`.
2. `{ skip: MDFE_EMITIR !== '1' }` `real: emite, consulta e encerra` (`mdfeReal(cert, 0)`): `autorizar` → `autorizado`; `aguardarAutorizado`; `consultar` → 100; `encerrar` → `sucesso`; `consultar` → 132; grava `procMDFe` e `procEventoMDFe`.
3. `{ skip: MDFE_EMITIR !== '1' }` `real: emite e cancela` (`mdfeReal(cert, 7)`): `autorizar` → `aguardarAutorizado` → `cancelar` (`xJust` de teste) → `sucesso`; `consultar` → 101. Se a SEFAZ recusar o CT-e já usado no 2, registre e peça ao usuário outro CT-e (05, Entregas 7).
4. `{ skip: MDFE_EVENTOS !== '1' }` `real: condutor e DF-e` (`mdfeReal(cert, 14)`): emite; `incluirCondutor` (`nSeqEvento 1`) → esperado 135; `incluirDFe` com chave de NF-e fictícia é esperado recusado (documento inexistente): vira pendência, não falha. Em `finally`, encerra o MDF-e.

```bash
MDFE_EMITIR=1 node --env-file=.env --test --test-name-pattern="real: emite" test/mdfe/eventos.test.ts
MDFE_CONTINGENCIA=1 node --env-file=.env --test --test-name-pattern="real: offline" test/mdfe/eventos.test.ts
MDFE_EVENTOS=1 node --env-file=.env --test --test-name-pattern="real: condutor" test/mdfe/eventos.test.ts
```

Uma vez cada, nunca em loop. Rode o 2 e o 3 primeiro (critério de pronto); o 1 e o 4 com o usuário ciente. Todo teste que emite termina encerrando ou cancelando, em `finally`; se o encerramento falhar, o teste acrescenta a chave a `saida/mdfe-abertos.txt`, avisa o usuário e falha.

## Passos

- [ ] Escrever `test/mdfe/eventos.test.ts` (sem os reais) e os casos de rota em `test/mdfe/servidor.test.ts`; `aguardarAutorizado` em `test/mdfe/apoio.ts`.
- [ ] Rodar: falham por falta de `evento.ts`, `eventos.ts`, `validarEventoMDFe` e das rotas.
- [ ] Implementar `evento.ts`, `validarEventoMDFe`, `eventos.ts`; ver `eventos.test.ts` passar.
- [ ] Implementar as rotas; `servidor.test.ts` verde; `npm test` e `npm run typecheck` verdes.
- [ ] Escrever os reais; rodar o 2 e o 3; o 1 (offline) e o 4 com o usuário ciente. Rejeição de credenciamento do CNPJ no MDF-e: pare e pergunte.
- [ ] Registrar em `planos/mdfe/PROGRESSO.md`: parte 06 pronta, data, resultado de cada real (chaves só em `saida/`), `saida/mdfe-abertos.txt` vazio ou inexistente, desvios: `Id` com 2 dígitos como o ACBr; sucesso só 135 e 136; `xNome` do condutor de 2 a 60 (XSD); sem prefixo `soap` do MT.
- [ ] `git add src/mdfe/evento.ts src/mdfe/eventos.ts src/mdfe/xsd.ts src/mdfe/index.ts src/servidor.ts test/mdfe/apoio.ts test/mdfe/eventos.test.ts test/mdfe/servidor.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem dado real; commit `feat(mdfe): eventos, cancelamento e encerramento`.

## Fora desta parte

Pagamento da operação, confirmação de serviço e alteração de pagamento (07); rotas de condutor, DF-e e pagamento; PDF de evento (10); eventos do fisco (310112, 510620); SVC e EPEC (não existem).

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Em homologação, série 888: um MDF-e emitido, consultado (100), encerrado e consultado (132), e outro emitido, cancelado e consultado (101), só pelo código Node; os quatro eventos passam no XSD respectivo. Nenhum MDF-e de teste aberto: `saida/mdfe-abertos.txt` vazio ou inexistente.
