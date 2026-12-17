# Parte 07: contingência do CT-e

**Objetivo:** emitir o CT-e modelo 57 offline (`tpEmis` 2), em EPEC (4, com o evento 110113) e no SVC-RS/SP (7, 8), e calcular a chave de contingência do 57.

**Pré-requisito:** parte 06 pronta em `planos/cte/PROGRESSO.md`.

## Ler antes

- `planos/contingencia/PROGRESSO.md` §Desvios (1 a 4, 6) e §Pendências: o que o OS e a NF-e já decidiram
- `src/comum/xml.ts:31-39`: `contingencia(ide, uf, exige)`; o OS chama com `exige = tpEmis === '2'` (hoje `src/cte/gerar.ts:71`)
- `src/cte/qrcode.ts:18-26`: `urlQRCode`; o `sign` sai só com `chave[34] === '2'` (`:23`)
- `src/comum/util.ts:106-135`: `chaveContingencia`; o ramo do OS em `src/cte/dacte.ts:100-116` (`chaveDeContingencia`)
- `src/cte/evento.ts` (parte 01; hoje `src/cte/cancelar.ts:38-74`): `gerarEvento`, `enviarEvento`, que monta a URL com `'RecepcaoEvento'` fixo (`:65` de hoje)
- `src/nfe/epec.ts:14-61`: EPEC tirado do documento; `grupoDe` e `exigir` em `:14-19`
- Testes que esta parte copia: hoje `test/contingencia.test.ts:55-160` (OS) e `test/nfe/contingencia.test.ts:110-131` (EPEC)

## Referência no ACBr

| Onde | O quê |
|---|---|
| `ACBrCTe.pas:366-374` | `sign` = SHA-1 RSA da chave, base64, com `tpEmis` 2, 4 (`teDPEC`) e 5 |
| `ACBrCTe.pas:628-634` | chave de contingência, ramo do 67 (já portado) |
| `ACBrCTe.pas:637-662`, `:682-709` | ramo do 57: UF (2 primeiros dígitos do `cMun`, `99` no exterior) e CNPJ/CPF (zeros no exterior) do `toma4` se ele tem documento; senão da parte apontada por `toma3/toma` (0 rem, 1 exped, 2 receb, 3 dest) |
| `ACBrCTe.pas:666-671` | dígito de forma: `2` para `tpEmis` 2 **e** 4; `5` para FS-DA |
| `ACBrCTe.pas:712-733` | valor `vTPrest`; ICMS próprio só pelo `ICMS00/vICMS`; ST só pelo `ICMSOutraUF/vICMSOutraUF`; dia do `dhEmi`; DV |
| `Base\ACBrCTe.XmlWriter.pas:763-776` | `dhCont`/`xJust` só com `tpEmis` 2 e 5 |
| `ACBrCTeWebServices.pas:962-967` | autorização no SVC pela forma de emissão |
| `ACBrCTeWebServices.pas:3100-3117` | evento: UF da chave; EPEC fora da lista → `LayCTeEventoAN` (chave `RecepcaoEventoAN` do `.ini`) |
| `ACBrCTeWebServices.pas:3139-3146` | serviço `CTeRecepcaoEventoV4`, ação `cteRecepcaoEvento` |
| `Base\Servicos\ACBrCTe.EnvEvento.pas:310-359` | `evEPECCTe`: `descEvento`, `xJust`, `vICMS`, `vICMSST`, `vTPrest`, `vCarga`, `toma4`, `modal`, `UFIni`, `UFFim`, `tpCTe` fixo `0`, `dhEmi` |
| `Base\Servicos\ACBrCTe.EnvEvento.pas:361-392` | `toma4` do evento: `toma`, `UF`, CNPJ/CPF, `IE` opcional |
| Demo `Frm_ACBrCTe.pas:2956-2988` | o ACBr pede os campos à parte; o exemplo os tira do CT-e |
| XSD `evEPECCTe_v4.00.xsd:11-158` | `vICMSST` opcional; `tpCTe` só aceita `0`; `toma4` com CNPJ (zeros no exterior) ou CPF |
| XSD `cteTiposBasico_v4.00.xsd:2896-2919` | `tpEmis` do 57: 1, 2, 3, 4 ("em desativação"), 7, 8 |

`.ini` (`CTe_<UF da chave>`, chave `RecepcaoEventoAN_4.00`): em SP homologação, `https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx` (`data/ACBrCTeServicos.ini:393`), diferente do `RecepcaoEvento_4.00` (`:405`). As seções `CTe_SVC-*` não têm `RecepcaoEventoAN`.

## Interfaces

- Consome: `autorizar`, `gerarAssinado` (`src/cte/autorizar.ts`, parte 06); `consultar(chave, tpAmb, cert, svc?)`, `cancelar(pedido, cert)`, `statusServico(uf, tpAmb, cert, autorizador?)`; `gerarEvento(chave, tpAmb, tpEvento, nSeq, det, dhEvento?)`, `enviarEvento(xml, chave, tpAmb, cert, timeoutMs?, svc?)`, `RetornoEvento` (`src/cte/evento.ts`); `chaveContingencia` (`src/comum/util.ts`); `referencia()`, `cteReal(cert, deslocamento)` (`test/cte/apoio.ts`).
- Produz:
  - `src/cte/evento.ts`: `enviarEvento(xml, chave, tpAmb, cert, timeoutMs?, svc = false, servico: 'RecepcaoEvento' | 'RecepcaoEventoAN' = 'RecepcaoEvento')`. Só acrescenta o 7º parâmetro; quem chama hoje não muda.
  - `src/cte/epec.ts`: `interface OpcoesEPEC { xJust: string; dhEvento?: Date; timeoutMs?: number }`, `gerarEPEC(xmlCTe: string, opcoes: OpcoesEPEC): string` (sem assinatura), `enviarEPEC(xmlCTe: string, cert: Certificado, opcoes: OpcoesEPEC): Promise<RetornoEvento>`
  - `src/cte/contingencia.ts`: `chaveContingenciaCTe(xml: string): string` (36 dígitos), para o DACTE do 57 (parte 13)

## Entregas

1. **`sign` com `tpEmis` 2 e 4** em `urlQRCode` (`src/cte/qrcode.ts:23`). A mensagem de erro sem certificado passa a dizer "contingência (tpEmis 2 ou 4)". O OS não muda: o XSD dele não aceita 4.
2. **`dhCont`/`xJust` do 57 só com `tpEmis` 2**: `contingencia(ide, uf, ide.tpEmis === '2')`, a regra do OS. O ACBr gera também com 5 (fora do XSD do 57); com 7 e 8 a SEFAZ rejeita com 586 (`planos/contingencia/PROGRESSO.md` §Desvios 1); com 4 o ACBr não gera. Se a parte 03 usou outra regra, corrija em `src/cte/gerar.ts` e registre.
3. **`enviarEvento`** com o parâmetro `servico` acima, repassado a `urlServico('CTe', uf, tpAmb, servico)`.
4. **`gerarEPEC(xmlCTe, opcoes)`**, campos tirados do XML (como o `src/nfe/epec.ts`), na ordem do XSD:
   - chave com `tpEmis` ≠ 4 → `ErroDFe('validacao', 'EPEC só para CT-e com tpEmis 4; …')`; `tpCTe` ≠ `0` → `ErroDFe('validacao')` (o XSD só aceita 0; o ACBr escreve `0` sem olhar);
   - `descEvento` `EPEC`; `xJust` de `opcoes`, limpa, 15 a 255 caracteres, senão `ErroDFe`;
   - `vICMS`: `vICMS` de `ICMS00`, `ICMS20` ou `ICMS90`, `vICMSOutraUF` de `ICMSOutraUF`, senão `0.00`;
   - `vICMSST`: `vICMSSTRet` de `ICMS60`, senão `0.00`. Sai sempre, como no ACBr (`EnvEvento.pas:323`);
   - `vTPrest` de `vPrest`; `vCarga` de `infCarga`, `0.00` sem ele (dutoviário);
   - `toma4`: `toma` = `toma3/toma` ou `4`; `UF`, CNPJ ou CPF e `IE` da parte que o `toma3` aponta (`enderReme`, `enderExped`, `enderReceb`, `enderDest`) ou do `toma4` (`enderToma`). Sem CNPJ nem CPF: `<CNPJ>00000000000000</CNPJ>`. Sem IE: omitida. Parte apontada ausente no XML → `ErroDFe`;
   - `modal`, `UFIni`, `UFFim` e `dhEmi` como estão no `ide`; `tpCTe` `0`;
   - `gerarEvento(chave, tpAmb, '110113', 1, '<evEPECCTe>…</evEPECCTe>', opcoes.dhEvento)`. Texto livre passa por `limparTexto` + `esc`.
5. **`enviarEPEC`** = `enviarEvento(gerarEPEC(…), chave, tpAmb, cert, opcoes.timeoutMs, false, 'RecepcaoEventoAN')`. Com sucesso, quem chama transmite depois o mesmo XML com `autorizar(xmlCTe, …)`, que vai à UF (o `tpEmis` 4 não é SVC).
6. **`chaveContingenciaCTe(xml)`**: aceita `CTe` ou `cteProc`; tomador pelas regras da tabela (`ACBrCTe.pas:637-709`), `tpEmis` `'2'` para 2 e 4, valor `vTPrest`, `icms` = `ICMS00/vICMS` ≠ 0, `st` = `ICMSOutraUF/vICMSOutraUF` ≠ 0, dia do `dhEmi`, e `chaveContingencia(…)`. `tpEmis` fora de 2 e 4 → `ErroDFe('validacao')` (o ACBr põe `0`, que ele mesmo chama de erro). Se a parte 13 já existir, troque o cálculo do DACTE do 57 por esta função; senão a 13 a usa.
7. **`schemas/cte/evEPECCTe_v4.00.xsd`**: cópia sem alteração de `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\`.
8. **`src/cte/index.ts`**: exporte `gerarEPEC`, `enviarEPEC`, `chaveContingenciaCTe` e o tipo `OpcoesEPEC`. O `acbrjs/cteos` não exporta nada daqui.
9. **Desvios** em `planos/cte/PROGRESSO.md`: EPEC tirado do XML do CT-e; `tpCTe` ≠ 0 recusado; `tpEmis` fora de 2/4 recusado na chave de contingência; `dhCont`/`xJust` só no 2.

## Testes

`test/cte/contingencia.test.ts`, certificado `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'))`, `DH_CONT = new Date('2026-12-10T13:00:00Z')`, `XJUST = 'SEFAZ autorizadora fora do ar'`; `cteEm(tpEmis)` parte de `referencia()` (já passa no XSD) e põe `dhCont`/`xJust` só no 2:

- `tpEmis 2, 4, 7 e 8 passam no XSD; dhCont e xJust só no 2`: chave com o `tpEmis` na 35ª posição; no 2, `</toma4><dhCont>2026-12-10T10:00:00-03:00</dhCont><xJust>SEFAZ autorizadora fora do ar</xJust>`; nos outros, sem `dhCont`; `validarCTe` devolve `[]` nos quatro. Com `dhCont` no 4 ou no 8 → erro `/não podem ser informados com tpEmis/`.
- `QR Code com sign no 2 e no 4`: o `sign` do `infCTeSupl` verifica com `verify('sha1', chave, chave pública)`; no 8, sem `sign=`; `urlQRCode(chave do 4, '2')` sem `cert` → `/precisa do certificado/`.
- `autorizar vai ao SVC do tpEmis; 2 e 4 vão à UF`: com `simularSefaz`, os pedidos de 8, 7, 2 e 4 vão a `urlServico('CTe', X, '2', 'CTeRecepcaoSinc')` com X = `SVC-SP`, `SVC-RS`, `SP`, `SP`; `consultar(chave do 8, '2', CERT, true)` vai a `SVC-SP`/`CTeConsultaProtocolo`; `cancelar({ …, svc: true })` do 8 vai a `SVC-SP`/`RecepcaoEvento`; `consultar(chave do 2, '2', CERT, true)` rejeita `/não é de emissão em SVC/`.
- `chaveContingenciaCTe: toma4, toma3, exterior e EPEC`: offline da referência → igual a `chaveContingencia({ uf: '31', tpEmis: '2', cnpjCpf: <CNPJ do toma4 da referência>, valor: 100, icms: false, st: false, dia: 12 })` (ICMS90 não acende o ICMS próprio); com `toma3` destinatário, UF e documento do `dest`; com o `dest` em `UF 'EX'`, começa por `992` e leva 14 zeros no documento; com `tpEmis` 4, o 3º dígito é `2`; com `tpEmis` 1 → `ErroDFe`.
- `EPEC: evento 110113 tirado do CT-e, no XSD`: `gerarEPEC(xml do 4, { xJust: XJUST, dhEvento: DH_CONT })` tem `<infEvento Id="ID110113${chave}001"><cOrgao>35</cOrgao>`, `<vICMS>7.00</vICMS><vICMSST>0.00</vICMSST><vTPrest>100.00</vTPrest><vCarga>5000.00</vCarga><toma4><toma>4</toma><UF>MG</UF>`, `<modal>01</modal><UFIni>MG</UFIni><UFFim>BA</UFFim><tpCTe>0</tpCTe>`; o evento assinado passa em `cte/eventoCTe_v4.00.xsd` e o `evEPECCTe` com namespace em `cte/evEPECCTe_v4.00.xsd`.
- `EPEC recusa`: chave com `tpEmis` 2 → `/só para CT-e com tpEmis 4/`; `xJust` `'curta'` → `/15 a 255/`; CT-e 4 com `tpCTe '1'` → `ErroDFe`.
- `enviarEPEC vai ao RecepcaoEventoAN da UF da chave`: `simularSefaz(retEventoCTe 135)` → `pedidos[0].url` é a URL de SP homologação acima; `soapAction` termina em `CTeRecepcaoEventoV4/cteRecepcaoEvento"`; `sucesso: true` e `xmlProc` em `cte/procEventoCTe_v4.00.xsd`.

**Reais**, `{ skip: process.env.CTE_CONTINGENCIA !== '1' }`, com `CTE_PFX`, `CTE_PFX_SENHA` e o cadastro `CTE_UF`/`CTE_IE`/`CTE_CMUN`/`CTE_XMUN`. Cada um cria um CT-e: afirme `tpAmb === '2'` e `serie === 888` antes de gerar, imprima `cStat`, `xMotivo`, `nProt` e o `xmlRetorno` se falhar, e grave o `cteProc`/`procEventoCTe` em `saida/`:

- `real: CT-e offline transmitido depois à UF` (`cteReal(cert, 0)`, `tpEmis 2`) → afirma `autorizado`.
- `real: CT-e no SVC-SP` (`deslocamento 7`): status do `SVC-SP` impresso; afirma só `cStat > 0` (114 = SVC desativado para a UF).
- `real: EPEC e o CT-e transmitido depois` (`deslocamento 14`, `tpEmis 4`): `enviarEPEC`; com sucesso, `autorizar(xml)`. Afirma `cStat > 0` no evento.

```bash
CTE_CONTINGENCIA=1 node --env-file=.env --test --test-name-pattern=real test/cte/contingencia.test.ts
```

Uma execução, nunca em loop. Falha externa (offline vazio como no OS, SVC 114, EPEC em desativação): a parte fecha com o envio simulado e a pendência em `PROGRESSO.md`, com `cStat`/`xMotivo`. Rejeição de credenciamento: pare e pergunte.

## Passos

- [ ] Copiar `evEPECCTe_v4.00.xsd` para `schemas/cte/`.
- [ ] Escrever `test/cte/contingencia.test.ts` sem os reais.
- [ ] `node --test test/cte/contingencia.test.ts`: falham por falta de `epec.ts`, `contingencia.ts` e do `sign` no 4.
- [ ] `sign` no 4 em `qrcode.ts`; conferir a regra de `dhCont` no `gerar.ts`.
- [ ] Parâmetro `servico` em `enviarEvento`; `src/cte/epec.ts`.
- [ ] `src/cte/contingencia.ts`; ligar no DACTE do 57 se a parte 13 já estiver pronta.
- [ ] Rodar `test/cte/contingencia.test.ts` e ver passar; `npm test` inteiro verde (os testes de contingência do OS inclusive).
- [ ] `npm run typecheck`.
- [ ] Escrever os reais e rodá-los uma vez, com o usuário ciente.
- [ ] Registrar em `planos/cte/PROGRESSO.md`: parte 07, resultado de cada real (chaves e protocolos só em `saida/`, regra 15), pendências e os desvios de Entregas 9.
- [ ] `git add schemas/cte/evEPECCTe_v4.00.xsd src/cte/qrcode.ts src/cte/gerar.ts src/cte/evento.ts src/cte/epec.ts src/cte/contingencia.ts src/cte/index.ts test/cte/contingencia.test.ts planos/cte/PROGRESSO.md` (mais `src/cte/dacte.ts` se ligado); `git diff --cached` sem dado real; commit `feat(cte): contingencia offline, EPEC e SVC do modelo 57`.

## Fora desta parte

FS-DA (`tpEmis` 5) e Regime Especial NFF (3); DACTE de contingência e de EPEC (parte 13); SVC e EPEC do Simplificado (parte 11 herda o `sign` e o SVC pela chave); rotas HTTP de EPEC.

## Critério de pronto

`npm test` e `npm run typecheck` verdes, contrato do OS verde. Os três reais rodados uma vez, com resultado ou pendência registrados em `PROGRESSO.md`.
