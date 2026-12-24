# acbrjs

## O que é

Biblioteca Node.js + TypeScript que **emite CT-e OS** (Conhecimento de Transporte Eletrônico para Outros Serviços, modelo 67, layout 4.00) direto na SEFAZ, sem o ACBr em Delphi, na entrada `acbrjs/cteos`. O fonte do ACBr em `<acbr>` foi a referência de comportamento: a ordem das tags, as regras de omissão e os endereços dos serviços foram portados de lá.

Cobre **autorização**, **status do serviço**, **consulta**, **cancelamento**, **carta de correção** (`cartaCorrecao`) e o **DACTE OS em PDF** (`gerarDACTE`).

Emite também o **CT-e de cargas** (modelo 57, layout 4.00, raiz `<CTe>`), portado do ACBrCTe, na entrada `acbrjs/cte`: normal, complementar e substituto, os 6 modais (rodoviário, aéreo, aquaviário, ferroviário, dutoviário, multimodal), o **CT-e Simplificado** (`<CTeSimp>`, `tpCTe` 5 e 6, sufixo `Simp`), os 14 eventos do ACBr no 4.00 (CC-e, cancelamento, EPEC, entrega, insucesso, multimodal, GTV, vinculação de pagamento, desacordo, crédito presumido e os cancelamentos), **distribuição DF-e** por NSU e por chave, **consulta de cadastro**, o **DACTE** retrato A4 e A5 (`gerarDACTE`, `leiaute: 'a5'`) e o **PDF de evento** (`gerarPDFEvento`, também do OS). Distribuição, cadastro e PDF de evento também saem de `acbrjs/cteos`.

Emite também o **MDF-e** (Manifesto Eletrônico de Documentos Fiscais, modelo 58, layout 3.00, raiz `<MDFe>`), portado do ACBrMDFe, na entrada `acbrjs/mdfe`: transportadora, carga própria e CT-e globalizado (`tpEmit` 1, 2 e 3), os 4 modais (rodoviário, aéreo, aquaviário, ferroviário), autorização (`autorizar`), status, consulta, os 7 eventos do contribuinte (cancelamento, encerramento, inclusão de condutor e de DF-e, pagamento da operação, confirmação de serviço e alteração de pagamento), **consulta de não encerrados**, **distribuição DF-e** por NSU, o **DAMDFE** retrato (`gerarDAMDFE`) e o **PDF de evento** (`gerarPDFEvento`). Fora: lote assíncrono, `tpEmis` 3 (regime especial NFF), SVC e EPEC (não existem no MDF-e), consulta por placa, cadastro de transportador e de frota, eventos do fisco, IBS/CBS (o XSD 3.00 não tem), distribuição por chave e DAMDFE paisagem.

Também emite **NF-e** (modelo 55, layout 4.00), portada do ACBrNFe, na entrada `acbrjs/nfe`: os mesmos serviços, mais **inutilização**, **manifestação do destinatário**, **importação por NSU** (`distribuicaoDFe`), o **DANFE retrato** com várias páginas (`gerarDANFE`) e o **PDF de evento** (`gerarPDFEvento`; `imprimir`: o DANFE sem evento, senão o primeiro evento da nota, como o ACBr), no leiaute da reforma tributária por padrão. Fora: NFC-e, consulta de cadastro e os grupos de veículo, medicamento, arma, combustível, importação, exportação e ISSQN.

E emite o **BP-e TM** (Bilhete de Passagem Eletrônico de Transporte Metropolitano, modelo 63, layout 1.00), portado do ACBrBPe, na entrada `acbrjs/bpe`: autorização (`autorizarTM`), status, consulta, cancelamento e o **DABPe TM** em PDF (`gerarDABPeTM`, layout próprio). Fora: o BP-e de passagem, outros eventos, compra governamental e CSRT.

E emite a **NFS-e do Padrão Nacional** (DPS 1.01 em produção, 1.02 na produção restrita), portada do provedor `PadraoNacional` do ACBrNFSeX, na entrada `acbrjs/nfse`: emissão (`emitir`), consultas (`consultar`, `consultarDPS`, `consultarEventos`), cancelamento, substituição (DPS com `subst`), distribuição por NSU na ADN e o **DANFSe** em PDF (`gerarDANFSe`). **Só o Padrão Nacional, para sempre**: nenhum outro provedor municipal, nem camada de provedor. Grupos fora do escopo em `planos/nfse/PROGRESSO.md` §Futuras implementações.

**É a biblioteca fiscal; regra de cliente fica fora.** Cada cliente tem uma camada de regras que depende deste pacote e importa de `acbrjs`. Cada documento fiscal tem as suas camadas. Fica de fora no CT-e OS: modais além do rodoviário (`rodoOS`) e o EPEC e a FS-DA (o XSD do OS não aceita). No 57: anulação (`tpCTe` 2, saiu do 4.00), inutilização (descontinuada), FS-DA, `tpEmis` 3, GTV-e (modelo 64) e os eventos do fisco.

**Contingência** nos cinco: CT-e OS offline (`tpEmis` 2) e SVC (7, 8); CT-e 57 offline (2), EPEC (4, `enviarEPEC`) e SVC (7, 8); NF-e FS-IA (2), EPEC (4, `enviarEPEC`), FS-DA (5) e SVC (6, 7); BP-e TM offline (2); MDF-e offline (2). O `tpEmis` escolhe o servidor da autorização; `autorizar` aceita o XML já assinado, para transmitir depois a mesma chave. Plano e histórico em `planos/contingencia/`.

Estado: as 8 partes de `PLANO.md` estão prontas. O critério de pronto foi atingido em 2026-11-11: um CT-e OS foi emitido, consultado e cancelado em homologação (MG, série 888) só pelo código Node. O histórico de cada parte e os desvios do ACBr estão em `PROGRESSO.md`. A NF-e atingiu o mesmo critério em 2026-11-12, com DANFE do `nfeProc`; plano e histórico em `planos/nfe/`. O BP-e TM, em 2026-11-16, com DABPe aprovado no olho; plano e histórico em `planos/bpetm/`. A NFS-e, em 2026-12-04: emitida e cancelada na produção restrita (série 888), DANFSe aprovado no olho; plano e histórico em `planos/nfse/`. O CT-e modelo 57, em 2026-12-17: normal, Simplificado, offline, SVC e EPEC autorizados em MG homologação (série 888), eventos registrados, DACTE A4, A5 e PDF de evento aprovados no olho; plano, desvios e pendências em `planos/cte/`. Sai na 3.0.0, com o OS em `acbrjs/cteos`. O MDF-e (modelo 58), em 2026-12-24: o XML atingiu o critério (um MDF-e rodoviário emitido, consultado e encerrado, e outro emitido e cancelado, em MG homologação, série 888, só pelo código Node; `consultarNaoEncerrados` real devolveu 112 depois das emissões). DAMDFE (4 modais) e PDF de evento aprovados no olho pelo usuário em 2026-12-24. Plano, desvios e pendências em `planos/mdfe/`. Sai na 3.1.0 (`minor`).

## Stack tecnológica

Versões de `package.json`.

| Componente | Versão / detalhe |
|---|---|
| **Runtime** | Node `>=22.18`. Executa `.ts` direto (type stripping) nos testes; quem depende do pacote usa o `dist/` compilado |
| **Linguagem** | TypeScript `^7.0.2`, `strict` + `noUncheckedIndexedAccess`, só para checagem (`noEmit`) |
| **Assinatura XML-DSig** | `xml-crypto@^6.4.0`: C14N inclusivo, RSA-SHA1, digest SHA-1, `enveloped-signature` |
| **Certificado A1** | `node-forge@^1.4.3`: lê `.pfx` com cifra antiga (3DES/RC2) que o OpenSSL 3 do Node recusa |
| **Validação XSD** | `xmllint-wasm@^5.3.0`: libxml2 em WebAssembly, sem compilação nativa |
| **HTTP / mTLS** | `node:https` nativo, chave e certificado em PEM, TLS 1.2+ |
| **Compactação** | `node:zlib` (`gzipSync`) + base64 |
| **Leitura de respostas** | Expressão regular (`lerTag`). O `fast-xml-parser` do plano não foi necessário |
| **DACTE e DANFE (PDF)** | `pdfmake@^0.3` com as fontes padrão do PDF (Times/Helvetica), `qrcode` só para a matriz; Code 128 próprio. XML lido com `@xmldom/xmldom` |
| **Testes** | `node:test` + `node:assert/strict`, sem framework |

## Como rodar localmente

```bash
npm install
npm test             # node --test "test/**/*.test.ts"; testes sem rede
npm run typecheck    # tsc --noEmit
npm run build        # dist/ (JS + .d.ts), o que as camadas usam; roda sozinho no npm install
```

Mudou algo que uma camada usa? Rode `npm run build` antes de testar a camada.

Testes contra a SEFAZ real são ligados por variáveis de ambiente. Copie `.env.example` para `.env` e preencha. Detalhes em [`test/CLAUDE.md`](test/CLAUDE.md).

```bash
CTEOS_PFX=caminho/do/certificado.pfx CTEOS_PFX_SENHA=<senha> npm test   # + certificado real e status do CT-e OS em homologação
```

O MDF-e lê `MDFE_PFX`, `MDFE_PFX_SENHA` e `MDFE_UF`; a emissão real pede também `MDFE_IE`, `MDFE_CMUN`, `MDFE_XMUN`, `MDFE_RNTRC` e `MDFE_PLACA`, e liga com `MDFE_EMITIR=1`, `MDFE_EVENTOS=1`, `MDFE_CONTINGENCIA=1` e `MDFE_DISTRIBUICAO=1`. Detalhes em [`test/CLAUDE.md`](test/CLAUDE.md).

A senha do certificado de testes **não** fica no repositório. Peça ao usuário.

Cada documento lê só as próprias variáveis, sem recuo para as de outro: `CTEOS_*` (CT-e OS), `CTE_*` (CT-e modelo 57), `NFE_*` (com `NFE_PFX`/`NFE_PFX_SENHA`), `BPETM_PFX`/`BPE_*`, `NFSE_*` e `MDFE_*`. Sem a variável, o teste real é pulado.

O BP-e TM lê o próprio certificado do `.env` (`BPETM_PFX`, `BPETM_PFX_SENHA`). A emissão real pede também `BPE_IE`, `BPE_TAR`, `BPE_CMUN`, `BPE_XMUN` e `BPE_CEP`; consulta e cancelamento, `BPE_CHAVE` e `BPE_NPROT`. Detalhes em [`test/CLAUDE.md`](test/CLAUDE.md).

```bash
node --env-file=.env --test test/bpe/autorizar.test.ts   # status real do BP-e em MG homologação
```

A NFS-e lê do `.env` `NFSE_PFX`, `NFSE_PFX_SENHA` e `NFSE_IM` (alguns municípios exigem a IM). Emissão, cancelamento, consulta e distribuição reais ligam com `NFSE_EMITIR=1`, `NFSE_CANCELAR=1`, `NFSE_CHAVE` e `NFSE_DISTRIBUICAO=1`. Detalhes em [`test/CLAUDE.md`](test/CLAUDE.md).

## Publicar nova versão

O pacote é publicado como **`acbrjs`** no npm público. Pré-requisito, uma vez por máquina: `npm login` e `gh auth login` (GitHub CLI). Commits em português brasileiro. `/publicar` roda os passos abaixo com conferência e aceite.

1. `npm test` e `npm run typecheck` verdes. A primeira publicação depois do plano do MDF-e (`planos/mdfe/`) é a 3.1.0 (`minor`): só acrescenta `acbrjs/mdfe`.
2. `CHANGELOG.md`: uma seção `## [x.y.z] - AAAA-MM-DD` no topo, com `### ⚠️ Quebras` (o que fazer para migrar) antes de `### 🚀 Novidades` e `### 🐛 Correções`, como as releases do axios. Comportamento visto por quem usa, não refatoração. Commite antes do passo 3.
3. `npm version patch` — `minor` para funcionalidade nova, `major` se quebrar a API pública. Cria commit e tag.
4. `npm publish` — o `prepare` roda o build antes; só `dist/`, `schemas/`, `data/`, `CHANGELOG.md`, `LICENSE` e `README.md` vão no pacote.
5. `git push --follow-tags`.
6. Release no GitHub com a seção da versão e o link de comparação com a anterior (Git Bash):

   ```bash
   v=$(node -p "require('./package.json').version")
   ant=$(git describe --tags --abbrev=0 "v$v^")
   awk -v v="## [$v]" 'index($0, v) == 1 {on = 1; next} /^## \[/ {on = 0} on' CHANGELOG.md > /tmp/notas.md
   printf '\n**Comparação completa:** https://github.com/alvarosoaress/acbrjs/compare/%s...v%s\n' "$ant" "$v" >> /tmp/notas.md
   gh release create "v$v" --title "v$v" --notes-file /tmp/notas.md
   ```

**Versão publicada é imutável.** Nem excluindo dá para republicar o mesmo número. Publicou errado: corrija e solte a próxima versão.

## Estrutura de alto nível

| Pasta / arquivo | Responsabilidade |
|---|---|
| `src/comum/` | O que vale para qualquer documento: certificado, assinatura, montador de XML, utilitários, `ErroDFe`, SOAP, leitura do `.ini`, XSD. Não importa nada de `src/<documento>/` |
| `src/cte/` | Família CT-e (modelos 57 e 67: tipos e grupos comuns, status, consulta, eventos, QR Code, distribuição, cadastro, PDF de evento, bandas comuns do DACTE) e o modelo 57 (modelo, gerador, modais, autorização, contingência, EPEC, eventos de entrega, do emitente e do tomador, DACTE A4 e A5). `cte/index.ts` é a entrada `acbrjs/cte`. Nunca importa de `cte/os/` |
| `src/cte/simp/` | CT-e Simplificado (`<CTeSimp>`): modelo, gerador, XSD, autorização. Exportado por `acbrjs/cte` |
| `src/cte/os/` | CT-e OS: modelo, gerador, autorização, avisos, XSD, DACTE. `cte/os/index.ts` é a entrada `acbrjs/cteos`. Importa de `src/cte/` só os módulos da família |
| `src/nfe/` | NF-e: modelo, gerador, serviços, eventos, inutilização, manifestação, distribuição, avisos, DANFE. `nfe/index.ts` é a entrada `acbrjs/nfe` |
| `src/bpe/` | BP-e TM: modelo, gerador, serviços, cancelamento, DABPe. `bpe/index.ts` é a entrada `acbrjs/bpe` |
| `src/nfse/` | NFS-e Padrão Nacional: modelo, gerador da DPS, emissão, consultas, cancelamento, distribuição, DANFSe. `nfse/index.ts` é a entrada `acbrjs/nfse` |
| `src/mdfe/` | MDF-e: modelo, gerador, 4 modais, autorização, status, consulta, eventos, não encerrados, distribuição, DAMDFE, PDF de evento. `mdfe/index.ts` é a entrada `acbrjs/mdfe`. Importa só de `src/comum/` |
| `src/index.ts` | Entrada `acbrjs`: só o comum. Cada documento entra só como subcaminho (`acbrjs/cteos`, `acbrjs/nfe`…), porque os nomes dos serviços se repetem. Mapa em [`src/CLAUDE.md`](src/CLAUDE.md) |
| `dist/` | Saída do `npm run build` (`tsconfig.build.json`). Ignorado; não edite |
| `test/` | Testes `node:test`, uma pasta por documento (`cte/` com os XML de referência do 57 e a referência escrita à mão do Simplificado, `cteos/` com o XML de referência do OS, `nfe/`, `bpe/`, `nfse/`, `mdfe/` com as 4 referências escritas à mão, uma por modal) e `apoio.ts` genérico (certificado de teste, `titular`, XSD). Ver [`test/CLAUDE.md`](test/CLAUDE.md) |
| `schemas/<documento>/` | XSD oficiais, uma pasta por documento (`cte/`: 45 XSD 4.00, do 57, do Simplificado, do OS e dos eventos; `nfe/`: 51; `bpe/`: 30 XSD 1.00; `nfse/`: 10 XSD 1.01 de produção, mais 10 XSD 1.02 em `nfse/homologacao/`; `mdfe/`: 47 XSD 3.00). **Read-only**. Ver [`schemas/CLAUDE.md`](schemas/CLAUDE.md) |
| `data/ACBrCTeServicos.ini`, `data/ACBrNFeServicos.ini`, `data/ACBrBPeServicos.ini`, `data/ACBrMDFeServicos.ini` | URLs dos webservices por UF e ambiente, copiados do ACBr sem alteração. Ver [`data/CLAUDE.md`](data/CLAUDE.md). A NFS-e não usa `.ini`: as URLs ficam em `src/nfse/servicos.ts` |
| `data/logo-nfs-e-horizontal.png` | Logo da NFS-e do DANFSe, do ACBr |
| `saida/` | `cteOSProc`, `nfeProc` e NFS-e gravados pelos testes de emissão real, e os PDF conferidos no olho. Ignorado pelo git |
| `planos/cte/` | Plano do CT-e modelo 57 em 16 partes, `PROGRESSO.md` com desvios do ACBr, testes reais e pendências |
| `planos/nfe/` | Plano da NF-e em partes, `PROGRESSO.md` com desvios do ACBr, notas emitidas e pendências |
| `planos/bpetm/` | O mesmo para o BP-e TM |
| `planos/nfse/` | O mesmo para a NFS-e |
| `planos/mdfe/` | O mesmo para o MDF-e: plano em 11 partes, `PROGRESSO.md` com desvios, testes reais e pendências |
| `PLANO.md` | Plano original em 8 partes, decisões técnicas e onde olhar no ACBr |
| `PROGRESSO.md` | O que cada parte entregou, desvios do ACBr, CT-e emitidos em homologação, pendências |
| `README.md` | Uso de ponta a ponta para quem consome a biblioteca |

## Como funciona

Fluxo da autorização (`autorizar` em `src/cte/os/autorizar.ts`):

```
objeto CTeOS ──gerarCTeOS──▶ XML sem assinatura (chave, Id e cDV recalculados)
   ──assinar('infCte')──▶ <Signature> como último filho de <CTeOS>
   ──adicionarQRCode──▶ <infCTeSupl> entre </infCte> e <Signature>
   ──validarCTeOS (opcional)──▶ XSD do CT-e OS + XSD do rodoOS
   ──gzip + base64──▶ chamar(): SOAP 1.2 + mTLS ──▶ CTeRecepcaoOSV4
   ◀── retCTeOS ──lerRetorno──▶ { autorizado, cStat, nProt, xmlProc (cteOSProc), avisos }
```

Consulta e cancelamento seguem o mesmo transporte (`chamar`), com outro corpo:

```
consultar(chave)  ──consSitCTe──▶ CTeConsultaV4        ──▶ cStat 100 / 101 / 110 + protCTe + eventos
cancelar(pedido)  ──eventoCTe (assinado em infEvento)──▶ CTeRecepcaoEventoV4 ──▶ cStat 135 + procEventoCTe
statusServico(uf) ──consStatServCTe──▶ CTeStatusServicoV4 ──▶ cStat 107
```

A URL de cada serviço sai do `.ini`: a seção `CTeOS_<UF>_<P|H>` redireciona com `Usar=` para `CTe_<UF>_<P|H>`, que pode redirecionar de novo (por exemplo, para `CTe_SVRS_H`).

Autorização do CT-e modelo 57 (`autorizar` em `src/cte/autorizar.ts`). Mesmo caminho do OS, com outro serviço e outro documento final:

```
objeto CTe ──gerarCTe──▶ XML sem assinatura (toma3/toma4, infCTeNorm ou infCteComp, infModal do modal)
   ──assinar('infCte')──▶ ──adicionarQRCode (sign com tpEmis 2 e 4)──▶ ──validarCTe (opcional: CT-e + XSD do modal)──▶
   gzip + base64 ──▶ CTeRecepcaoSincV4 (seção CTe_*, tpEmis 7/8 ao SVC) ──▶ retCTe + protCTe ──▶ { autorizado, xmlProc (cteProc) }
objeto CTeSimp ──gerarCTeSimp──▶ … ──▶ CTeRecepcaoSimpV4 ──▶ retCTeSimp ──▶ { autorizado, xmlProc (cteSimpProc) }   (autorizarSimp)
```

Os eventos do 57 usam `gerarEvento`/`enviarEvento` de `src/cte/evento.ts`. Vão à UF da chave; o EPEC (110113) vai a `RecepcaoEventoAN` e o crédito presumido (211110, 211111) ao `CTe_SVRS`. Os do tomador (610110, 211110 e os cancelamentos) levam o CNPJ/CPF do autor, não o do emitente. A distribuição DF-e vai a `CTe_AN` (`CTeDistribuicaoDFe`, `distDFeInt` 1.00); o cadastro, a `CTe_<UF>` (`CTeConsultaCadastro`, namespace da NF-e).

Autorização da NF-e (`autorizar` em `src/nfe/autorizar.ts`). Sem QR Code e sem gzip:

```
objeto NFe ──gerarNFe──▶ XML sem assinatura ──assinar('infNFe')──▶ ──validarNFe (opcional)──▶
   enviNFe (1 nota, indSinc=1) ──▶ NFeAutorizacao4 ──▶ 104 + protNFe ──▶ { autorizado, nProt, xmlProc (nfeProc) }
                                                  └──▶ 103 + nRec ──consReciNFe (enquanto 105)──▶ NFeRetAutorizacao4
```

Autorização do BP-e TM (`autorizarTM` em `src/bpe/autorizar.ts`). Sem QR Code no XML (ele só existe no DABPe) e sem lote:

```
objeto BPeTM ──gerarBPeTM──▶ XML sem assinatura ──assinar('infBPe')──▶ ──validarBPeTM (opcional)──▶
   gzip + base64 ──▶ BPeRecepcaoTM ──▶ retBPe + protBPe ──▶ { autorizado, nProt, xmlProc (bpeTMProc) }
```

No BP-e, as seções `BPeTM_<UF>` do `.ini` só redirecionam para `BPe_<UF>`, e nenhum serviço leva header SOAP. Consulta (`consSitBPe`) e cancelamento (`eventoBPe` 110111, sem lote) vão à UF da chave.

NFS-e (`emitir` em `src/nfse/emitir.ts`). REST + JSON, sem `.ini` e sem UF: um só ambiente nacional com dois hosts, a Sefin (emissão, consultas, eventos) e a ADN (distribuição):

```
objeto DPS ──gerarDPS──▶ XML sem assinatura (Id da DPS recalculado; leiaute pelo tpAmb)
   ──assinar('infDPS')──▶ + <?xml encoding="UTF-8"?> ──validarDPS (opcional, XSD do tpAmb)──▶
   {"dpsXmlGZipB64"} ──POST /nfse──▶ Sefin ──▶ nfseXmlGZipB64 ──▶ { autorizado, chave (50), xmlNFSe }
                                          └──▶ erros[] ──▶ { autorizado: false, erros }
cancelar  ──pedRegEvento (assinado em infPedReg)──POST /nfse/{chave}/eventos──▶ eventoXmlGZipB64
consultar(chave) GET /nfse/{chave}   consultarDPS(id) GET /dps/{42 números}   distribuicaoDFe GET <adn>/contribuintes/DFe/{nsu}
```

Autorização do MDF-e (`autorizar` em `src/mdfe/autorizar.ts`). Sem lote, mas **todo serviço leva o header SOAP `mdfeCabecMsg`** (`cUF` e `versaoDados`):

```
objeto MDFe ──gerarMDFe──▶ XML sem assinatura (chave, Id e cDV recalculados; infDoc depende de tpEmit)
   ──assinar('infMDFe')──▶ ──adicionarQRCode (sign com tpEmis 2)──▶ ──validarMDFe (opcional: MDF-e + XSD do modal)──▶
   gzip + base64 ──▶ MDFeRecepcaoSinc (seção MDFe_<UF>, que redireciona ao SVRS) ──▶ retMDFe + protMDFe ──▶ { autorizado (só cStat 100), xmlProc (mdfeProc) }
encerrar(pedido) ──eventoMDFe 110112 assinado em infEvento──▶ RecepcaoEvento ──▶ 135 + procEventoMDFe
consultarNaoEncerrados({ uf, tpAmb, CNPJ | CPF }) ──consMDFeNaoEnc──▶ MDFeConsNaoEnc ──▶ 111 (há, com infMDFe) / 112 (não há)
```

Um MDF-e aberto bloqueia o próximo da mesma placa: todo teste de emissão termina encerrando ou cancelando. Os outros eventos (cancelamento 110111, condutor 110114, DF-e 110115, pagamento 110116, confirmação 110117, alteração 110118) seguem o mesmo caminho do encerramento, na UF da chave, com `nSeqEvento` de 2 dígitos no `Id`. A distribuição vai à UF pedida, que cai no SVRS.

Eventos da NF-e (cancelamento, CC-e) vão à UF da chave; a manifestação vai ao Ambiente Nacional (`AN`, `cOrgao` 91). A distribuição por NSU também é do `AN`.

## Regras de ouro

1. **A ordem das tags é a do XSD e a do `ACBrCTe.XmlWriter.pas`.** Fora de ordem, a SEFAZ rejeita por schema (215). Tag nova: ache o ponto exato no XSD (`cteTiposBasico_v4.00.xsd`, tipo `TCTeOS` a partir da linha ~5128) e no writer do ACBr.
2. **Nunca reformate um XML assinado.** Nada de indentação, quebra de linha ou troca de aspas depois de `assinar`: o `DigestValue` é calculado sobre o texto canonicalizado de `infCte` e deixa de bater. O gerador produz XML sem espaços de propósito.
3. **O QR Code entra depois da assinatura**, fora de `infCte` (`adicionarQRCode`). Qualquer outra mudança depois de assinar invalida a assinatura.
4. **Toda tag passa por `tag()` / `grupo()`** (`src/comum/xml.ts`). `tag()` limpa o texto, escapa `& < > "`, omite opcional vazio ou `0` e lança erro em obrigatório vazio. `grupo()` some sem filhos. Não monte tag com template string solta no gerador.
5. **Números são `number` no modelo, com casas decididas na tag**: `V2`/`OB2` para 2 casas, `OB4` para percentuais do IBS/CBS, `{ casas: 4 }` para `qCarga`. Códigos (CFOP, cMun, CEP, IE) são `string`, para manter zeros à esquerda.
6. **A chave nunca é lida do objeto.** `gerarCTeOS` sempre recalcula chave, `Id` e `cDV`; sem `cCT`, sorteia um código a cada chamada. Quem precisa da chave a tira do XML com `chaveDoXML`.
7. **Rejeição da SEFAZ é resultado, não exceção.** Todo o resto lança `ErroDFe` com `tipo` (`certificado`, `validacao`, `tempo`, `conexao`, `sefaz`). Novo `throw` no código usa `ErroDFe`, nunca `Error`. `ErroCTe` é só um apelido exportado para as camadas antigas.
8. **Após `tempo` ou `conexao` em `autorizar`, consulte a chave antes de reenviar.** O envio pode ter chegado à SEFAZ; reenviar com outra chave cria um segundo CT-e.
9. **Só sintaxe TypeScript "apagável".** O Node remove os tipos sem compilar, então nada de `enum`, `namespace` ou parameter properties (`constructor(readonly x)`). É por isso que `ErroDFe` declara o campo `tipo` à parte. Imports levam a extensão `.ts`.
10. **O teste "gera o mesmo XML do ACBr" é o contrato do gerador.** Qualquer mudança em `gerar.ts` precisa mantê-lo verde, ou justificar e registrar a diferença.
11. **Desvio do comportamento do ACBr vai para `PROGRESSO.md` §Desvios**, com o que o ACBr faz e o que fazemos.
12. **Regra de negócio de cliente não entra aqui.** Ela vai para a camada do cliente, num repositório à parte. O que entra aqui é o que vale para qualquer emitente: layout, assinatura, transporte, eventos. Se a camada precisar de algo interno, exporte em `src/index.ts` (comum) ou `src/<documento>/index.ts`.
13. **Testes reais: sempre homologação (`tpAmb=2`) e série 888.** Regra do usuário. Nenhuma variável de ambiente leva um teste à produção; o `tpAmb` é fixo em `'2'` no teste. O `emit/CNPJ` deve ser o do titular: os testes reais o tiram do certificado com `titular` (`test/apoio.ts`).
14. **`src/comum/` não conhece documento.** Nada de `chCTe`, `infCte`, `infMDFe` ou namespace fixo ali: o documento passa o que muda (`doc` em `chamar`, `modelo` em `urlServico`, `cabecalho` em `chamar` para o header SOAP do MDF-e, a pasta no nome do XSD).
15. **Nenhum dado real ou sensível entra no repositório.** Ele é público. Não grave em código, teste, comentário, doc, nome de arquivo ou mensagem de commit:
    - CNPJ, CPF, IE, IM, TAR, razão social, endereço ou CEP de emitente real;
    - chave, protocolo ou número de documento emitido de verdade;
    - nome de cliente, empresa, sistema interno ou feed privado;
    - caminho da sua máquina (`C:\…`, `/home/…`);
    - senha, `.pfx`, PEM de chave ou token.

    Testes offline usam dados fictícios com DV válido: CNPJ `11222333000181` e `11444777000161`. Testes reais tiram o emitente do certificado (`titular`) e o cadastro do `.env`. **Precisa de uma nota emitida pela biblioteca?** Procure em `saida/`, ignorada pelo git: cada XML traz chave, protocolo e emitente. As que não podem ser canceladas nem inutilizadas estão em `saida/reservadas.txt`, uma chave por linha. Antes de commitar, rode `git diff --cached` e procure esses dados.

16. **`src/cte/os/` importa de `src/cte/` só os módulos da família** (`tipos`, `grupos`, `qrcode`, `status`, `consultar`, `evento`, `cancelar`, `cce`, `distribuicao`, `cadastro`, `pdfEvento`, `dacteBase`), nunca o que é do 57 (`model`, `gerar`, `autorizar`, `dacte`…). `src/cte/` nunca importa de `src/cte/os/`. O 57 sai de `acbrjs/cte`, o OS de `acbrjs/cteos`.
17. **`src/mdfe/` importa só de `src/comum/`**, nunca de `src/cte/`, `src/nfe/` ou outro documento. Helper de tag, QR Code ou banda de PDF que servir se copia e adapta (`src/mdfe/grupos.ts`, `qrcode.ts`); não se importa.

## Guia de diagnóstico por sintoma

| Sintoma | Onde investigar |
|---|---|
| `ErroDFe conexao` com `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` | O servidor usa uma raiz fora da lista. A ICP-Brasil v10 já vai embutida (`data/icp-brasil-v10.pem`); as públicas (Sectigo, GlobalSign, ISRG) vêm no Node. Raiz nova: `NODE_EXTRA_CA_CERTS=<PEM dela>` e, depois, o PEM em `data/`. Ver `CAS` em `src/comum/soap.ts` |
| `Não foi possível abrir o certificado: senha errada ou arquivo inválido` | Senha errada ou arquivo que não é PKCS#12. O erro original fica em `cause` |
| `Certificado vencido em …` | `lerCertificado` compara com `agora`. Nos testes, passe `agora` fixo |
| `Campo obrigatório vazio: X` | `tag()` com `OB` recebeu `undefined`, `''` ou texto que vira vazio após `limparTexto` |
| cStat 215 (falha de schema) | Rode `autorizar(cte, { cert, validarXSD: true })`: o xmllint mostra a tag e o motivo antes do envio |
| cStat 757 (tomador obrigatório) | `tpServ` 6 ou 7 exige `toma` |
| cStat 839 (registro estadual obrigatório) | Transporte de pessoas em operação interna exige `rodoOS.NroRegEstadual` (25 dígitos), não `TAF` |
| cStat 837 (data da viagem) | Fretamento eventual (`tpFretamento: '1'`) exige `infFretamento.dhViagem` |
| cStat 310 (IBS/CBS não informado) | A UF exige `imp.IBSCBS` + `vTotDFe`. MG exige em homologação desde pelo menos 2026-11 |
| cStat 539 (duplicidade) | Mesma série e `nCT` já usados. Consulte a chave antes de trocar o número |
| `gIBSCBS` sumiu do XML | Só sai com CST `000`, `200` ou `222` (regra do ACBr, mantida a pedido do usuário). Outro CST descarta o grupo sem erro. Com `emit.regrasNT2026005`, emitente do Simples (CRT 1) sem `tpRegimeIBSCBS` também o perde |
| `gTribSN` não sai, ou saiu zerado sem ser informado | Por padrão nunca sai (`fggSomentegIBSCBS`, padrão do ACBr desde r49825: a NT 2026/005 foi prorrogada). Com `emit.regrasNT2026005`, quem decide é o CRT e o `tpRegimeIBSCBS` (`regrasSN` em `src/comum/util.ts`), não o valor |
| NF-e: XSD reprova `gTransfCred` | `competApur` (`AAAA-MM`) é obrigatório desde a NT 2026.004 v1.02 |
| `ICMSUFFim` zerado apareceu sem ser informado | Regra portada: prestação interestadual (`UFIni ≠ UFFim`) para não contribuinte (`indIEToma = '9'`) exige o grupo |
| `vINSS` 0.00 apareceu sem ser informado | Tomador com CNPJ ou estrangeiro em `tpServ` 6 ou 8 exige `vINSS` (regra do ACBr) |
| `Seção CTeOS_XX_H não encontrada no .ini` / `… não encontrado na seção` | UF sem serviço no `.ini` ou nome de serviço errado. Chaves do `.ini` ignoram maiúsculas |
| `autorizar` demora muito mais que o `timeoutMs` com muitas emissões juntas | Fila de 5 chamadas por certificado em `chamar` (`ENVIOS_POR_CERTIFICADO`). Acima de ~5 CT-e/s por emitente, a espera cresce. Ver `PROGRESSO.md` §Desvios |
| `ErroDFe sefaz` com `HTTP 500` | SOAP Fault: confira `doc`, `servico` e `acao`, e o namespace `http://www.portalfiscal.inf.br/<doc>/wsdl/<servico>` |
| Evento no MT falha e nas outras UFs não | O MT exige o envelope com prefixo `soap:` no evento; `cancelar` já trata (`prefixo`) |
| PDF falha com `ERR_WORKER_OUT_OF_MEMORY` ou `Thread de PDF encerrou` | A worker thread do PDF passou do heap de 96 MB (`HEAP_MB` em `src/comum/threads.ts`) ou morreu. A próxima chamada abre outra thread. Para depurar, chame `desenharDACTE`/`desenharDANFE`/`desenharDABPeTM`, que rodam na thread atual |
| DACTE com `?` no lugar de caractere | As fontes padrão do PDF só têm WinAnsi (cp1252); o resto vira `?` (`paraWinAnsi`) |
| Texto do DACTE invade o campo vizinho | Campo de uma linha não quebra nem corta (como o `TRLLabel`). Ex.: nome do tomador em homologação |
| Teste do `DigestValue` falha | Mudou a canonicalização, o escape de texto ou a ordem de atributos de `infCte` |
| Teste de igualdade com o ACBr falha | Ordem de tags, casas decimais ou regra de omissão mudou em `gerar.ts` |
| NF-e: cStat 480 (município do emitente diverge) | MG confere o município do cadastro do emitente. Use o dele em `NFE_CMUN` |
| NF-e: cStat 204 / 539 (duplicidade) | Mesma série e `nNF`. Consulte a chave antes de reenviar |
| NF-e: `ErroDFe sefaz` sem resultado | A NF-e 4.00 responde em `<nfeResultMsg>`; `extrairResultado` em `src/comum/soap.ts` aceita esse e `<acaoResult>` |
| NF-e: XSD da manifestação ou da CC-e não compila | `leiauteConfRecebto` e `leiauteCCe` redefinem `TCOrgaoIBGE`. Os testes usam `validarEvento` (`test/nfe/apoio.ts`); não edite o XSD |
| NF-e: cStat 656 (consumo indevido) | Distribuição consultada sem esperar 1 h depois de `ultNSU = maxNSU` ou 137 |
| NF-e: grupo ICMS, IPI ou PIS sumiu | Nota de crédito, de débito ou compra governamental (`tpOperGov` 2) suprime esses grupos (regra do ACBr) |
| BP-e: cStat 231 (IE não vinculada ao CNPJ) | A IE tem de ser a do cadastro do titular do certificado (`BPE_IE`) |
| BP-e: cStat 414 (TAR obrigatório) | O modal rodoviário (`modal: '1'`) exige `emit/TAR` |
| BP-e: cStat 700 (BC diverge da soma) com o XML fechando | Visto com `ICMS00` em MG homologação; causa não achada. O perfil autorizado é `ICMS45` CST 40 + IBS/CBS CST 400 com totais zerados |
| DABPe com o código IBGE no lugar da cidade | O XML só tem o código. Passe `municipios: { '<código>': '<nome>' }` a `gerarDABPeTM` |
| NFS-e: E1229 (XML não está em UTF-8) | DPS ou pedido de evento sem `<?xml version="1.0" encoding="UTF-8"?>`. `emitir` e `cancelar` já põem; quem monta à parte precisa pôr |
| NFS-e: E0116 (IM obrigatória) | O cadastro do município exige `prest.IM`. Nos testes reais, `NFSE_IM` |
| NFS-e: E2400 em `consultarDPS` | O Id foi com o prefixo `DPS`; a Sefin quer os 42 números. `consultarDPS` já tira |
| NFS-e: `consultarEventos` vazio | A Sefin só responde por tipo e número (`/eventos/{tipo}/{nSeq}`). Sem evento, 404 vira lista vazia |
| NFS-e: distribuição com `REJEICAO` sem erro | Faltou `cnpjConsulta` |
| NFS-e: XSD reprova a DPS que a produção restrita aceita (ou o contrário) | Os dois ambientes têm XSD diferentes (a restrita já está na NT 009). `gerarDPS` e `validarDPS` escolhem pelo `tpAmb` |
| CT-e: cStat 586 (dhCont/xJust fora do offline) | No SVC (`tpEmis` 7, 8) o CT-e não leva `dhCont`/`xJust`; `gerarCTeOS` já recusa |
| CT-e: cStat 853 (`sign` não informado) | QR Code da contingência sem `sign`. `gerarAssinado`/`adicionarQRCode` precisam do `cert` |
| CT-e/NF-e: 114 no status do SVC | O SVC não está ativado para a UF. Mande à UF ou espere a ativação |
| CT-e 57: `ErroDFe` com o modal | A chave de `infModal` (`rodo`, `aereo`…) tem de bater com `ide.modal`, e só uma. `infDoc`, `infUnidCarga`/`infUnidTransp` e `idDocAnt` são *choice* no XSD: mais de uma lista lança erro |
| CT-e 57: 513 "UF nao atendida pela SVC-RS" no crédito presumido | Visto em MG homologação: o `CTe_SVRS` do `.ini` (destino do ACBr para 211110/211111) é o mesmo host do SVC-RS. Pendência externa |
| CT-e 57: 679 no registro multimodal | O CT-e não é do modal 06 (multimodal) |
| CT-e 57: 1003 na vinculação de pagamento | O CT-e não tem o grupo de pagamento (`nPag`) que o evento cita |
| CT-e 57: 637 no desacordo | `dhEvento` anterior ao `dhRecbto` do CT-e. Espere o protocolo antes de mandar o evento |
| CT-e Simplificado: 867 | Falta `infRespTec`, exigido pela SEFAZ |
| CT-e 57: 422 em `/cte/consultar`, `/cte/cancelar` ou `/cte/dacte` | Chave ou XML de outro modelo (o OS vai nas rotas sem `/cte`), ou `leiaute` desconhecido |
| `A5 só existe para o CT-e 57` | `leiaute: 'a5'` com o OS ou o Simplificado. Só o 57 normal, complementar e substituto |
| `gerarPDFEvento` lança `ErroDFe('validacao')` | Evento sem leiaute no ACBr (vinculação de pagamento, crédito presumido) |
| MDF-e: HTTP 500 / SOAP Fault em qualquer serviço | Faltou o header `mdfeCabecMsg` (`cUF` e `versaoDados`). Todo serviço do MDF-e o exige: `chamar` com `cabecalho: cabecalhoSoap(cUF)` (não confirmado em teste real) |
| MDF-e: rejeição por MDF-e aberto na mesma placa | Um MDF-e de teste ficou sem encerrar nem cancelar. `consultarNaoEncerrados` lista as chaves; encerre ou cancele cada uma |
| MDF-e: 656 na distribuição | Distribuição consultada sem esperar depois de `ultNSU = maxNSU` ou 137; mesmo consumo indevido da NF-e |
| MDF-e: cStat 745 | `tpTransp` sem `veicTracao`/`prop` (o ACBr não confere). Não informe `tpTransp` sem o proprietário do veículo |
| MDF-e: cStat 698 | Rodoviário de transportadora (`tpEmit` 1) exige o seguro da carga (`seg`) |
| MDF-e: cStat 684 | `infANTT` com `RNTRC` exige `infCIOT` |
| MDF-e: cStat 302 | Carga lotação exige as informações de pagamento (`infPag` no `infANTT`) |
| MDF-e: cStat 708 | Inclusão de DF-e (110115) só vale para MDF-e emitido com `indCarregaPosterior` `'1'` |
| MDF-e: cStat 723 | Pagamento da operação (110116) pede proprietário do veículo do tipo TAC Agregado |
| MDF-e: cStat 748 | Confirmação de serviço (110117) pede o contratante relacionado no MDF-e (`infContratante`) |
| `SyntaxError` ao rodar `.ts` | Sintaxe não apagável (`enum`, parameter property) ou Node abaixo de 22.18 |

## O que NUNCA fazer sem aprovação humana

- Enviar qualquer coisa com **`tpAmb: '1'` (produção)** ou ligar `CTEOS_PRODUCAO=1` (ou `CTE_PRODUCAO=1`, nas rotas do modelo 57) no servidor. Gera documento fiscal com validade jurídica.
- Usar o **certificado de testes** com série diferente de **888**.
- Rodar `CTEOS_EMITIR=1`, `CTEOS_CANCELAR=1`, `CTEOS_CONTINGENCIA=1` ou, no modelo 57, `CTE_EMITIR=1`, `CTE_CONTINGENCIA=1`, `CTE_SIMP_EMITIR=1`, `CTE_EVENTOS_ENTREGA=1`, `CTE_EVENTOS_EMITENTE=1`, `CTE_EVENTOS_TOMADOR=1`, `CTE_DISTRIBUICAO=1` ou `CTE_CADASTRO=1` em loop ou em CI: cada execução cria um CT-e ou registra um evento real na base de homologação da SEFAZ; a distribuição repetida dá 656.
- CT-e: consultar a distribuição DF-e ou o cadastro em produção.
- Gravar senha de certificado, `.pfx` ou PEM de chave no repositório, em log ou em memória persistente. `*.pfx` está no `.gitignore`.
- Editar `schemas/*.xsd` ou `data/ACBrCTeServicos.ini` à mão. Atualização = copiar a versão nova inteira do ACBr ou do portal da SEFAZ.
- Trocar algoritmo de assinatura, canonicalização ou digest (`src/comum/assinar.ts`). Eles são fixados pelo Manual do CT-e.
- Desligar a verificação do certificado do servidor (`rejectUnauthorized: false`).
- Cancelar ou inutilizar um documento listado em `saida/reservadas.txt`: são os autorizados guardados para consulta e PDF.
- NF-e: rodar `NFE_EMITIR=1`, `NFE_CANCELAR=1`, `NFE_INUTILIZAR=1`, `NFE_MANIFESTAR=1` ou `NFE_DISTRIBUICAO=1` em loop ou em CI. Inutilização é definitiva; a distribuição repetida bloqueia o CNPJ (656).
- Consultar a distribuição ou manifestar em produção.
- BP-e: rodar `BPE_EMITIR=1` ou `BPE_CANCELAR=1` em loop ou em CI, ou usar o certificado do BP-e (`BPETM_PFX`) em produção, mesmo só para consultar.
- NFS-e: emitir, cancelar ou consultar com `tpAmb: '1'` (produção); rodar `NFSE_EMITIR=1`, `NFSE_CANCELAR=1` ou `NFSE_DISTRIBUICAO=1` em loop ou em CI. O limite de consumo da ADN não é documentado.
- Acrescentar outro provedor de NFS-e. Decisão do usuário: só o Padrão Nacional.
- MDF-e: enviar com `tpAmb: '1'` (produção) ou ligar `MDFE_PRODUCAO=1` no servidor; rodar `MDFE_EMITIR=1`, `MDFE_EVENTOS=1`, `MDFE_CONTINGENCIA=1` ou `MDFE_DISTRIBUICAO=1` em loop ou em CI (cada rodada cria MDF-e e registra eventos reais na homologação; a distribuição repetida dá 656); consultar a distribuição em produção; deixar um MDF-e de teste aberto (sem encerrar nem cancelar): ele bloqueia o próximo da mesma placa.

## Navegação de docs

| Preciso de... | Consultar |
|---|---|
| Mapa dos módulos, o que cada parte faz e como mexer nela | [`src/CLAUDE.md`](src/CLAUDE.md) |
| Rodar ou escrever testes, variáveis de ambiente dos testes reais | [`test/CLAUDE.md`](test/CLAUDE.md) |
| Atualizar ou entender os XSD | [`schemas/CLAUDE.md`](schemas/CLAUDE.md) |
| Endereços dos serviços, `Usar=`, versões | [`data/CLAUDE.md`](data/CLAUDE.md) |
| Exemplo de uso de ponta a ponta, tabela de resultados e erros | [`README.md`](README.md) |
| Desvios do ACBr, CT-e emitidos em homologação, pendências | [`PROGRESSO.md`](PROGRESSO.md) |
| O mesmo para o CT-e modelo 57 | [`planos/cte/PROGRESSO.md`](planos/cte/PROGRESSO.md) |
| O mesmo para a NF-e | [`planos/nfe/PROGRESSO.md`](planos/nfe/PROGRESSO.md) |
| O mesmo para o BP-e TM | [`planos/bpetm/PROGRESSO.md`](planos/bpetm/PROGRESSO.md) |
| O mesmo para a NFS-e | [`planos/nfse/PROGRESSO.md`](planos/nfse/PROGRESSO.md) |
| O mesmo para o MDF-e | [`planos/mdfe/PROGRESSO.md`](planos/mdfe/PROGRESSO.md) |
| O mesmo para a contingência | [`planos/contingencia/PROGRESSO.md`](planos/contingencia/PROGRESSO.md) |
| Decisões técnicas e onde olhar no fonte do ACBr | [`PLANO.md`](PLANO.md) §Referências no ACBr |
| Trazer as atualizações do ACBr (SVN) | `/atualizar-acbr`; revisões já portadas em `.claude/skills/atualizar-acbr/HISTORICO.md` |

## Glossário rápido

### Domínio fiscal

| Termo | Significado |
|---|---|
| **CT-e (modelo 57)** | CT-e de cargas. Raiz `<CTe>` (sem `versao`); o documento a guardar é o `cteProc` |
| **CT-e Simplificado** | `<CTeSimp>`, também modelo 57 (`tpCTe` 5, ou 6 substituto): várias entregas (`det`) num CT-e só; o documento a guardar é o `cteSimpProc` |
| **toma3 / toma4** | Tomador do 57: `toma3` aponta um dos participantes (0 remetente, 1 expedidor, 2 recebedor, 3 destinatário); `toma4` traz outro tomador com os dados dele. O modelo tem só `ide.toma`; o gerador escolhe a tag |
| **infCTeNorm / infCteComp** | Grupo do CT-e normal e do substituto (carga, documentos, modal) / do complementar (chaves dos CT-e complementados) |
| **docAnt** | Documentos de transporte anteriores (redespacho, subcontratação), em papel ou eletrônicos |
| **Modais do 57** | `rodo`, `aereo`, `aquav`, `ferrov`, `duto` e `multimodal` em `infModal`, cada um com XSD próprio |
| **EPEC do CT-e** | Contingência `tpEmis` 4: o evento 110113 vai a `RecepcaoEventoAN` com os dados do CT-e, que é transmitido depois. O XSD o marca "em desativação" |
| **CT-e OS** | CT-e Outros Serviços, modelo 67: transporte de pessoas (`tpServ` 6), de valores (7) e excesso de bagagem (8). Raiz do XML: `<CTeOS>` |
| **Chave de acesso** | 44 dígitos: cUF, AAMM, CNPJ, modelo, série, nCT, tpEmis, cCT e cDV. Gerada por `gerarChave` (`src/comum/util.ts`) |
| **cCT / cDV** | Código numérico aleatório de 8 dígitos / dígito verificador módulo 11 da chave |
| **tpAmb** | `1` produção, `2` homologação |
| **cStat / xMotivo** | Código e texto do resultado devolvido pela SEFAZ |
| **protCTe / nProt** | Protocolo de autorização e seu número |
| **cteOSProc** | Documento final para guardar: o CT-e OS assinado + o `protCTe` como veio |
| **Evento / procEventoCTe** | Ação posterior sobre o CT-e (cancelamento é o `tpEvento` 110111) e o documento final dele |
| **toma** | Tomador do serviço, quem paga. Obrigatório para `tpServ` 6 e 7 |
| **rodoOS / TAF / NroRegEstadual** | Grupo do modal rodoviário; registro na ANTT (interestadual) ou registro estadual (operação interna) |
| **IBS / CBS** | Tributos da reforma tributária. Grupo `imp/IBSCBS` + `vTotDFe` |
| **Homologação** | Ambiente de testes da SEFAZ, sem valor fiscal |
| **NF-e / nfeProc** | Nota fiscal eletrônica modelo 55 / a NF-e assinada + o `protNFe` como veio; o documento a guardar |
| **enviNFe / recibo** | Lote de envio da NF-e (aqui, sempre 1 nota síncrona). Com 103, a SEFAZ devolve um `nRec` para consultar depois |
| **Inutilização** | Declara inutilizada uma faixa de números da série que não será usada. Definitiva |
| **Ambiente Nacional (AN)** | Serviços da NF-e fora da UF: manifestação do destinatário e distribuição DF-e |
| **NSU / distribuição DF-e** | Número sequencial dos documentos destinados a um CNPJ. `ultNSU` guardado pelo cliente traz os novos |
| **BP-e TM / bpeTMProc** | Bilhete de passagem do transporte metropolitano, modelo 63: resume as viagens de cada equipamento (`detBPeTM`, a catraca). Raiz `<BPeTM>`; o documento a guardar é o `bpeTMProc` |
| **TAR** | Registro do emitente na agência reguladora estadual. Obrigatório no BP-e rodoviário |
| **DABPe** | Documento auxiliar do BP-e em PDF, com QR Code de consulta |
| **NFS-e Padrão Nacional** | Nota fiscal de serviço do emissor nacional (layout 1.01 em produção, 1.02 na restrita). Raiz `<NFSe>`, com a DPS dentro; é o documento a guardar |
| **DPS** | Declaração de Prestação de Serviço: o que o emitente assina e manda. A Sefin a transforma em NFS-e. Id `DPS` + 42 dígitos |
| **Sefin Nacional** | Serviço que recebe a DPS e gera a NFS-e; também consulta e registra eventos |
| **ADN** | Ambiente de Dados Nacional da NFS-e: distribuição por NSU |
| **Produção restrita** | O ambiente de testes da NFS-e (`tpAmb` 2). Já usa a NT 009, com XSD próprio |
| **DANFSe** | Documento auxiliar da NFS-e em PDF |
| **MDF-e / mdfeProc** | Manifesto Eletrônico de Documentos Fiscais, modelo 58: lista os CT-e (ou NF-e) de uma viagem. Raiz `<MDFe>`; o documento a guardar é o `mdfeProc` |
| **tpEmit** | Tipo do emitente do MDF-e: 1 transportadora (cita CT-e em `infCTe`), 2 carga própria e 3 CT-e globalizado (citam NF-e em `infNFe`) |
| **Encerramento** | Evento 110112 que fecha o MDF-e na descarga. Sem ele, o manifesto fica aberto e bloqueia o próximo da placa |
| **MDF-e não encerrado** | MDF-e autorizado e ainda aberto; `consultarNaoEncerrados` os lista por CNPJ ou CPF (cStat 111 há, 112 não há) |
| **DAMDFE** | Documento auxiliar do MDF-e em PDF (retrato A4, 4 modais) |
| **infMunDescarga** | Grupo do MDF-e: um município de descarga com os documentos (`infCTe`/`infNFe`) dele; de 1 a 1000 |
| **infANTT / infCIOT / valePed** | Grupo do modal rodoviário com RNTRC, CIOT, vale-pedágio, contratantes e pagamento (`infPag`) |
| **procEventoMDFe** | Evento do MDF-e + o `retEventoMDFe` como veio; o documento final do evento |
| **Manifestação do destinatário** | Ciência, confirmação, desconhecimento ou operação não realizada. A ciência libera o XML completo na distribuição |

### Infra / código

| Termo | Significado |
|---|---|
| **SVRS** | SEFAZ Virtual do RS: atende as UFs sem webservice próprio (`Usar=CTe_SVRS_*` no `.ini`) |
| **mTLS** | O certificado A1 do emitente autentica o cliente na conexão HTTPS |
| **C14N** | Canonicalização XML inclusiva; o texto sobre o qual o digest é calculado |
| **Raiz ICP-Brasil v10** | Autoridade que emite os certificados dos servidores da SEFAZ; não vem no Node |
| **`ErroDFe`** | Única classe de exceção do projeto, com `tipo`. `ErroCTe` é apelido dela |
| **`avisos`** | Alertas que não bloqueiam o envio (`verificar` em `src/cte/os/avisos.ts`), equivalentes ao `wAlerta` do ACBr |

### Nomes que mentem

| Nome | Cuidado |
|---|---|
| `lerChave` (`src/comum/servicos.ts`) | Lê uma **chave do `.ini`** (ex.: `URL-QRCode`), não a chave de acesso. A chave de acesso é `chaveDoXML` |
| Seções `CTeOS_*` do `.ini` | Quase não têm URL; só redirecionam para `CTe_*`. A URL do QR Code vem da seção do **CT-e**, não da do OS |
| `ICMS45` | Atende os CST 40, 41 **e 51**, não um CST "45" |
| `svc` em `consultar` e nos eventos | Não é automático pela chave: depois que a SEFAZ desativa o SVC, os eventos voltam à UF. Quem chama decide |
| `test/cteos/XMLCompleto_CTeOS_400.xml` | É do ACBr e **reprova no XSD** em 2 campos (`infRespTec/email` e IE do proprietário com 15 dígitos). Os testes de XSD trocam esses valores |
| `tot` do MDF-e | `qCTe`/`qNFe`/`qMDFe` são as tags do XSD 3.00; o writer do ACBr gera também `qCT`/`qNF`, `infCT`, `infNF`, que o XSD não tem e não portamos |
| `distribuicaoDFe` do MDF-e | Não vai ao Ambiente Nacional: a UF pedida cai no SVRS pelo `Usar=` (o ACBr também). E não consulta por chave |
| `statusServico` do MDF-e | Não aceita `autorizador`: o MDF-e não tem SVC |

## Perguntas em aberto

- **IBS/CBS por UF:** MG exige em homologação (rejeição 310). As outras UFs não foram testadas, e a obrigatoriedade em produção não foi confirmada em fonte oficial.
- **IE nos `avisos`:** não é conferida. O ACBr tem um algoritmo por UF.
- **Comparação de assinatura com o ACBr:** o `DigestValue` nunca foi comparado com o do ACBr para o mesmo XML (a SEFAZ aceitou o nosso, e o `digVal` bateu).
- **Sincronização r49415 sem teste real:** `tpRegimeIBSCBS`, `gTribSN`, `gMultaJuros` e `cAtivSN` só passaram no XSD. A NF-e de débito 06 com ICMS previsto e o BP-e TM com `vTotDFe` 0.00 foram autorizados em MG em 2026-11-27.
- **CSRT** (`idCSRT`/`hashCSRT` em `infRespTec`) não é gerado, nem no CT-e nem na NF-e. Algumas UFs podem exigir.
- **NF-e sem teste real:** manifestação, distribuição, inutilização e carta de correção só passaram por envio simulado.
- **NFS-e:** só um município foi testado de verdade. Outros municípios podem ter regras de cadastro (como a IM obrigatória) que só aparecem na primeira emissão. A produção (NT anterior) nunca recebeu DPS daqui.
- **CT-e OS offline em MG homologação:** com o `sign` certo, a SEFAZ-MG devolve `cteRecepcaoOSResult` vazio depois de ~11 s e o CT-e não fica na base (217). Sem `sign`, 853; com SHA-256, 855; com o `sign` URL-codificado, 999. Nenhum CT-e offline foi autorizado ainda.
- **SVC do CT-e OS e BP-e offline sem teste real:** o SVC-SP respondeu 114 (desabilitado para MG) em 2026-12-10; o BP-e real pede o cadastro do `.env` (`BPE_*`), ausente. No 57, em 2026-12-17, o status do SVC-SP deu 114, mas a autorização voltou 100.
- **CT-e 57, eventos sem registro real:** registro multimodal (679: o CT-e de teste é rodoviário), vinculação de pagamento (1003: o CT-e de teste não tem o pagamento) e crédito presumido (513 no `CTe_SVRS`). Fechados com envio simulado. Não confirmado no MOC do OS se ele aceita os eventos de GTV, vinculação de pagamento e desacordo (hoje só no 57).
- **MDF-e, eventos sem registro real:** pagamento da operação (723) e confirmação de serviço (748) pedem outro emitente ou perfil de MDF-e; inclusão de DF-e (708) só vale com `indCarregaPosterior` `'1'`. Fechados com envio simulado.
- **MDF-e, distribuição:** a leitura dos `docZip` só passou por envio simulado (a consulta real voltou 137, sem documento).
- **NF-e, reforma tributária:** família monofásica (`gIBSCBSMono`, CST 620), `gCredPresIBSZFM` (CST 810) e `gALCZFMCBS` não foram portados.
