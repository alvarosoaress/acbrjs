# Parte 05: autorizar o MDF-e

**Objetivo:** assinar, pôr o QR Code e enviar o MDF-e ao `MDFeRecepcaoSinc`, devolver o `mdfeProc`; status, consulta, avisos, contingência offline e as rotas HTTP `/mdfe/status`, `/mdfe/autorizar` e `/mdfe/consultar`.

**Pré-requisito:** partes 01 a 04 prontas em `planos/mdfe/PROGRESSO.md` (`Modelo 'MDFe'`, `Doc 'mdfe'`, `Chamada.cabecalho?`, `gerarMDFe`, `validarMDFe`, `test/mdfe/apoio.ts`). A parte 01 só entrega o parâmetro `Chamada.cabecalho` (conteúdo interno do header, sem helper); o `<cUF>` entra em **todo** serviço, como no ACBr (`ACBrDFeWebService.pas:593-595`).

## Ler antes

- `planos/mdfe/00-visao-geral.md`: §Transporte, §QR Code e contingência, §API HTTP, §Testes reais, §Interfaces entre partes
- `src/cte/autorizar.ts:48-109`: `autorizar`, `exigirModelo57` (`:79`), `gerarAssinado` (`:86`), `lerRetorno` (`:91`)
- `src/cte/qrcode.ts:9-41`; `src/cte/status.ts:17-47`; `src/cte/consultar.ts:18-46`; `src/cte/avisos.ts:7-30`
- `src/comum/soap.ts:13-28` (`Chamada`); `src/comum/servicos.ts:82-90` (`lerChave`, `urlServico`)
- `src/servidor.ts:21-33` (`chave57`, `rotas57`), `:68-69` (`rota`, `modelo57`), `:94-99` (tpAmb e trava)
- Testes a imitar: `test/cte/autorizar.test.ts:14-36` (retorno simulado) e `:169-170` (grava em `saida/`); `test/cte/servidor.test.ts:10-23`; `simularSefaz` em `test/nfe/apoio.ts:33-56`; `cteReal` em `test/cte/apoio.ts:147-189`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrMDFe\ACBrMDFeWebServices.pas`:

| Linhas | O quê |
|---|---|
| 534, 577 | header `mdfeCabecMsg` e corpo `mdfeDadosMsg`; `<versaoDados>` = 3.00; `<cUF>` em `ACBrDFeWebService.pas:351` |
| 614-632 | status: serviço `MDFeStatusServico`, ação `mdfeStatusServicoMDF`; corpo **sem `cUF`** (`TConsStatServ.Create(..., False)`, e o XSD só tem `tpAmb` e `xServ`) |
| 639, 661 | resultado `mdfeStatusServicoMDFResult`; sucesso = 107 |
| 812-817 | autorização: serviço `MDFeRecepcaoSinc`, ação `mdfeRecepcao` |
| 831-845 | um MDF-e só; envia de `<MDFe` a `</MDFe>` (some a declaração XML), gzip + base64 |
| 860-862 | limite **2048 KB** no base64 (não 500, como o CT-e) |
| 875, 914-915 | resultado `mdfeRecepcaoResult`; autorizado = `retMDFe/cStat` 100 **e** `protMDFe/cStat` processado |
| 945-950 | `mdfeProc` = MDF-e assinado + `protMDFe` como veio |
| 1658-1676, 1746 | consulta: `MDFeConsulta`, `mdfeConsultaMDF`, `consSitMDFe` (`tpAmb`, `xServ` CONSULTAR, `chMDFe`); `<cUF>` do header vem da chave (`:1638`, `:1680`) |
| 1900-1903 | consulta com sucesso: 100, 110, 150, 301, 302 (`ACBrMDFe.pas:335-342`), cancelado 101, 151, 155 (`:344-350`) ou **132** (encerrado) |

- `ACBrMDFe.pas:282-309`: QR Code `URL-QRCode` + `chMDFe=<chave>&tpAmb=<n>`; o `sign` só com `tpEmis` 2 (`CalcHash(chave, SHA1, base64, True)`). Writer: `XmlWriter.pas:331-335` (`infMDFeSupl/qrCodMDFe` em CDATA).
- `Base\ACBrMDFe.ValidarRegrasdeNegocio.pas`: regras ativas 226 (`:247`), 247 (`:263`), 458 (`:277`), 540 (`:287`), 541 (`:294`), 638 (`:302`), 639 (`:309`), 666 (`:316`), 897 (`:323`, usa `ACBrDFeUtil.pas:978-998`). A 227 está comentada; a 252 compara com a configuração do componente.
- `.ini` (`data/ACBrMDFeServicos.ini`): `MDFeRecepcaoSinc_3.00` (SVRS: P `:181`, H `:201`), `URL-QRCode` (`:182`, `:202`).

## Interfaces

- Consome: `MDFe`, `gerarMDFe` (02-04), `validarMDFe` (01); `assinar(xml, 'infMDFe', cert)`, `assinarTexto`, `chamar`, `urlServico('MDFe', …, '3.00')`, `lerChave`, `autorizadorDaChave`, `lerTag`, `codigoDaUF`, `validadores`.
- Produz:
  - `src/mdfe/soap.ts` (o `cabecalho.ts` é da parte 02): `cabecalhoSoap(cUF: string | number): string` = `<cUF>NN</cUF><versaoDados>3.00</versaoDados>`, o `Chamada.cabecalho` de todo serviço. As partes 06 e 08 importam daqui.
  - `src/mdfe/qrcode.ts`: `chaveDoXML(xml)` (`Id="MDFe<44>"`), `urlQRCode(chave, tpAmb, cert?)`, `adicionarQRCode(xmlAssinado, cert?)`
  - `src/mdfe/status.ts`: `Status` (igual ao do CT-e), `statusServico(uf: UF, tpAmb, cert): Promise<Status>`
  - `src/mdfe/autorizar.ts`: `ConfigEnvio`, `Autorizacao` (campos do CT-e; `xmlProc` = `mdfeProc`), `autorizar(mdfe: MDFe | string, cfg)`, `gerarAssinado(mdfe, cert)`, `lerRetorno(xmlRetorno, xmlAssinado, avisos?)`
  - `src/mdfe/consultar.ts`: `Consulta { cStat; xMotivo; nProt?; protMDFe?; eventos: string[]; xml }`, `consultar(chave, tpAmb, cert)`, `lerConsulta(xml)`
  - `src/mdfe/avisos.ts`: `verificar(mdfe: MDFe): string[]`
  - `test/mdfe/apoio.ts`: `mdfeReal(cert: { certPEM: string }, deslocamento = 0, pasta?: URL): MDFe` (`pasta` vai para `cteDoEmitente`) e `cteDoEmitente(cnpj, indice = 0, pasta = new URL('../../saida/', import.meta.url))`
  - `src/servidor.ts`: `rotasMDFe` com `/mdfe/status`, `/mdfe/autorizar`, `/mdfe/consultar` (a 06 acrescenta `/cancelar` e `/encerrar` no mesmo mapa)

## Entregas

1. **`qrcode.ts`**: como o do CT-e, com `lerChave('MDFe', ufDoCodigo(Number(chave.slice(0, 2))), tpAmb, 'URL-QRCode')`, parâmetros `chMDFe=…&tpAmb=…` e `sign` **só com `chave[34] === '2'`** (sem `cert`: `ErroDFe('validacao')`). `adicionarQRCode` insere `<infMDFeSupl><qrCodMDFe><![CDATA[…]]></qrCodMDFe></infMDFeSupl>` antes de `<Signature`.
2. **`statusServico`**: corpo `<consStatServMDFe xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><tpAmb/><xServ>STATUS</xServ></consStatServMDFe>`, sem `cUF`; `servico: 'MDFeStatusServico'`, `acao: 'mdfeStatusServicoMDF'`, URL `MDFeStatusServico`, `cabecalho: cabecalhoSoap(codigoDaUF(uf))`.
3. **`autorizar`**: ordem do CT-e. String: recuse com `ErroDFe('validacao')`, antes de enviar, a que (depois de `trimStart` e de uma declaração opcional) não começa por `<MDFe ` ou cuja chave não tem `58` nas posições 21-22 (barra CT-e e NF-e). Envie o trecho `<MDFe …>…</MDFe>` do texto recebido, nada regerado. `servico: 'MDFeRecepcaoSinc'`, `acao: 'mdfeRecepcao'`, URL `urlServico('MDFe', autorizadorDaChave(chave), tpAmb, 'MDFeRecepcaoSinc', '3.00')`, `cabecalho: cabecalhoSoap(chave.slice(0, 2))`, gzip + base64, limite 2048 × 1024. Sem SVC e sem EPEC.
4. **`lerRetorno`**: recorte o `protMDFe` primeiro. `autorizado` = `retMDFe/cStat` (fora do protocolo) 100 e `protMDFe/cStat` 100. O ACBr aceita também 110, 150, 301, 302 (herança do CT-e; denegação não existe no MDF-e): aqui viram `autorizado: false`, desvio a registrar. `cStat` devolvido: o do protocolo, senão o do lote. `xmlProc` = `<mdfeProc xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00">{xmlAssinado}{protMDFe}</mdfeProc>`.
5. **`consultar`**: `consSitMDFe` 3.00, `servico: 'MDFeConsulta'`, `acao: 'mdfeConsultaMDF'`, URL `MDFeConsultaProtocolo` da UF da chave, `cabecalhoSoap(chave.slice(0, 2))`. Chave sem 44 dígitos: `ErroDFe('validacao', 'Chave inválida: …')`. `lerConsulta`: `cStat` 100 autorizado, 101 cancelado, 132 encerrado; `protMDFe` e `eventos` (`procEventoMDFe`) por regex, como no CT-e.
6. **`verificar`** (**decisão: avisos, não erro**). O `Enviar` do ACBr não chama `ValidarRegrasdeNegocios`; ela só roda se o aplicativo a pedir (`ACBrMDFeManifestos.pas:883`), e o CT-e do projeto já trata o mesmo caso como aviso. Avisos com o texto `'<regra>: <motivo>'`: 226 (`cMun` do emitente não começa pelo `cUF`), 247 (UF do emitente diverge da UF de `cUF`), 458 (`tpTransp` informado com `tpEmit` 2, modal rodoviário e proprietário do veículo ausente ou igual ao emitente), 540 e 541 (`tpEmit` 3 com `infCTe` no 1º município; UF inicial diferente da final ou `EX`), 638 (`tpEmit` 1 com `infNFe` no 1º município), 639 (`tpEmit` 2 com `infCTe`), 666 (`dhEmi` antes de 2012), 897 (`cMDF` informado e igual a `nMDF` ou a um código inválido de `ACBrDFeUtil.pas:980-988`, 8 dígitos). Não portadas: 227 (comentada no ACBr) e 252 (compara com a configuração; o ambiente aqui vem do próprio documento). Mais os validadores de `comum/validadores.ts`: CNPJ/CPF do emitente, `autXML`, `infRespTec` e do proprietário; `cMun` do emitente, de `infMunCarrega` e de `infMunDescarga`; chaves de `infCTe`/`infNFe`. `autorizar(objeto)` devolve esses avisos; com string, `[]`. Nomes dos campos: os do `model.ts` da parte 02.
7. **`mdfeReal`** (`test/mdfe/apoio.ts`): parta de `referencia()` (o demo `AlimentarMDFe`, `Frm_ACBrMDFe.pas:447-779`) e ponha: `tpAmb '2'`, `serie 888`, `nMDF` = `((Math.floor(Date.now() / 1000) + deslocamento) % 999_999_999) + 1`, `tpEmit '1'`, `tpEmis '1'`, `modal '1'`, `dhEmi: new Date()`, emitente = `titular(cert)` + `MDFE_IE`, endereço `MDFE_CMUN`/`MDFE_XMUN`/`MDFE_UF` (padrão MG), `UFIni = UFFim = MDFE_UF`; `rodo` com `RNTRC` = `MDFE_RNTRC`, placa `MDFE_PLACA`, um condutor com CPF `11144477735`; municípios de carga e descarga e `infCTe/chCTe` tirados do `cteProc` de `cteDoEmitente`. Sem recuo para `CTE_*` ou `NFE_*`.
   - `cteDoEmitente(cnpj, indice = 0, pasta = new URL('../../saida/', import.meta.url))`: lê `saida/`, filtra `^\d{44}-procCTe\.xml$`, modelo `57` e `tpAmb 2` na chave/XML, `chave.slice(6, 20) === cnpj`, ordena por nome e devolve `{ chave, cMunIni, xMunIni, UFIni, cMunFim, xMunFim, UFFim }` de `lista[indice % lista.length]`, ou `undefined` sem nenhum. `mdfeReal` usa `indice = deslocamento > 0 ? 1 : 0`.
   - Sem CT-e em `saida/`: `mdfeReal` lança `ErroDFe('validacao', 'Nenhum cteProc do emitente em saida/; emita um CT-e 57 (CTE_EMITIR=1)')`; o teste real chama `cteDoEmitente` antes e faz `t.skip(...)` com esse texto. Quem roda a emissão de CT-e é o usuário, nunca esta parte.
8. **Rotas**: `import * as mdfe from './mdfe/index.ts'`; `chave58` (igual a `chave57`, mensagem `'A rota /mdfe/… só aceita chave de modelo 58; esta é de modelo NN'`); `rotasMDFe`: `/mdfe/status` → `mdfe.statusServico(d.uf, d.tpAmb, cert)`; `/mdfe/autorizar` → `mdfe.autorizar(d.mdfe, { cert, validarXSD: d.validarXSD, timeoutMs: d.timeoutMs })`; `/mdfe/consultar` → `mdfe.consultar(chave58(d.chave), d.tpAmb, cert)`. Registre em `rota`/`modelo`: o tpAmb sai de `dados.cte ?? dados.mdfe` (string: `lerTag`; objeto: `.ide.tpAmb`) e a trava é `MDFE_PRODUCAO` nas rotas `/mdfe/*`; as travas `CTE_PRODUCAO` e `CTEOS_PRODUCAO` não mudam nem liberam esta.
9. **`src/mdfe/index.ts`**: exporte tudo acima e os tipos `ConfigEnvio`, `Autorizacao`, `Status`, `Consulta`.

## Testes

`test/mdfe/autorizar.test.ts` (certificado `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'))`; `retMDFe` montado como `retorno()` do CT-e, com `protMDFe`, `nProt '135240000000001'` e `digVal` do XML):

- `gerarAssinado: Signature e infMDFeSupl no lugar, válido no XSD`: `<infMDFeSupl><qrCodMDFe><![CDATA[https://dfe-portal.svrs.rs.gov.br/mdfe/qrCode?chMDFe=<chave>&tpAmb=2]]></qrCodMDFe></infMDFeSupl><Signature`; `validarMDFe` devolve `[]`.
- `retorno autorizado monta o mdfeProc`: `autorizado: true`, `nProt` `'135240000000001'`, `xmlProc` começa com `<mdfeProc xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00">${xml}<protMDFe` e passa em `mdfe/procMDFe_v3.00.xsd`.
- `rejeição no protocolo e sem protocolo`: `protMDFe` 539 → `[false, 539, xMotivo, undefined]`; só `retMDFe` 215 → `cStat 215`, `nProt` undefined; `protMDFe` 110 → `autorizado: false`.
- `envia ao MDFeRecepcaoSinc com header`: `simularSefaz`; `pedidos[0].url === urlServico('MDFe', 'MG', '2', 'MDFeRecepcaoSinc', '3.00')`; `soapAction` termina em `MDFeRecepcaoSinc/mdfeRecepcao"`; o corpo traz `<soap12:Header><mdfeCabecMsg xmlns="http://www.portalfiscal.inf.br/mdfe/wsdl/MDFeRecepcaoSinc"><cUF>31</cUF><versaoDados>3.00</versaoDados></mdfeCabecMsg>` e `<mdfeDadosMsg`; o conteúdo, após `gunzipSync`, é o `xmlAssinado`.
- `XML assinado reenviado: mesma chave, nada regerado`: `x = gerarAssinado(referencia(), CERT)`; duas chamadas com retorno 999 → `r.xmlAssinado === x`, corpos iguais, `cMDF` igual, `avisos` `[]`.
- `recusa o que não é MDF-e 58`: raiz `<CTe `, e `Id` com `57` em 21-22 → `ErroDFe` `validacao`, `pedidos.length === 0`; declaração `<?xml …?>` antes de `<MDFe ` passa e é cortada do corpo enviado.
- `limite de 2048 KB`: `xmlAssinado` com `infAdic` de 3 MB aleatório (base64 passa do limite) → `ErroDFe` `/2097152/`.
- `statusServico`: `retConsStatServMDFe` 107 → `emOperacao: true`; corpo sem `<cUF>` no `consStatServMDFe` e com `<cUF>31</cUF>` no header; URL `urlServico('MDFe', 'MG', '2', 'MDFeStatusServico', '3.00')`.
- `consultar`: retorno com `cStat 100`, `protMDFe` e dois `procEventoMDFe` → `nProt`, `eventos.length === 2`; `cStat 132` lido; URL `MDFeConsultaProtocolo`; `consultar('123', …)` → `/Chave inválida/`.
- `urlQRCode no tpEmis 2`: o `sign` do `infMDFeSupl` verifica com `verify('sha1', Buffer.from(chave), certPEM, base64)`; sem `cert` → `/precisa do certificado/`; com `tpEmis 1`, sem `sign=`.
- `contingência: assinar offline e transmitir depois`: `gerarAssinado` com `ide.tpEmis '2'` passa no XSD e a 35ª posição da chave é `2`; `autorizar(x)` com retorno simulado mantém a chave.
- `verificar`: `emit` com CNPJ `11222333000182` → `'emit/CNPJ inválido: 11222333000182'`; `tpEmit '1'` com `infNFe` → texto com `638`; `tpEmit '3'` com UFs diferentes → `541`; `referencia()` → `[]`.

`test/mdfe/servidor.test.ts` (molde de `test/cte/servidor.test.ts`; chave de teste com modelo no 21-22): `/mdfe/* usa a trava MDFE_PRODUCAO` (nem `CTE_PRODUCAO` nem `CTEOS_PRODUCAO` liberam; com `MDFE_PRODUCAO=1`, chave `'123'` → 422 `Chave inválida`, `pedidos.length === 0`); `/mdfe/autorizar` com XML de `tpAmb 1` em `mdfe` → bloqueado; `/mdfe/consultar recusa chave de modelo 57` (422, `modelo 58`); `/mdfe/status` chega a `MDFeStatusServico` (retorno 107 → JSON `cStat: 107`).

**Reais** (em `autorizar.test.ts`, certificado de `MDFE_PFX` e `MDFE_PFX_SENHA`):

- `{ skip: !process.env.MDFE_PFX }` `real: status`: `statusServico(MDFE_UF ?? 'MG', '2', cert)` → `cStat 107`.
- `mdfeReal gera MDF-e válido no XSD` (sem rede): com um `cteProc` fictício (chave do emitente do certificado de teste) gravado num diretório temporário, `validarMDFe(gerarAssinado(mdfeReal(CERT, 0, pastaTemp), CERT))` devolve `[]`, `tpAmb '2'` e `serie 888`.

```bash
node --env-file=.env --test --test-name-pattern="real: status" test/mdfe/autorizar.test.ts
```

**Esta parte não emite MDF-e real.** Sem evento, ele ficaria aberto entre as sessões e bloquearia a placa e a UF de descarga. A emissão real, normal e offline, é feita na parte 06, que encerra ou cancela na mesma rodada.

## Passos

- [ ] Escrever `test/mdfe/autorizar.test.ts` e `test/mdfe/servidor.test.ts` (sem os reais).
- [ ] Rodar os dois: falham por falta de `src/mdfe/autorizar.ts`, `qrcode.ts`, `status.ts`, `consultar.ts` e das rotas.
- [ ] Implementar `soap.ts`, `qrcode.ts`, `status.ts`, `consultar.ts`, `avisos.ts`, `autorizar.ts`; exportar em `index.ts`; rodar `autorizar.test.ts` e ver passar.
- [ ] Implementar as rotas; ver `servidor.test.ts` passar; `npm test` inteiro verde (OS, 57, NF-e, BP-e e NFS-e inclusive).
- [ ] `npm run typecheck`.
- [ ] Escrever `mdfeReal`, `cteDoEmitente`, o teste sem rede do `mdfeReal` e o status real; rodar o status real uma vez.
- [ ] Registrar em `planos/mdfe/PROGRESSO.md`: parte 05, UF, data, desvios (2048 KB; só 100 autoriza; avisos no lugar de erro; 252 e 227 não portadas).
- [ ] `git add src/mdfe/soap.ts src/mdfe/qrcode.ts src/mdfe/status.ts src/mdfe/autorizar.ts src/mdfe/consultar.ts src/mdfe/avisos.ts src/mdfe/index.ts src/servidor.ts test/mdfe/apoio.ts test/mdfe/autorizar.test.ts test/mdfe/servidor.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem CNPJ, IE ou chave real; commit `feat(mdfe): autorizacao, consulta, status e rotas /mdfe/*`.

## Fora desta parte

Eventos (06 e 07); não encerrados e distribuição (08); DAMDFE (09 e 10); lote assíncrono, SVC e EPEC (não existem no escopo); comparação do `digVal`; README e `CHANGELOG` (11).

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Status 107 em homologação. `mdfeReal` gera MDF-e válido no XSD. A emissão real fica para a parte 06.
