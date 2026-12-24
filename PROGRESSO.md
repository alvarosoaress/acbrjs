# Progresso

O plano completo está em `PLANO.md`. Cada sessão começa lendo este arquivo e termina atualizando-o.

## Feito

### Parte 1: base e utilitários (2026-11-11)

- Projeto Node + TypeScript. Os testes rodam com `npm test` e a checagem de tipos com `npm run typecheck`.
- O Node executa `.ts` direto, sem `tsx`, por isso o `package.json` exige Node 22.18 ou mais novo.
- `schemas/` tem os 19 XSD da versão 4.00 usados pelo CT-e OS, pelo status, pela consulta e pelo evento de cancelamento.
- `data/ACBrCTeServicos.ini` foi copiado do ACBr sem alteração.
- `test/XMLCompleto_CTeOS_400.xml` é o XML de referência gerado pelo ACBr.
- `src/model.ts` tem os tipos de todos os grupos do CT-e OS 4.00, menos IBS/CBS.
- `src/util.ts` tem estas funções:
  - `gerarChave`;
  - `modulo11`;
  - `gerarCCT`;
  - `dataHoraUF`;
  - `dec`;
  - `limparTexto`.
- 7 testes passam. A chave do XML de referência é reproduzida.

### Parte 2: XML do CT-e OS sem IBS/CBS (2026-11-11)

- `src/xml.ts` tem `tag` e `grupo`:
  - `tag` limpa o texto, escapa `& < > "` e omite o opcional vazio ou com number 0;
  - `tag` lança erro se um campo obrigatório vier vazio;
  - `grupo` sem filhos é omitido.
- `src/gerar.ts` tem `gerarCTeOS(cte): string`. Ele devolve o XML sem declaração `<?xml?>`, sem `infCTeSupl` e sem `Signature`.
- A chave fica só no `Id="CTe…"` do XML. Com `cCT` ausente, cada chamada sorteia outro código; a parte 4 deve tirar a chave do `Id`.
- `xmllint-wasm` 5.3.0 entrou como dependência de desenvolvimento.
- 12 testes passam:
  - o XML gerado é idêntico à referência do ACBr, sem `infCTeSupl` e `Signature`;
  - a saída passa no `cteOS_v4.00.xsd` e o `rodoOS` passa no `cteModalRodoviarioOS_v4.00.xsd`;
  - transporte de valores não tem `infModal` e passa no XSD.
- O XML de referência do ACBr reprova no XSD em dois campos. Os testes de XSD trocam esses valores:
  - `infRespTec/email` = `email@mail`;
  - `prop/IE` com 15 dígitos.
- O XSD exige `Signature`. Os testes validam com a `Signature` vazia da referência.

### Parte 3: IBS/CBS da reforma tributária (2026-11-11)

- O modelo e o gerador ganharam os campos da reforma que o XSD 4.00 do CT-e OS aceita:
  - em `ide`: `gCompraGov`, `tpPagAnt` e `gPagAntecipado`;
  - em `imp`: `IBSCBS` e `vTotDFe`;
  - `pgtoVinc`, entre `imp` e `infCTeNorm`.
- `IBSCBS` tem `gIBSCBS` (`gIBSUF`, `gIBSMun`, `gCBS`, com `gDif`, `gDevTrib`, `gRed` e `gALCZFMCBS`), `gTribRegular`, `gTribCompraGov` e `gEstornoCred`.
- Percentuais saem com 4 casas e valores com 2, como no ACBr.
- Com `IBSCBS` informado, `vTotDFe` é obrigatório.
- Como no ACBr, `gIBSCBS` só sai com CST 000, 200 ou 222. Com outro CST o grupo é descartado sem erro.
- Tudo é opcional no modelo, como no XSD. 16 testes passam, entre eles um CST 000 e um com todos os grupos opcionais, os dois validados no XSD.
- **Obrigatoriedade incerta:** não confirmei em fonte oficial se o grupo é obrigatório hoje. Pela NT 2025.001, o IBS/CBS seria exigido em homologação desde 03/11/2025 e em produção desde jan/2026. Blogs de 2026 citam um Ato Conjunto RFB/CGIBS de 31/07/2026 que teria suspendido ou reescalonado essa exigência. Conferir no portal do CT-e antes de emitir em produção.

### Parte 4: certificado, assinatura e QR Code (2026-11-11)

- Entraram `xml-crypto` 6.4.0 e `node-forge` 1.4.3 como dependências, e `@types/node-forge` para desenvolvimento.
- `src/certificado.ts` tem `lerCertificado(pfx, senha, agora?)`:
  - devolve a chave e o certificado em PEM, e a validade;
  - escolhe, na cadeia do PFX, o certificado que casa com a chave privada;
  - lança erro com senha errada, certificado vencido ou ainda não válido.
- `src/assinar.ts` tem `assinar(xml, elemento, cert)`. Usa RSA-SHA1, digest SHA-1 e C14N inclusivo. A `Signature` sai sem prefixo, como último filho da raiz, só com o certificado do titular.
- `src/servicos.ts` tem `lerChave(modelo, uf, tpAmb, chave)`. Ela lê o `.ini` e segue os `Usar=`, com proteção contra ciclo. A parte 5 ainda precisa acrescentar a busca por versão (`<Servico>_<versao>`).
- `src/qrcode.ts` tem:
  - `chaveDoXML`, que tira a chave do `Id`;
  - `urlQRCode`, que usa a seção `CTe_<UF>_<P|H>`;
  - `adicionarQRCode`, que põe `infCTeSupl` com CDATA entre `infCte` e `Signature`, depois de assinar.
- `test/apoio.ts` guarda o modelo de referência e a validação XSD usados pelos testes.
- 23 testes passam sem certificado real; com ele, 24:
  - a assinatura é verificada pelo `xml-crypto` e falha se o XML for alterado;
  - o `DigestValue` bate com um SHA-1 calculado à parte sobre o `infCte` canonicalizado;
  - com assinatura e QR Code zerados, o documento é idêntico ao XML do ACBr;
  - o documento assinado passa no XSD.
- Os testes usam um PFX autoassinado com 3DES, gerado na hora.
- O teste com certificado real roda com `CTE_PFX=<caminho> CTE_PFX_SENHA=<senha> npm test` e fica pulado sem essas variáveis. Ele passou com o certificado de testes (ver abaixo).
- **Não comparado com o ACBr:** assinar o mesmo XML no ACBr para comparar o `DigestValue` não foi feito.

### Parte 5: endereços, cliente SOAP e status do serviço (2026-11-11)

- `src/servicos.ts` ganhou `urlServico(uf, tpAmb, servico, versao = '4.00')`:
  - parte da seção `CTeOS_<UF>_<P|H>` e segue os `Usar=`;
  - sem a versão exata, usa a maior versão que não passe da pedida, como o ACBr;
  - as chaves do `.ini` ignoram maiúsculas, como no INI do Delphi.
- `src/soap.ts` tem `chamar({ url, servico, acao, corpo, cert, timeoutMs })`:
  - monta o envelope `soap12` sem header, com `cteDadosMsg`;
  - envia `Content-Type: application/soap+xml; charset=utf-8` e `SOAPAction` separado;
  - devolve o conteúdo de `<…Result>`;
  - lança erro em HTTP diferente de 200 e no tempo esgotado (30 s por padrão).
- `src/status.ts` tem `statusServico(uf, tpAmb, cert)`. Devolve `cStat`, `xMotivo`, `tMed`, `dhRecbto`, `xObs`, o XML e `emOperacao` (cStat 107).
- `lerTag` em `src/xml.ts` lê tags simples das respostas.
- 27 testes passam sem certificado real e 2 ficam pulados; com ele, 29 passam.
- **Teste real em homologação:** o status respondeu 107 em SP, RS (SVRS), MG, PR, MT e MS com o certificado de testes.
- **Raiz ICP-Brasil:** os servidores da SEFAZ usam certificados da raiz ICP-Brasil v10, que o Node não traz.
  - O cliente confia nas CAs do Node e nas do sistema. O Windows já traz essa raiz.
  - Em Linux ou contêiner, aponte `NODE_EXTRA_CA_CERTS` para o PEM da raiz.

### Parte 6: envio do CT-e OS (2026-11-11)

- `src/autorizar.ts` tem `autorizar(cte, { cert, validarXSD?, timeoutMs? })`:
  - gera, assina, põe o QR Code e, se pedido, valida no XSD;
  - compacta com gzip, codifica em base64 e recusa mensagem acima de 500 KB;
  - envia a `CTeRecepcaoOSV4` (`cteRecepcaoOS`).
- O retorno traz `{ autorizado, cStat, xMotivo, nProt, chave, xmlAssinado, xmlProc, xmlRetorno }`:
  - `autorizado` vale para cStat 100 ou 150 do protocolo;
  - rejeição volta como resultado, não como exceção;
  - `xmlProc` é o `cteOSProc`: o XML assinado mais o `protCTe` exatamente como veio.
- `lerRetorno(xmlRetorno, xmlAssinado)` faz a leitura e pode ser testado sem rede.
- `src/xsd.ts` tem `validarXSD` e `validarCTeOS`, que também valida o `rodoOS`. Por isso o `xmllint-wasm` virou dependência normal.
- O certificado autoassinado dos testes ficou em `test/apoio.ts` (`pfxDeTeste`).
- 30 testes passam e 3 ficam pulados sem variáveis de ambiente.
- A emissão real só roda com `CTE_EMITIR=1`, para não emitir a cada `npm test`:

```
CTE_EMITIR=1 CTE_PFX=<pfx> CTE_PFX_SENHA=<senha> CTE_UF=MG CTE_IE=12345678901 CTE_CMUN=3106200 CTE_XMUN="BELO HORIZONTE" node --test --test-name-pattern=emite test/autorizar.test.ts
```

- O `cteOSProc` autorizado fica em `saida/` (ignorado pelo git).

**Emissão real em homologação (MG, série 888): autorizada.**

| chave | nProt | situação |
|---|---|---|
| `<chave>` | `<nProt>` | autorizado, cteOSProc não salvo |
| `<chave>` | `<nProt>` | autorizado, salvo em `saida/` |

- O `digVal` da SEFAZ bateu com o `DigestValue` local.
- O `cteOSProc` real passa no `procCTeOS_v4.00.xsd`.
- Rejeições de regra de negócio que apareceram até a autorização (todas corrigidas no teste):
  - 757: tomador obrigatório em transporte de pessoas;
  - 839: `NroRegEstadual` obrigatório no transporte de pessoas em operação interna;
  - 837: `dhViagem` obrigatório no fretamento eventual;
  - 310: IBS/CBS não informado.
- **IBS/CBS obrigatório em MG homologação:** a rejeição 310 responde, para MG, a dúvida da parte 3. Outras UFs não foram testadas.
- Houve mais 4 envios rejeitados com série 888, nCT 794403124, 794403134, 794403143 e 794403150. Rejeitados não precisam de cancelamento.

### Parte 7: consulta e cancelamento (2026-11-11)

- `src/consultar.ts` tem `consultar(chave, tpAmb, cert)`:
  - envia `consSitCTe` a `CTeConsultaV4` (`cteConsultaCT`), com a UF tirada da chave;
  - devolve `cStat`, `xMotivo`, `nProt`, o `protCTe` e os `procEventoCTe` como vieram.
- `src/cancelar.ts` tem `cancelar({ chave, nProt, xJust, tpAmb, nSeqEvento?, dhEvento? }, cert)`:
  - monta o `eventoCTe` com `Id="ID110111<chave><nSeq com 3 dígitos>"`, e tira CNPJ e `cOrgao` da chave;
  - recusa `xJust` fora de 15 a 255 caracteres, depois de limpar o texto;
  - assina `infEvento` e envia a `CTeRecepcaoEventoV4` (`cteRecepcaoEvento`), sem compactar;
  - no MT, o envelope usa o prefixo `soap:`;
  - `sucesso` vale para cStat 134, 135 ou 136, e só então monta o `procEventoCTe`.
- `chamar` ganhou o parâmetro `prefixo`.
- 35 testes passam e 5 ficam pulados sem variáveis de ambiente.
- O evento passa no `eventoCTe_v4.00.xsd` e no `evCancCTe_v4.00.xsd`. O `procEventoCTe` montado passa no `procEventoCTe_v4.00.xsd`.
- Os testes reais exigem chave de série 888. Comandos:

```
CTE_PFX=<pfx> CTE_PFX_SENHA=<senha> CTE_CHAVE=<chave> node --test --test-name-pattern="consulta real" test/evento.test.ts
CTE_PFX=<pfx> CTE_PFX_SENHA=<senha> CTE_CHAVE=<chave> CTE_NPROT=<nProt> CTE_CANCELAR=1 node --test --test-name-pattern="cancelamento real" test/evento.test.ts
```

**Testes reais em homologação (MG, série 888): passaram.**

| chave | antes | ação | depois |
|---|---|---|---|
| `<chave>` | 100 autorizado | cancelado, protocolo do evento `<nProt>` (cStat 135) | 101 cancelamento homologado, 1 evento |
| `<chave>` | 100 autorizado | nenhuma | segue autorizado |

- **Critério de pronto do plano atingido:** emitir, consultar e cancelar um CT-e OS rodoviário em homologação, só pelo código Node.
- O `procEventoCTe` do cancelamento real não foi salvo em arquivo.

### Parte 8: acabamento (2026-11-11)

- `src/erros.ts` tem `ErroCTe` com `tipo`. Todo erro do código usa essa classe:
  - `certificado`;
  - `validacao`;
  - `tempo`;
  - `conexao`, com dica de `NODE_EXTRA_CA_CERTS` quando a raiz ICP-Brasil falta;
  - `sefaz`, para HTTP diferente de 200 ou resposta sem `…Result`.
- Rejeição com cStat continua no resultado, não em exceção.
- `src/avisos.ts` tem `verificar(cte)`, e `autorizar` devolve `avisos`. Ele confere:
  - CNPJ e CPF (emitente, tomador, proprietário, `autXML`, responsável técnico);
  - código IBGE de município, com as exceções do ACBr;
  - dígito, UF e mês das chaves referenciadas.
- **A IE não é conferida.** O ACBr tem um algoritmo por UF; ficou de fora. A SEFAZ rejeita IE inválida.
- `src/index.ts` reexporta a API pública.
- `README.md` traz requisitos, um exemplo de ponta a ponta, a tabela de resultados e de erros, e como rodar os testes. O exemplo passa na checagem de tipos.
- 39 testes passam (44 com o DACTE) e 5 ficam pulados sem variáveis de ambiente.

### Documentação para agentes (2026-11-11)

- `CLAUDE.md` na raiz, em `src/`, `test/`, `schemas/` e `data/`, no modelo dos `.md` do projeto hiroshima: visão geral, regras de ouro, diagnóstico por sintoma, o que não fazer sem aprovação, glossário, e por pasta o propósito, os pontos de atenção e como modificar.

### DACTE OS em PDF (2026-11-11)

- `gerarDACTE(xml, opcoes)` em `src/dacte.ts` + `src/dacteLayout.ts`: DACTE OS que copia o `TfrmDACTeRLRetrato` (Fortes) do ACBr com as coordenadas do `.dfm`.
- Aceita `cteOSProc` ou `CTeOS` sem protocolo; recusa outro modelo com `ErroCTe('validacao')`.
- XML lido com `@xmldom/xmldom` (já vinha com o `xml-crypto`), rodapé pela opção `sistema`, sem contingência (tpEmis sempre 1).
- Conferido no olho com o `cteOSProc` real de MG e com o XML do ACBr.

### Biblioteca e carta de correção (2026-11-11)

- O pacote virou biblioteca: `npm run build` (`tsconfig.build.json`) gera `dist/` com JS e `.d.ts`; `exports` aponta para `dist/index.js`; `prepare` compila no `npm install`. `files`: `dist`, `schemas`, `data` (lidos por caminho relativo a `dist/`).
- `servidor.ts` fica fora do build: é o servidor de exemplo deste repositório.
- Carta de correção (`cce.ts`, evento 110110), com `evCCeCTe_v4.00.xsd` copiado do ACBr. `nroItemAlterado` sai com 2 dígitos, como no ACBr.
- `cancelar.ts` ganhou `gerarEvento` e `enviarEvento`, usados pelo cancelamento e pela CC-e.
- `autorizar` ganhou `antesDeEnviar`.
- Novos exports para camadas de regras: `lerTag`, `dataHoraUF`, `ufDoCodigo`, `codigoDaUF`, `validarXSD`.
- Primeira camada de regras de cliente, num repositório à parte, com `"acbrjs": "file:../acbrjs"`.

### Estrutura para mais de um documento (2026-11-12)

Preparação para a NF-e. Sem mudança no XML gerado: os 47 testes sem rede seguem verdes, e a camada de regras passa sem alteração.

- `src/` dividido em `comum/` (certificado, assinatura, XML, utilitários, erros, SOAP, `.ini`, XSD) e `cte/` (o resto). Os testes continuam em `test/`, sem subpastas.
- XSD movidos para `schemas/cte/`. O CT-e e a NF-e repetem nomes de arquivo, e o xmllint carrega a pasta inteira. `validarXSD` agora recebe `'cte/<arquivo>.xsd'`.
- `chamar` recebe `doc` (`'cte'` ou `'nfe'`), que define o namespace do WSDL e o `<doc>DadosMsg`.
- `urlServico` recebe o modelo (`'CTeOS'`). O `.ini` é escolhido pelo modelo (`ARQUIVO` em `comum/servicos.ts`).
- `ErroCTe` passou a se chamar `ErroDFe`, com `name` `'ErroDFe'`. A raiz ainda exporta `ErroCTe` como apelido, e `instanceof` funciona com os dois.
- O tipo `UF` saiu de `cte/model.ts` e foi para `comum/util.ts`. `gerarCCT` passou a se chamar `gerarCodigo`, e `gerarChave` usa `numero` e `codigo` no lugar de `nCT` e `cCT`.
- Novo subcaminho `acbrjs/cte`. A raiz `acbrjs` continua exportando o CT-e. Cada documento novo terá só o próprio subcaminho.

### Teste de carga e limite por certificado (2026-12-01)

Teste de estresse em MG homologação (série 887, projeto à parte, k6): a SEFAZ atende ~5,5 CT-e/s por emitente. Daí o limite de 5 chamadas por certificado em `chamar` (ver §Desvios).

### PDF em worker thread (2026-12-01)

Com 400 CT-e em 4 s e 96 DACTE/s no mesmo processo, todos foram autorizados, mas o PDF prendia o event loop por até 751 ms e a emissão caiu para 2,9 CT-e/s.

- `gerarDACTE`, `gerarDANFE` e `gerarDABPeTM` rodam numa worker thread (`src/comum/threads.ts`). A API não mudou. As versões `desenhar*` fazem o mesmo na thread atual.
- Grupo de `núcleos - 1` threads, de 1 a 4. Cada thread com heap de 96 MB (velha) e 16 MB (nova): sem o teto, 4 threads somaram ~1 GB de RSS; com ele, ~350 MB estáveis em 6.000 DACTE, a ~280 DACTE/s.
- 40 DACTE simultâneos prendem o event loop por ~16 ms na thread, contra ~540 ms sem ela.
- O teste de 400 CT-e não foi repetido depois da mudança.

### Raiz ICP-Brasil embutida (2026-12-01)

- A raiz ICP-Brasil v10 vai em `data/icp-brasil-v10.pem` e entra nas CAs de `chamar`. Em Linux não é mais preciso `NODE_EXTRA_CA_CERTS`.
- Conferido num Ubuntu sem a raiz no sistema e sem a variável: status de SP e da SVRS em homologação, 107.

### Intermediária SERPRO embutida (2026-12-04)

- A homologação do Ambiente Nacional (`hom1.nfe.fazenda.gov.br`) passou a mandar só o certificado do servidor. A distribuição DF-e falhava com `UNABLE_TO_VERIFY_LEAF_SIGNATURE` em Windows e Linux.
- A intermediária `AC SERPRO AR46 OV TLS CA 2025` vai em `data/serpro-ar46-ov-tls-ca-2025.pem` e entra nas CAs. A raiz dela (GlobalSign Root R46) já vem no Node.
- A dica de `NODE_EXTRA_CA_CERTS` agora aparece também para `UNABLE_TO_VERIFY_LEAF_SIGNATURE`.

## Próximo passo

O plano está completo. Pendências conhecidas:

- conferir IE nos `avisos`, se fizer falta;
- testar o IBS/CBS em outras UFs;
- DACTE dos eventos (cancelamento e CC-e);
- salvar o `procEventoCTe` nos testes reais de cancelamento, como já é feito com o `cteOSProc`.

## NF-e

A NF-e modelo 55 tem plano, estado, desvios e notas emitidas próprios em [`planos/nfe/PROGRESSO.md`](planos/nfe/PROGRESSO.md). Concluída em 2026-11-12: emitida, consultada e cancelada em homologação (MG, série 888), com DANFE do `nfeProc`.

## Sincronizações com o ACBr

Histórico das rodadas em `.claude/skills/atualizar-acbr/HISTORICO.md`.

- **r49082 → r49415 (2026-11-27), NT 2026/004 v1.01:** XSD `cteTiposBasico` e `DFeTiposBasicos` copiados. Portados `ide/gMultaJuros`, `emit/tpRegimeIBSCBS` e `IBSCBS/gTribSN`. Ficaram fora: `dhCont`/`xJust` e `sign` do QR Code na contingência (`tpEmis` 2 e 4), o CT-e simplificado e o DACTE do simplificado.
- **r49415 → r49538 (2026-12-03), NT 2026/005:** o CRT e o `tpRegimeIBSCBS` do emitente decidem os grupos (`regrasSN` em `src/comum/util.ts`, como o `fggPelasRegrasNT` padrão do ACBr). Simples (CRT 1) sem regime perde o `gIBSCBS`; `gIBSSN`/`gCBSSN` saem, mesmo zerados, só com CRT 1 ou 2 sem regime e CRT 3 com regime 2 ou 3, e o `gTribSN` informado fora disso é descartado. `pDevTrib` passou a 4 casas. Ficou fora a opção do ACBr de ligar ou desligar a regra (`fggNunca`/`fggSempre`): ninguém pediu. O `gTribSN` zerado não foi enviado à SEFAZ.
- **r49538 → r49825 (2026-12-16), NT 2026.004 v1.02:** XSD `cteTiposBasico` (padrão do `TEmail`) e `DFeTiposBasicos` copiados. O padrão do ACBr passou a `fggSomentegIBSCBS` (a NT 2026/005 foi prorrogada e o `gTribSN` reprovava): `gIBSCBS` sempre, `gTribSN` nunca. `regrasSN` segue o padrão novo; as regras da NT ficam em `emit.regrasNT2026005: true`. Muda a saída do Simples Nacional. Um CT-e OS (CRT 3) foi autorizado em MG homologação com o XSD novo. O CRT 1 não foi testado: o titular do certificado é do regime normal (180 na NF-e). Ficaram fora: `dRefPgto` (dutoviário), os eventos 211110/211111 e o FPDF sempre em retrato.

## Desvios em relação ao ACBr

- **Data de emissão:** `dhEmi` é um `Date` (um instante) e sai no fuso da UF. O ACBr usa a hora local da máquina e só acrescenta o fuso. O resultado é o mesmo quando a máquina está no fuso da UF.
- **Horário de verão:** não é tratado, porque acabou em 2019.
- **Quebra de linha em texto:** `limparTexto` troca por espaço. O ACBr permite trocar por um caractere configurável.
- **CNPJ alfanumérico na chave:** letras valem o código ASCII menos 48 no módulo 11. É a regra da Receita, mas não foi comparada com o ACBr.
- **XSD do CT-e OS:** o XSD 4.00 não tem o grupo `fluxo` em `compl`, então ele não está no modelo.
- **IEST do emitente:** o XSD do OS aceita `IEST` e o gerador a emite quando informada. O ACBr nunca a emite no OS.
- **Campo obrigatório vazio:** o gerador lança erro. O ACBr gera a tag vazia e só registra um alerta.
- **Tomador estrangeiro:** o ACBr troca o CNPJ por zeros e o município por `9999999`/`EXTERIOR`/`EX`. Aqui quem chama informa esses valores.
- **`nro` do endereço:** o ACBr pode ajustar o número (`AjustarTagNro`). Aqui sai como veio.
- **INSS obrigatório:** o ACBr exige `vINSS` também quando não há tomador. Aqui só quando o tomador tem CNPJ ou é estrangeiro.
- **`gTribSN`:** entrou no XSD com a NT 2026/004 e no modelo na sincronização r49415. Sai entre `gIBSCBS` e `gEstornoCred`, como no ACBr.
- **`vTotDFe` com `IBSCBS`:** desde r49415 o ACBr o omite quando é zero. Aqui continua obrigatório, porque MG rejeita sem ele (310/531).
- **`gRed` e `gTribCompraGov`:** o ACBr os gera sozinho quando há `pRedutor` em `gCompraGov`. Aqui só saem quando informados.
- **`gALCZFMCBS`:** `tpALCZFMCBS` e `nProcSuframa` são só da NF-e. Desde r49415 o ACBr também deixou de gerá-los no CT-e.
- **Leitura das respostas:** o plano previa `fast-xml-parser`. As respostas lidas até aqui são planas, então `lerTag` com expressão regular basta. Reavaliar se a parte 6 ou a 7 precisar de algo aninhado.
- **mTLS:** o plano previa passar o PFX ao `https.Agent`. O cliente passa a chave e o certificado em PEM, que o `node-forge` já extraiu, porque o OpenSSL 3 pode recusar o PFX.
- **Comparação de `digVal`:** o ACBr pode lançar erro quando o `digVal` difere do `DigestValue`. Aqui não há essa checagem, para não perder o `nProt` de um CT-e já autorizado.
- **Status:** o ACBr considera sucesso cStat 107 ou 113. Aqui `emOperacao` só é verdadeiro com 107, como no plano.
- **Validação do servidor:** o certificado do servidor da SEFAZ é sempre verificado. Não conferi como o ACBr trata isso.
- **DACTE, homologação:** a tarja sai no corpo das observações, não cruzando o título (y 26 em vez de 8).
- **DACTE, CFOP:** a vertical em x 176 do cabeçalho some; a natureza da operação quebra dentro da caixa.
- **DACTE, o que não sai:** `infFretamento` (`tpFretamento`, `dhViagem`), IBS/CBS, `veic/UF` e SUFRAMA. O Fortes do ACBr também não imprime os três primeiros.
- **DACTE, rodapé:** o ACBr imprime o nome do sistema; aqui sai só se `sistema` for informado.
- **CSRT:** `idCSRT` e `hashCSRT` em `infRespTec` não são gerados.
- **Envios simultâneos:** o ACBr não limita. Aqui `chamar` deixa no máximo 5 chamadas por certificado à SEFAZ (`ENVIOS_POR_CERTIFICADO`), e as outras esperam na memória. Teste de carga em MG homologação (2026-12-01, série 887): sem limite, a 20/s a SEFAZ atendeu ~5,5 CT-e/s e 105 de 383 esgotaram os 30 s sem resposta; com o limite, 245 de 245 autorizados. O tempo limite só conta depois de sair da fila. Vale para CT-e, NF-e e BP-e e para todos os serviços.
- **PDF de evento:** `opcoes.cte` de outra chave que não a do `chCTe` do evento lança `ErroDFe('validacao')`. O ACBr casa a chave e, sem par, imprime sem os quadros do CT-e.

## Certificado de testes

- Arquivo e senha ficam fora do repositório (`CTE_PFX`, `CTE_PFX_SENHA`); peça ao usuário se precisar.
- **Regra do usuário: use só em homologação (`tpAmb=2`) e com série 888.**
- O `emit/CNPJ` dos testes reais tem de ser o do titular.
- Dados do emitente para os testes reais (IE, município, CEP) vêm do `.env` ou da linha de comando, nunca do código. Na NF-e, o município tem de ser o do cadastro na SEFAZ-MG.
