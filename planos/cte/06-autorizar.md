# Parte 06: autorizar o CT-e

**Objetivo:** assinar, pôr o QR Code e enviar o CT-e modelo 57 ao `CTeRecepcaoSincV4`, devolver o `cteProc` e abrir as rotas HTTP `/cte/*`.

**Pré-requisito:** partes 01 a 04 prontas em `planos/cte/PROGRESSO.md`, com `validarCTe` em `src/cte/xsd.ts` validando ao menos o CT-e e o `rodo`.

## Ler antes

- `planos/cte/00-visao-geral.md` §Serviços, §API HTTP, §Foco de revisão, §Riscos (credenciamento)
- Autorização do OS, que esta parte copia: hoje `src/cte/autorizar.ts:48-101` (a parte 01 o leva para `src/cte/os/autorizar.ts`). Fluxo em `:48-75`, `gerarAssinado` em `:78-80`, `lerRetorno` em `:83-101`
- `src/cte/qrcode.ts:8-39`: `chaveDoXML`, `urlQRCode`, `adicionarQRCode` (família desde a parte 01)
- `src/comum/servicos.ts:28-34` (`autorizadorDaChave`) e `:90-101` (`urlServico` pula chave vazia em `:95`)
- `src/comum/soap.ts:82-100`: `chamar`; o `SOAPAction` é `"<ns>/<acao>"` (`:93`)
- `src/servidor.ts:10-15` (rotas) e `:58-66` (certificado e trava de produção)
- Avisos do OS: hoje `src/cte/avisos.ts:8-38`
- Testes do OS: hoje `test/autorizar.test.ts:13-53` (retorno simulado) e `test/servidor.test.ts:7-39`; `simularSefaz`/`restaurarSefaz` em `test/nfe/apoio.ts:33-56`

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrCTe\ACBrCTeWebServices.pas`:

| Linhas | O quê |
|---|---|
| 878-879 | 4.00 é sempre síncrono |
| 900-903 | `LayCTeRecepcaoSinc`, sem header SOAP |
| 962-967 | SVC-RS/SVC-SP pela forma de emissão |
| 995-996 | serviço `CTeRecepcaoSincV4`, ação `cteRecepcao` |
| 1047-1060 | um CT-e só, `<CTe>…</CTe>` em gzip + base64 |
| 1132-1134 | limite de 500 KB |
| 1159-1196 | leitura do `retCTe`: `cStat` do `protCTe`, senão o do lote; sucesso = `CstatProcessado` |
| 1209-1214 | conferência do `digVal` (não portada, como no OS) |
| 1227 | `cteProc` |

- `ACBrCTe.pas:394-401`: 100 e 150 são autorizados.
- `.ini`: `CTe_<UF>_<P|H>` / `CTeRecepcaoSinc_4.00`. `CTeRecepcaoSinc_3.00` vazio existe em várias seções (ex.: `data/ACBrCTeServicos.ini:122`, `:402`); `urlServico` não pode cair nele.
- URL em SP homologação, usada nos testes: `https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx` (`ACBrCTeServicos.ini:406`).

## Interfaces

- Consome:
  - `CTe` (`src/cte/model.ts`, parte 02); `gerarCTe(cte: CTe): string` (`src/cte/gerar.ts`, partes 03-04); `validarCTe(xml: string): Promise<string[]>` (`src/cte/xsd.ts`)
  - `chaveDoXML(xml)`, `adicionarQRCode(xml, cert?)` (`src/cte/qrcode.ts`); `statusServico`, `consultar`, `cancelar` (família, parte 01)
  - `assinar(xml, 'infCte', cert)` (`src/comum/assinar.ts`); `chamar`, `urlServico('CTe', …)`, `autorizadorDaChave`
  - `referencia()`, `REF`, `comAssinatura()` de `test/cte/apoio.ts` (parte 02/04)
- Produz:
  - `src/cte/autorizar.ts`: `interface ConfigEnvio { cert; validarXSD?; timeoutMs?; antesDeEnviar?(xmlAssinado: string): void }`, `interface Autorizacao` (mesmos campos do OS; `xmlProc` é o `cteProc`), `autorizar(cte: CTe | string, cfg: ConfigEnvio): Promise<Autorizacao>`, `gerarAssinado(cte: CTe, cert: Certificado): string`, `lerRetorno(xmlRetorno: string, xmlAssinado: string, avisos?: string[]): Autorizacao`
  - `src/cte/avisos.ts`: `verificar(cte: CTe): string[]`
  - `test/cte/apoio.ts`: `cteReal(cert: { certPEM: string }, deslocamento = 0): CTe`, usado pelas partes 07, 10 e 11
  - `src/servidor.ts`: `POST /cte/status`, `/cte/autorizar`, `/cte/consultar`, `/cte/cancelar`

Os tipos `ConfigEnvio`/`Autorizacao` são declarados de novo no 57: `src/cte/` não importa de `src/cte/os/`.

## Entregas

1. **`gerarAssinado(cte, cert)`** = `adicionarQRCode(assinar(gerarCTe(cte), 'infCte', cert), cert)`, como o do OS.
2. **`autorizar(cte, cfg)`**, na ordem do OS (`:48-75`), com estas diferenças:
   - string: recuse com `ErroDFe('validacao')`, antes de qualquer envio, o XML cuja raiz (depois de `trimStart`) não começa por `<CTe ` ou cuja chave não tem `57` nas posições 21-22. Isso barra `<CTeOS>` e `<CTeSimp>` (este vai por `autorizarSimp`, parte 11). O texto enviado é o recebido, sem regerar nada;
   - `url: urlServico('CTe', autorizadorDaChave(chave, svc), tpAmb, 'CTeRecepcaoSinc')`, `servico: 'CTeRecepcaoSincV4'`, `acao: 'cteRecepcao'`, `svc` = `tpEmis` 7 ou 8 (35ª posição), como no OS; a parte 07 testa o SVC;
   - erro de XSD: `ErroDFe('validacao', 'CT-e inválido no XSD:\n…')`;
   - gzip + base64, limite 500 × 1024 no base64.
3. **`lerRetorno`**: igual ao do OS, com `<cteProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">{xmlAssinado}{protCTe como veio}</cteProc>`.
4. **`verificar(cte)`**: os validadores de `src/comum/validadores.ts` aplicados a emit, rem, exped, receb, dest, tomador (`toma4`), `autXML`, `infRespTec` (CNPJ/CPF); `cMunEnv`, `cMunIni`, `cMunFim` e o `cMun` de cada endereço (pule `UF: 'EX'`); chaves em `infNFe`, `infCTe`, `docAnt`, `infCteSub/chCte`, `infCteComp`, `gPagAntecipado`. `indGlobalizado` `1` gera o alerta do ACBr de que a NT 2026.004 o eliminou (`XmlWriter.pas:627`). Não confere IE. Mesmos textos do OS (`'<campo> inválido: <valor>'`).
5. **`cteReal(cert, deslocamento)`** em `test/cte/apoio.ts`: `tpAmb '2'`, série 888, `nCT` do relógio (fórmula do OS), modal `01`, `tpCTe '0'`, `tpEmis '1'`; emitente = `titular(cert)`, IE `CTE_IE`, endereço em `CTE_CMUN`/`CTE_XMUN`/`CTE_UF` (padrão MG); rem e dest com o CPF de teste `11144477735` e `xNome` de homologação; tomador `toma3` remetente; `ICMS45` CST 40; IBS/CBS CST 000 com as alíquotas de teste do OS e `vTotDFe` = `vTPrest`; uma `infOutros` (`tpDoc '99'`), para a SEFAZ não procurar a NF-e; `rodo/RNTRC 'ISENTO'`. Sem recuo para `CTEOS_*` ou `NFE_*`.
6. **Rotas em `src/servidor.ts`**, num mapa à parte das do OS, com os mesmos corpos:
   - `/cte/status` → `statusServico(d.uf, d.tpAmb, cert)`; `/cte/autorizar` → `autorizar(d.cte, …)`; `/cte/consultar` → `consultar(d.chave, d.tpAmb, cert)`; `/cte/cancelar` → `cancelar(d, cert, d.timeoutMs)`.
   - Trava: tpAmb ≠ `'2'` só passa com `CTE_PRODUCAO=1`; nas rotas do OS continua `CTEOS_PRODUCAO` (parte 01). Com `d.cte` string, o tpAmb sai de `lerTag(d.cte, 'tpAmb')`.
   - `/cte/consultar` e `/cte/cancelar`: chave de 44 dígitos com modelo ≠ `57` → `ErroDFe('validacao', 'A rota /cte/… só aceita chave de modelo 57; esta é de modelo NN')` antes de chamar a função. Chave que não tem 44 dígitos segue para a função, que já responde "Chave inválida". Se a parte 01 criou um verificador de modelo para as rotas do OS, use o mesmo com `'57'`.
7. **`src/cte/index.ts`**: exporte `autorizar`, `gerarAssinado`, `lerRetorno`, `verificar` e os tipos `ConfigEnvio`, `Autorizacao`.
8. **Status e emissão reais** em homologação (testes abaixo). Rejeição de negócio: corrija o `cteReal`, anote `cStat`/`xMotivo` e o ajuste em `PROGRESSO.md`. **Rejeição de credenciamento do CNPJ para o modelo 57: pare e pergunte** (00 §Riscos).

## Testes

`test/cte/autorizar.test.ts` (certificado `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11'))`; XML assinado a partir de `referencia()`, que já passa no XSD):

- `gerarAssinado: Signature e infCTeSupl no lugar, válido no XSD`: `<infCTeSupl><qrCodCTe><![CDATA[…chCTe=<chave>&tpAmb=2]]>` logo antes de `<Signature`; `validarCTe` devolve `[]`.
- `retorno autorizado monta o cteProc, que passa no XSD`: `retCTe` com `protCTe` 100 → `autorizado: true`, `nProt '135240000000001'`, `xmlProc` começa com `<cteProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">${xml}<protCTe versao="4.00">` e passa em `cte/procCTe_v4.00.xsd`.
- `rejeição no protocolo volta como resultado`: 539 → `[false, 539, xMotivo, undefined]`.
- `rejeição sem protocolo usa o cStat do retCTe`: 215, `nProt` undefined.
- `envia ao CTeRecepcaoSincV4 da UF em gzip + base64`: com `simularSefaz`, `pedidos[0].url` é a URL de SP acima; `soapAction` termina em `CTeRecepcaoSincV4/cteRecepcao"`; o conteúdo de `<cteDadosMsg …>` passa por `gunzipSync` e volta igual ao `xmlAssinado`.
- `XML assinado reenviado: mesma chave, mesmo cCT, nada regerado` (Foco de revisão): `x = gerarAssinado(referencia(), CERT)`; duas chamadas `autorizar(x, …)` com retorno simulado 999 → `r.chave === chaveDoXML(x)`, `r.xmlAssinado === x`, `lerTag(r.xmlAssinado, 'cCT') === lerTag(x, 'cCT')`, os dois corpos enviados são iguais e `avisos` é `[]`.
- `recusa XML que não é CT-e modelo 57`: o mesmo `x` com a raiz trocada para `<CTeOS` e um com a chave do `Id` trocada para modelo 67 → `ErroDFe` com `tipo 'validacao'` e `pedidos.length === 0`.
- `verificar aponta CNPJ, município e chave`: emit com CNPJ `11222333000182` → `'emit/CNPJ inválido: 11222333000182'`; `autorizar(objeto)` devolve os mesmos `avisos`.
- **Real**, `{ skip: !process.env.CTE_PFX }`: `statusServico(CTE_UF ?? 'MG', '2', cert)` → `cStat 107`.
- **Real**, `{ skip: process.env.CTE_EMITIR !== '1' }`: `cteReal(cert)`; afirma `tpAmb === '2'` e `serie === 888`; `autorizar(cte, { cert, validarXSD: true })` → `autorizado`; `xmlProc` no XSD; grava `saida/<chave>-procCTe.xml`. Imprime `nCT`, chave, `cStat`, `xMotivo`, `nProt` e o `xmlRetorno` se falhar.

`test/cte/servidor.test.ts` (servidor em `listen(0)`, `simularSefaz` para provar que nada sai):

- `/cte/* usa a trava CTE_PRODUCAO`: `/cte/consultar` com `tpAmb '1'` → erro com `CTE_PRODUCAO`; com `CTEOS_PRODUCAO=1` continua bloqueado; com `CTE_PRODUCAO=1`, a chave `'123'` volta 422 `Chave inválida`.
- `/cte/consultar e /cte/cancelar recusam chave de modelo 67`: chave de 44 dígitos com `67` em 21-22 → 422, `tipo 'validacao'`, mensagem com `modelo 57`; `pedidos.length === 0`.
- `/cte/autorizar recusa XML de CT-e OS`: `cte` = XML com raiz `<CTeOS` → 422.
- `/cte/status chega ao CTeStatusServicoV4 da seção CTe_*`: retorno simulado com `cStat 107` → JSON com `cStat: 107`; `pedidos[0].url === urlServico('CTe', 'MG', '2', 'CTeStatusServico')`.

Rode os reais assim, uma vez e nunca em loop:

```bash
node --env-file=.env --test --test-name-pattern=status test/cte/autorizar.test.ts
CTE_EMITIR=1 node --env-file=.env --test --test-name-pattern=emite test/cte/autorizar.test.ts
```

**A emissão real cria um CT-e de verdade na base de homologação.** Guarde a chave em `saida/reservadas.txt` se outra parte for consultá-la.

## Passos

- [ ] Escrever `test/cte/autorizar.test.ts` e `test/cte/servidor.test.ts` (sem os reais).
- [ ] `node --test test/cte/autorizar.test.ts test/cte/servidor.test.ts`: falham por falta de `src/cte/autorizar.ts` e das rotas.
- [ ] Implementar `src/cte/autorizar.ts` e `src/cte/avisos.ts`.
- [ ] Rodar `test/cte/autorizar.test.ts` e ver passar.
- [ ] Implementar as rotas `/cte/*` em `src/servidor.ts`.
- [ ] Rodar `test/cte/servidor.test.ts` e ver passar; `npm test` inteiro verde (o contrato do OS e o `test/servidor.test.ts` do OS inclusive).
- [ ] `npm run typecheck`.
- [ ] Escrever `cteReal` e os dois testes reais; rodar o status real.
- [ ] Rodar a emissão real uma vez; tratar a rejeição como em Entregas 8.
- [ ] Registrar em `planos/cte/PROGRESSO.md`: parte 06 pronta, UF, data (chave e `nProt` só em `saida/`, regra 15), rejeições vistas e o que as resolveu.
- [ ] `git add src/cte/autorizar.ts src/cte/avisos.ts src/cte/index.ts src/servidor.ts test/cte/apoio.ts test/cte/autorizar.test.ts test/cte/servidor.test.ts planos/cte/PROGRESSO.md`; `git diff --cached` sem CNPJ, IE ou chave real; commit `feat(cte): autorizacao do modelo 57 e rotas /cte/*`.

## Fora desta parte

Contingência offline, EPEC e os testes de SVC (parte 07); Simplificado (parte 11); `POST /cte/dacte` (parte 13); README e `CHANGELOG` (parte 16); comparação do `digVal`.

## Critério de pronto

`npm test` e `npm run typecheck` verdes, contrato do OS verde. Status 107 e um CT-e modelo 57 autorizado em MG homologação, série 888; chave e protocolo em `saida/`, não em `PROGRESSO.md` (regra 15). Sem a emissão real, só se a SEFAZ recusar por motivo externo (00 §Critério de pronto), registrado como pendência.
