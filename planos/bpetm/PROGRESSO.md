# Progresso do BP-e TM

Atualize ao fim de cada sessão. O plano está em `planos/bpetm/00-visao-geral.md`.

## Estado

| # | Parte | Estado | Data |
|---|---|---|---|
| 01 | Base | pronta | 2026-11-16 |
| 02 | Gerador | pronta | 2026-11-16 |
| 03 | Assinatura, status e autorização | pronta, BP-e TM autorizado em MG | 2026-11-16 |
| 04 | Consulta e cancelamento | pronta, BP-e TM consultado e cancelado em MG | 2026-11-16 |
| 05 | DABPe TM | pronta, PDF aprovado pelo usuário | 2026-11-16 |
| 06 | Acabamento | pronta | 2026-11-16 |

## O que cada parte entregou

### Parte 01: base (2026-11-16)
- `schemas/bpe/`: os 30 XSD do ACBr, sem edição.
- `data/ACBrBPeServicos.ini`: cópia idêntica à do ACBr.
- `src/comum/servicos.ts`: modelos `'BPe'` e `'BPeTM'`, os dois em `ACBrBPeServicos.ini`. O BP-e passa `versao = '1.00'` a `urlServico`.
- `src/comum/soap.ts`: `Doc` aceita `'bpe'` (envelope com `<bpeDadosMsg>`). `extrairResultado` aceita `<…Result…Msg>`, o que cobre `bpeResultTMMsg`.
- Cabeçalho SOAP: o ACBr zera `FPHeaderElement` no BP-e (`ACBrBPeWebServices.pas:349`). Sem `bpeCabecMsg`; `Chamada` não mudou.
- SOAPAction: `chamar` manda o cabeçalho `SOAPAction` à parte, não no `Content-Type`, igual ao ACBr (`ACBrDFeHttpOpenSSL.pas:161`). Com `servico: 'BPeRecepcaoTM'` e `acao: 'bpeRecepcaoTM'` sai a ação de MG.
- `src/bpe/index.ts` vazio e subcaminho `./bpe` no `package.json`.
- `test/bpe/servicos.test.ts` (4 testes). `npm test`: 139 passam, 12 pulados. `typecheck` e `build` limpos.

### Parte 02: gerador (2026-11-16)
- `src/bpe/model.ts`: `BPeTM` e os grupos da árvore do plano. ICMS é união por `tipo` (`ICMS00`, `ICMS20`, `ICMS45`, `ICMS90`, `ICMSSN`), como no CT-e. Sem `gCompraGov`, `gTribCompraGov`, `gALCZFMCBS`, `pgtoVinc` e CSRT.
- `src/bpe/gerar.ts`: `gerarBPeTM` e `chaveDoXML`. Chave, `Id` e `cDV` recalculados; sem `cBP`, sorteia. `Id` antes de `versao` em `infBPe`, como o ACBr.
- `src/bpe/xsd.ts`: `validarBPeTM` contra `bpe/bpeTM_v1.00.xsd`. Exportados em `src/bpe/index.ts`.
- IBS/CBS copiado do gerador do CT-e (documento não importa de outro). `gIBSCBS` só com CST 200. `IBSCBSTot` só sai se algum `det` tem `IBSCBS`, e aí é obrigatório (lança `ErroDFe validacao`). `vTotDFe` é opcional, como no ACBr.
- `test/bpe/BPeTM-referencia.xml`: escrito à mão, tag a tag pelo writer e pelo XSD, a partir do demo (`Frm_ACBrBPe.pas:785-1023`). Trocas no demo: emitente de MG, série 888, CST 200 no IBS/CBS, sem `gTribCompraGov`, `infRespTec` preenchido. `test/bpe/apoio.ts` tem o objeto e `comAssinatura`.
- `test/bpe/gerar.test.ts` (7 testes). As variantes do ACBr da tabela abaixo foram passadas no xmllint e todas reprovam. `npm test`: 146 passam, 12 pulados. `typecheck` limpo.

### Parte 03: assinatura, status e autorização (2026-11-16)
- Assinatura com `assinar(xml, 'infBPe', cert)`; `src/comum/assinar.ts` não mudou.
- `src/bpe/status.ts`: `statusServico(uf, tpAmb, cert)`, modelo `'BPe'`, `consStatServBPe` 1.00 sem `cUF` (o XSD não tem).
- `src/bpe/autorizar.ts`: `autorizarTM` e `lerRetorno`. Autorizado = 100 ou 150 no `protBPe`, como o CT-e. `bpeTMProc` por concatenação. `avisos` sempre vazio.
- Testes: `test/bpe/assinar.test.ts` (2) e `test/bpe/autorizar.test.ts` (4 offline + 2 reais). Os reais leem `BPETM_PFX`/`BPETM_PFX_SENHA` do `.env` (com recuo para `CTE_PFX`): `node --env-file=.env --test test/bpe/autorizar.test.ts`.
- Certificado do BP-e: outro titular, de MG, diferente do certificado do CT-e; o teste de emissão tira CNPJ e razão do certificado e pede `BPE_IE`, `BPE_CMUN`, `BPE_XMUN`, `BPE_CEP`.
- Status real em homologação MG: 107 em 2026-11-16.
- 1ª emissão real (2026-11-16, série 888, chave `<chave>`): **231**, IE do emitente não vinculada ao CNPJ. A IE usada era a do titular do certificado do CT-e. Schema, assinatura, gzip e SOAP passaram; não houve rejeição de credenciamento.
- 2ª emissão real (2026-11-16, chave `<chave>`): **231** de novo, com a mesma IE com zeros à esquerda.
- 3ª emissão real (2026-11-16, chave `<chave>`), com a IE do titular do certificado do BP-e: passou da IE e parou em **414**, TAR obrigatório no modal rodoviário. O teste agora pede `BPE_TAR`.
- 4ª a 7ª emissões reais (2026-11-16, TAR de teste): todas **700**, "valor total da BC diverge da soma dos valores de BC informadas". Tentado: valores do demo (vBC 98 no item, 100 no total); ICMS fechado em 100/100 com IBS/CBS CST 000 e `vBCIBSCBS` 0, depois 100; CST 200 `200001` com `gIBSCBS` completo (base 100 em tudo). O XML local fecha em todas. A regra é a H35 da NT 2020.002 v1.01 (`total/ICMSTot/vBC` = soma das BC das viagens), que o XML cumpre. Causa não identificada.
- 8ª emissão real: **100**, autorizada. Perfil copiado de um BP-e TM já autorizado por outro emissor: CFOP 5351, CNAE 4921302, `ICMS45` CST 40, IBS/CBS CST 400 `400001`, totais de imposto zerados e `vTotDFe` = `vBP`. `bpeTMProc` em `saida/` passa em `procBPeTM_v1.00.xsd` e o `DigestValue` bate com o `digVal`.
- `npm test`: 152 passam, 14 pulados. `typecheck` e `build` limpos.

### Parte 04: consulta e cancelamento (2026-11-16)
- `src/bpe/consultar.ts`: `consultar(chave, tpAmb, cert)`, `consSitBPe` 1.00, `BPeConsulta`/`bpeConsultaBP`, URL `BPeConsultaProtocolo` do `.ini`. Devolve `cStat`, `protBPe`, `nProt` e os `procEventoBPe`.
- `src/bpe/cancelar.ts`: `cancelar(pedido, cert)`, `eventoBPe` 110111 assinado em `infEvento`, enviado sem lote em `BPeRecepcaoEvento`/`bpeRecepcaoEvento`. `Id` com `nSeqEvento` em 2 dígitos (`ACBrBPeEnvEvento.pas:215`). Sucesso é 135 ou 136 com `retEventoBPe`. Sem evento base: só há um evento.
- Sem header SOAP (`bpeCabecMsg`) em consulta e evento, como no status: MG aceitou.
- Testes: `test/bpe/evento.test.ts` (5 offline + 2 reais com `BPE_CHAVE`, `BPE_NPROT`, `BPE_CANCELAR=1`).
- Real em homologação MG: consulta do `…231936` devolveu 100. Emitido o `…019998` (nProt `<nProt>`) só para cancelar: cancelamento 135, nProt do evento `<nProt>`; a consulta seguinte devolveu 101 com 1 evento.
- `npm test`: 157 passam, 16 pulados. `typecheck` limpo.

### Parte 05: DABPe TM (2026-11-16)
- `src/bpe/dabpe.ts`: `gerarDABPeTM(xml, { logo?, municipios?, nomeLinha?, cancelamento? })` → PDF, de `bpeTMProc` ou `BPeTM` sem protocolo. `montarDados` (exportado como `montarDadosDABPe`) lê o XML. Layout próprio numa tabela de uma coluna, Helvetica, sem rodapé de marca.
- `cancelamento` aceita os dados do evento ou o `procEventoBPe` (110111).
- URL de consulta e QR Code montados do `.ini` (`URL-ConsultaBPe`, `URL-QRCode` de `BPe_<UF>`), como o `GetURLQRCode` do ACBr. O `sign` da contingência entrou com `planos/contingencia/`. QR pelo `qr` nativo do pdfmake.
- Viagem não se parte entre páginas (`dontBreakRows`).
- Testes: `test/bpe/dabpe.test.ts` (4). Grava em `saida/` `DABPeTM-referencia.pdf`, `DABPeTM-cancelado.pdf` e `DABPeTM-paginas.pdf` (3 páginas). Os dois BP-e reais também ganharam `saida/<chave>-dabpe.pdf`.
- 2026-11-16: o usuário aprovou no olho os 3 PDF (autorizado real, cancelado real e paginado).
- O texto do PDF não é conferido no PDF (fontes padrão saem compactadas): a chave em grupos, URLs e faixas são conferidas no modelo de `montarDados`, como no DACTE.

### Parte 06: acabamento (2026-11-16)
- `npm run build` gera `dist/bpe/` (JS e `.d.ts`); `import('acbrjs/bpe')` expõe as 13 funções.
- `CLAUDE.md` da raiz: BP-e TM no "O que é", estrutura, fluxo da autorização, 4 sintomas (231, 414, 700, DABPe com código IBGE), certificado e variáveis `BPE_*`, glossário. Em "O que NUNCA fazer": `BPE_EMITIR`/`BPE_CANCELAR` em loop, certificado do BP-e em produção e a chave reservada `…231936`.
- `src/`, `test/`, `schemas/` e `data/CLAUDE.md`: o BP-e em cada tabela. Corrigido em `schemas/CLAUDE.md` o caminho `<acbr>` que tinha virado caractere de controle.
- `README.md`: exemplo de ponta a ponta (status, autorizar, DABPe, consultar, cancelar, DABPe cancelado), coluna do BP-e TM na tabela de resultados. O exemplo passou no `tsc` e o XML dele passou no XSD; não foi enviado à SEFAZ.
- `npm test`: 161 passam, 16 pulados. `typecheck` e `build` limpos.
- Fica para outro trabalho: a rota na camada de regras do cliente.

## Sincronizações com o ACBr

Histórico das rodadas em `.claude/skills/atualizar-acbr/HISTORICO.md`.

- **r49082 → r49415 (2026-11-27), NT 2026/004 v1.01:** XSD `bpeTiposBasico` e `DFeTiposBasicos` copiados. Portados `emit/tpRegimeIBSCBS`, `IBSCBS/gTribSN`, `IBSCBSTot/gTribSN` e `vTotDFe` obrigatório com `IBSCBSTot`, saindo `0.00` na gratuidade (ACBR-10278). Ficaram fora: `gMultaJuros` e `Comp/IE`, que são do BP-e de passagem, e `ide/indFornecimento`, que está no XSD do TM mas o ACBr não gera.
- **r49415 → r49538 (2026-12-03), NT 2026/005:** o CRT e o `tpRegimeIBSCBS` do emitente decidem os grupos (`regrasSN` em `src/comum/util.ts`, como o `fggPelasRegrasNT` padrão do ACBr). Simples (CRT 1) sem regime perde o `gIBSCBS`; `gIBSSN`/`gCBSSN` saem, mesmo zerados, só com CRT 1 ou 2 sem regime e CRT 3 com regime 2 ou 3, e o `gTribSN` informado fora disso é descartado. `pDevTrib` passou a 4 casas. O `gTribSN` do total segue as mesmas regras, com zeros. O `gTribSN` zerado não foi enviado à SEFAZ.
- **r49538 → r49825 (2026-12-16):** O padrão do ACBr passou a `fggSomentegIBSCBS` (a NT 2026/005 foi prorrogada e o `gTribSN` reprovava): `gIBSCBS` sempre, `gTribSN` nunca. `regrasSN` segue o padrão novo; as regras da NT ficam em `emit.regrasNT2026005: true`. Muda a saída do Simples Nacional. O writer do ACBr passou a gerar `bpeTMProc`, como nós (o desvio da raiz acabou). Sem teste real: falta o cadastro `BPE_*` no `.env`. Ficaram fora: o evento 112140 (fornecimento não realizado) e a leitura do BP-e.

## Desvios em relação ao ACBr

| Ponto | ACBr | Nós |
|---|---|---|
| `idEqpCont` e `nViagem` | Omite o atributo se zero | Sempre gera. O XSD exige |
| `ide/modal` | Gera no TM | Igual. Não é desvio |
| `infAdFisco` do item | Dentro de `ICMS` | Irmão de `ICMS` dentro de `imp`, como o XSD |
| `ICMSSN/CST` | `SN` (`CSTICMSToStr`) | `90`, o único valor do XSD |
| `emit/IM` e `emit/CNAE` | Sempre gera, mesmo vazios | Opcionais em par: um exige o outro |
| `UFFimViagem`, `det/cMunFim`, `enderEmit/CEP` | Sempre gera | Opcionais, como no XSD |
| `IBSCBSTot` sem valores | Gera zerado se algum item tem `IBSCBS` | Lança `ErroDFe validacao`: total zerado seria silencioso |
| `gIBSCBS` ajustes (`gDif`, `gDevTrib`, `gRed`) e `gEstornoCred` | Saem se algum valor > 0 | Saem se o objeto foi informado (igual ao CT-e) |
| SOAPAction da autorização fora de MG e GO | Só o namespace do serviço, sem `/bpeRecepcaoTM` (`ACBrBPeWebServices.pas:640-646`) | Sempre `<namespace>/<acao>`. Decidir na parte 03 se outra UF precisar |

## Desvios em relação ao plano

- Parte 05: com mais de um `detBPeTM`, a identificação (linha, veículo, UF) abre o bloco de cada equipamento e não repete no topo da página; o layout de origem só lia um. Com um só, repete como no plano.
- Parte 04: o plano pedia `cancelar({ …, cert })`. O `cert` ficou como 2º argumento, `cancelar(pedido, cert)`, igual ao CT-e. `cnpj` é opcional (sem ele, o da chave).
- Parte 01: o plano pedia erro para "uma UF que cai em `SVAN`". Não existe: `BPe_SVAN_*` redireciona para `BPe_SVRS_*`, que tem `BPeRecepcaoTM`. Toda UF resolve a URL. O teste de erro usa o autorizador `AN` (chaves vazias, sem `Usar=`), e o `MA` (via `SVAN`) ficou como caso que resolve no SVRS.

## BP-e TM emitidos em homologação

Os XML e PDF emitidos ficam em `saida/`, fora do git. Os que não podem ser cancelados estão em `saida/reservadas.txt`.

## Pendências e perguntas em aberto

- Credenciamento do CNPJ do certificado do BP-e em MG: não confirmado.
- ICMS tributado (`ICMS00`) no TM: a SEFAZ-MG homologação devolveu 700 (H35) com a base fechando. Não testado com `ICMS20`/`ICMS90`. Rever se um cliente emitir TM tributado.
- Outro emissor soma `vIBS + vCBS` em `vBCIBSCBS`; não portado, aqui o total vem pronto.
- SOAPAction sem sufixo fora de MG e GO (ver Desvios): não implementado.
