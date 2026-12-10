# Contingência no acbrjs: visão geral

Leia este arquivo no começo de toda sessão da contingência. Ao terminar uma parte, registre em `planos/contingencia/PROGRESSO.md`.

## Contexto

Hoje os três documentos só aceitam `tpEmis: '1'`, porque a contingência ficou fora do escopo. Este plano porta do ACBr toda a contingência que os XSD permitem. Escopo escolhido: CT-e OS, NF-e e BP-e TM; na NF-e, SVC, EPEC e FS-DA/FS-IA. O servidor SVC sai do `tpEmis` do documento, não de uma configuração global como no ACBr.

O que cada XSD aceita (o escopo exato):

| Documento | tpEmis | O que muda |
|---|---|---|
| CT-e OS | `2` offline, `7` SVC-RS, `8` SVC-SP | `dhCont`/`xJust`; QR Code com `sign` no 2; URL do SVC no 7/8; DACTE do 2 sem protocolo |
| BP-e TM | `2` offline | `dhCont`/`xJust`; QR do DABPe com `sign`; aviso no DABPe |
| NF-e 55 | `2` FS-IA, `4` EPEC, `5` FS-DA, `6` SVC-AN, `7` SVC-RS | `dhCont`/`xJust`; URL do SVC; evento EPEC 110140 no AN; 2º código de barras no DANFE |

Fora: CT-e EPEC e FS-DA (o XSD do OS não aceita 4 e 5), `3` SCAN (extinto), `9` (NFC-e), NFS-e (sem contingência), `servidor.ts`.

As partes estão neste arquivo; o que cada uma entregou e os desvios do ACBr vão para `PROGRESSO.md`.

## Decisões de desenho

1. **`dhCont` e `xJust` são opcionais no modelo, com uma regra para os três documentos.** Saem quando informados. São obrigatórios com `tpEmis ≠ 1` e proibidos com `tpEmis = 1`. `xJust` precisa de 15 a 256 caracteres. O XSD diz "informar apenas para tpEmis diferente de 1". O ACBr não valida, e no CT-e só escreve com 2/5. Isso é desvio: registrar.
2. **O `tpEmis` escolhe o servidor na autorização.** CT-e: 7 → `SVC-RS`, 8 → `SVC-SP`. NF-e: 6 → `SVC-AN`, 7 → `SVC-RS`. Os demais vão à UF. EPEC e FS-DA são transmitidos depois, à UF.
3. **Consulta, eventos e status continuam na UF.** Ganham a opção `svc: true`, que manda ao SVC do `tpEmis` da chave (35º dígito). Depois que a SEFAZ desativa o SVC, os eventos vão à UF de origem. Por isso a escolha automática pela chave erraria.
4. **`autorizar` aceita o XML assinado** (`CTeOS | string`, idem NF-e e BP-e). Na contingência o documento é gerado e impresso antes, e transmitido depois com a mesma chave. Regerar sortearia outro `cCT`/`cNF` e criaria outro documento. Com string, `avisos` vem vazio.
5. **`sign` do QR Code** = RSA-SHA1 da chave de 44 dígitos com a chave privada do emitente, em base64, sem URL-encode (`ACBrCTe.pas:366-374`). CT-e: só no `tpEmis 2`. BP-e: em todo `tpEmis ≠ 1` (`ACBrBPe.pas:374-400`).

## Partes

### Parte 1 — comum (`src/comum/`)

- `servicos.ts`: `Autorizador` ganha `'SVC-AN' | 'SVC-RS' | 'SVC-SP'`. As seções já existem nos `.ini` (`CTeOS_SVC-RS_*`, `NFe_SVC-AN_*`…).
- `assinar.ts`: `assinarTexto(texto, cert)` com `crypto.sign('sha1', …, cert.chavePEM)` em base64.
- `util.ts`:
  - `chaveContingencia({ uf, tpEmis, cnpjCpf, valor, icms, st, dia })`: 35 dígitos + DV, pesos `43298765432987654329876543298765432`. Mesmo leiaute no CT-e (`ACBrCTe.pas:592-733`) e na NF-e (`ACBrNFe.pas:413-485`); cada documento monta os campos.
  - `contingencia(ide, uf)`: devolve as tags `dhCont` (via `dataHoraUF`) e `xJust` com a regra da decisão 1, para cada gerador usar.
- Testes: DV da chave de contingência; `sign` conferido com `crypto.verify` e o `certPEM` de teste; seção SVC achada por `urlServico`.

### Parte 2 — CT-e OS (`src/cte/`)

- `model.ts`: `tpEmis: '1' | '2' | '7' | '8'`, `dhCont?: Date`, `xJust?: string`.
- `gerar.ts`: `dhCont`/`xJust` depois de `infPercurso` e antes de `gCompraGov` (XSD `:5478`, writer `:759-772`).
- `qrcode.ts`: `adicionarQRCode(xml, cert?)`; com `tpEmis 2`, acrescenta `&sign=` e exige `cert`.
- `autorizar.ts`: aceita string; URL pelo `tpEmis`.
- `consultar.ts`, `cancelar.ts` (`enviarEvento`), `cce.ts`, `status.ts`: opção `svc`; `statusServico` aceita `Autorizador`.
- `dacte.ts`: `tpEmis 2` sem protocolo → quadro "DADOS DO CT-E" com a chave de contingência formatada e o código de barras dela. Na observação: "DACTE em Contingência - Impresso em decorrência de problemas técnicos." (Fortes `:1299-1330`, `:1946-1950`). A chave usa o `toma` do OS (`ACBrCTe.pas:624-629`); ICMS próprio = `ICMS00.vICMS`, ST = `ICMSOutraUF`.
- Testes: XML do 2/7/8 passa no XSD; QR com `sign` passa no padrão do XSD; regra de `dhCont`/`xJust`; DACTE do 2 gera PDF. O "mesmo XML do ACBr" continua verde.

### Parte 3 — BP-e TM (`src/bpe/`)

- `model.ts`: `tpEmis: '1' | '2'`, `dhCont?`, `xJust?`. `gerar.ts`: depois de `CFOP`, antes de `gCompraGov` (XSD `:1310`).
- `autorizar.ts`: `autorizarTM` aceita string; `consultar`/`cancelar` sem mudança (BP-e TM não tem SVC).
- `dabpe.ts`: `urls()` com `sign` quando `tpEmis ≠ 1`; `gerarDABPeTM` ganha a opção `cert`, exigida nesse caso. O `TBPeTM` não tem `infBPeSupl`: o QR só existe no PDF. Sem protocolo e `tpEmis ≠ 1`: "EMITIDA EM CONTINGÊNCIA" e "Pendente de autorização" (ESC/POS `:168-172`).

### Parte 4 — NF-e: SVC, FS-IA e FS-DA (`src/nfe/`)

- `model.ts`: `tpEmis: '1' | '2' | '4' | '5' | '6' | '7'`, `dhCont?`, `xJust?`. `gerar.ts`: depois de `verProc`, antes de `NFref` (XSD `:290-311`).
- `autorizar.ts`: aceita string; URL pelo `tpEmis` (também o recibo, `NFeRetAutorizacao`).
- `consultar`, `cancelar`, `cce`, `status`: opção `svc`. `inutilizar` e `manifestar` sem mudança.
- `danfe.ts` + `danfeLayout.ts` + `danfeReforma.ts`, como o Fortes (`ACBrNFeDANFeRLRetrato.pas:1135-1185`):
  - `tpEmis ≠ 1`: aviso "DANFE em Contingência - Impresso em decorrência de problemas técnicos";
  - `2`/`5`: 2º código de barras com a chave de contingência e quadro "DADOS DA NF-E";
  - com `dhCont` e `xJust`: linha "Data / Hora da entrada em contingência: … Motivo contingência: …".

### Parte 5 — NF-e: EPEC (`src/nfe/epec.ts`)

- Copiar do ACBr os XSD do EPEC da NF-e (`envEPEC_v1.00.xsd`, `e110140NFe_v1.00.xsd`, `leiauteEPEC_v1.00.xsd`, `retEnvEPEC`, `procEPEC` e o que eles incluírem). Pastas inteiras, sem editar.
- `enviarEPEC(xmlNFeAssinado, cert)`: tira os dados do próprio XML da NF-e (dhEmi, tpNF, IE, dest, vNF, vICMS, vST), para baterem com a nota. Monta o 110140 com `gerarEvento`/`enviarEvento` de `evento.ts`, `cOrgao 91`, `tpAutor 1`, `cOrgaoAutor` = UF do emitente (`ACBr.EnvEvento.pas:617-663`). Vai ao `AN`. Devolve `sucesso`, `nProt`, `xmlProc`.
- DANFE: opção `epec: { nProt, dhRegEvento }`. Sem protocolo da nota → "NÚMERO DE REGISTRO DO EPEC" (Fortes `:1164-1178`).
- Fluxo: gerar e assinar (tpEmis 4) → `enviarEPEC` → imprimir → `autorizar(xml)` na UF quando ela voltar.

### Parte 6 — testes reais e documentação

- Testes reais ligados por `CTE_CONTINGENCIA=1`, `NFE_CONTINGENCIA=1` e `BPE_CONTINGENCIA=1`. Sempre homologação, série 888, MG. Cada um emite um documento e grava em `saida/`:
  - CT-e offline (2) → transmitido à UF;
  - CT-e SVC-SP (8, a SVC de MG);
  - NF-e FS-DA (5) → UF;
  - NF-e EPEC (4) → AN → UF;
  - NF-e SVC-AN (6);
  - BP-e offline (2) → UF.
- `README.md`: seção de contingência com o fluxo "gerar, imprimir, transmitir depois".
- `CLAUDE.md` raiz: tirar "contingência" das listas de fora do escopo; corrigir "`tpEmis: '1'`" em "Nomes que mentem"; linhas novas no guia de diagnóstico. `src/CLAUDE.md`: os módulos e opções novos.
- `planos/contingencia/PROGRESSO.md`: desvios do ACBr (decisões 1–4) e documentos emitidos.
- Versão: `minor` (as mudanças na API só acrescentam). Publicar só com o seu ok.

## Riscos e incertezas

- **SVC em homologação pode estar desativado.** A SEFAZ rejeita quando a UF não ativou o SVC. Nesse caso, o SVC fica testado só no XSD e no envio simulado; anotar em Perguntas em aberto.
- **CT-e SVC com `dhCont`/`xJust`:** o ACBr não os manda no 7/8; nós mandamos. Se a SEFAZ rejeitar, a regra passa a ser por documento.
- **Destino dos eventos depois do SVC:** a opção `svc` deixa a escolha com quem chama. O texto do MOC não foi conferido.
- Os testes reais criam documentos de verdade em homologação. Rodar uma vez cada, nunca em CI.

## Arquivos críticos

`src/comum/{servicos,assinar,util}.ts`; `src/{cte,nfe,bpe}/{model,gerar,autorizar}.ts`; `src/cte/{qrcode,dacte,dacteLayout,consultar,cancelar,cce,status}.ts`; `src/nfe/{danfe,danfeLayout,danfeReforma,consultar,cancelar,cce,status,evento}.ts`; `src/nfe/epec.ts` (novo); `src/bpe/dabpe.ts`; `schemas/nfe/` (XSD do EPEC); `test/**`.

## Verificação

1. Ao fim de cada parte: `npm run typecheck` e `npm test` verdes, com os testes novos.
2. XML de cada `tpEmis` assinado e validado no XSD (`validarCTeOS`, `validarNFe`, `validarBPeTM`); o evento EPEC no `envEPEC`.
3. PDF de cada caso gerado em `saida/` e aprovado no olho: DACTE offline, DANFE FS-DA, DANFE EPEC, DABPe offline.
4. Testes reais da parte 6, uma vez cada, com `node --env-file=.env --test <arquivo>`.
5. `git diff --cached` sem dado real antes de cada commit (regra 15).
