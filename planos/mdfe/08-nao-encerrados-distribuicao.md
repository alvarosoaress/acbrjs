# Parte 08: MDF-e não encerrados e distribuição DF-e

**Objetivo:** `consultarNaoEncerrados` (lista os MDF-e abertos de um CNPJ ou CPF, para a camada encerrá-los) e `distribuicaoDFe` do MDF-e (por último NSU e por NSU; por chave fica fora: o ACBr não envia e o XSD não tem o grupo), exportados por `acbrjs/mdfe`. Rota `POST /mdfe/nao-encerrados`.

**Pré-requisito:** partes 01 a 06 prontas em `planos/mdfe/PROGRESSO.md` (`Doc 'mdfe'`, `Chamada.cabecalho`, `.ini` do MDF-e, `src/mdfe/status.ts` como molde do cabeçalho SOAP, rotas `/mdfe/*` e a trava `MDFE_PRODUCAO` em `src/servidor.ts`).

## Ler antes

- `planos/mdfe/00-visao-geral.md`: §Transporte (linhas `MDFeConsNaoEnc` e `MDFeDistDFeInt`), §API HTTP, §Testes reais
- `src/comum/distribuicao.ts` (61 linhas): `gerarDistDFeInt :30-47` (não leva `cUFAutor` sem número; um só entre `ultNSU`/`nsu`/`chave`), `lerRetDistDFeInt :49-61`
- `src/cte/distribuicao.ts`: `gerarDistribuicaoCTe :62-73`, `distribuicaoDFe :75-88`, `lerDocumento :97-134` (molde da leitura dos `docZip`); `test/cte/distribuicao.test.ts` (molde dos testes)
- `src/mdfe/status.ts` e `src/mdfe/consultar.ts` (partes 05): como passam `cabecalho` a `chamar`; copie o mesmo
- `src/comum/soap.ts:60-64` (`extrairResultado`: aceita `<acaoResult>`), `src/comum/servicos.ts:90-101` (`urlServico`)
- `test/nfe/apoio.ts` (`simularSefaz`), `test/apoio.ts` (`pfxDeTeste`, `titular`)

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrMDFe\`:

| Onde | O quê |
|---|---|
| `Base\Servicos\ACBrMDFe.ConsNaoEnc.pas:68-84` | `consMDFeNaoEnc` versão do serviço (3.00): `tpAmb`, `xServ` `CONSULTAR NÃO ENCERRADOS`, `CNPJ` se o documento limpo tem 14 caracteres, senão `CPF` |
| `ACBrMDFeWebServices.pas:2578-2581` | serviço `MDFeConsNaoEnc`, ação `mdfeConsNaoEnc` |
| `:2612-2645` | resposta em `mdfeConsNaoEncResult`; `cStat` 111 (há) e 112 (não há) são sucesso; cada `infMDFe` traz `chMDFe` e `nProt` |
| `:2706-2710` | distribuição: serviço `MDFeDistribuicaoDFe`, ação `mdfeDistDFeInteresse` |
| `:2712-2733` | `DistDFeInt` com `consChMDFe`/`chMDFe` e `cUFAutor` **desligado** (último argumento `False`) |
| `:2735-2800` | resposta `mdfeDistDFeInteresseResult`; sucesso = 137 ou 138; o `switch` só nomeia `schprocMDFe` e `schprocEventoMDFe` (resumos `resMDFe`/`resEvento` estão comentados) |
| `ACBrMDFe.pas:733-765` | `DistribuicaoDFePorChaveMDFe` **não envia nada**: lança "Aguardando a SEFAZ implementar esse recurso" |
| `ACBrMDFeWebServices.pas:525-540` e `:554-566` | `TMDFeWebService`: corpo `mdfeDadosMsg`, header `mdfeCabecMsg`, URL da UF configurada (todas redirecionam ao SVRS pelo `Usar=`) |
| `ACBrMDFeServicos.ini:171-180` e `:191-200` | `MDFeConsNaoEnc_3.00` e `MDFeDistDFeInt_1.00`/`_3.00` em `MDFe_SVRS_P` e `MDFe_SVRS_H` (mesma URL) |

XSD em `<acbr>\Exemplos\ACBrDFe\Schemas\MDFe\`: `consMDFeNaoEncTiposBasico_v3.00.xsd` (versão só `3.00`; `retConsMDFeNaoEnc` com `cUF` e `infMDFe*` de `chMDFe` + `nProt`), `distDFeInt_v1.00.xsd` (versão só `1.00`; **sem `cUFAutor` e sem `consChMDFe`**: só `distNSU` ou `consNSU`) e `retDistDFeInt_v1.00.xsd`. `distMDFe_v3.00` e `leiauteDistMDFe_v3.00` são outro serviço (ambiente autorizador, `indDFe`), que o ACBr não usa: ficam fora.

## Interfaces

- **Consome:** `chamar`, `urlServico`, `UF`, `ErroDFe`, `Certificado`, `lerTag`; `gerarDistDFeInt`/`lerRetDistDFeInt` de `src/comum/distribuicao.ts`.
- **Produz:**
  - `src/mdfe/naoEncerrados.ts`: `interface PedidoNaoEncerrados { uf: UF; tpAmb: '1' | '2'; CNPJ?: string; CPF?: string }` (exatamente um), `gerarConsNaoEnc(p): string`, `consultarNaoEncerrados(p, cert, timeoutMs?): Promise<NaoEncerrados>`, `lerNaoEncerrados(xml): NaoEncerrados`; `NaoEncerrados { cStat: number; xMotivo: string; mdfes: { chave: string; nProt: string }[] }`.
  - `src/mdfe/distribuicao.ts`: `interface PedidoDistribuicaoMDFe { tpAmb: '1' | '2'; uf: UF; cnpjCpf: string; ultNSU?: string | number; nsu?: string | number }`, `gerarDistribuicaoMDFe(p): string`, `distribuicaoDFe(p, cert, timeoutMs?): Promise<DistribuicaoMDFe>`, `lerDistribuicaoMDFe(xml): DistribuicaoMDFe`; `DistribuicaoMDFe { cStat; xMotivo; ultNSU; maxNSU; documentos: DocumentoMDFe[]; xml }`; `DocumentoMDFe` com `tipo` `'procMDFe'` (`resumo: ResumoMDFe { CNPJ?; CPF?; xNome?; IE?; dhEmi?; nMDF?; UFIni?; UFFim?; digVal?; dhRecbto?; nProt?; cStat?: number }`), `'procEventoMDFe'` (`resumo: { tpEvento?; nSeqEvento?; dhEvento?; xEvento?; nProt? }`) ou `'outro'`; `chave?`.
  - `src/mdfe/index.ts`: os dois serviços e os tipos. `src/servidor.ts`: `POST /mdfe/nao-encerrados`.

## Entregas

1. **Não encerrados.** `<consMDFeNaoEnc xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><tpAmb>…</tpAmb><xServ>CONSULTAR NÃO ENCERRADOS</xServ><CNPJ|CPF>…</consMDFeNaoEnc>` (o `xServ` leva o til, UTF-8, é `fixed` no XSD). Documento limpo para `[0-9A-Z]`: 14 caracteres é CNPJ, 11 é CPF, outro tamanho ou os dois informados → `ErroDFe('validacao')` (o ACBr emite `CPF` com qualquer tamanho; o XSD recusaria). `chamar({ doc: 'mdfe', url: urlServico('MDFe', uf, tpAmb, 'MDFeConsNaoEnc', '3.00'), servico: 'MDFeConsNaoEnc', acao: 'mdfeConsNaoEnc', corpo, cert, timeoutMs, cabecalho })`, sem `embrulhar` (o ACBr põe `<mdfeDadosMsg>` direto no corpo). 111 e 112 são sucesso; outro `cStat` volta como resultado, com `mdfes` vazio (regra 7). `mdfes` vem de cada `<infMDFe>` (`chMDFe`, `nProt`).
2. **Distribuição.** `gerarDistDFeInt({ ns: 'http://www.portalfiscal.inf.br/mdfe', versao: '1.00', tpAmb, doc, documento, ultNSU, nsu, tagConsChave: 'consChMDFe', tagChave: 'chMDFe' })`, nunca com `chave`, **sem `cUFAutor`** (o XSD não tem). `tagConsChave`/`tagChave` só preenchem o tipo de `PedidoDistDFeInt`. Regra do documento como a do CT-e (parte 12 do CT-e): até 11 caracteres é `<CPF>` com zeros à esquerda, de 12 em diante `<CNPJ>` completado a 14, mais de 14 ou vazio → `ErroDFe`. `chamar({ doc: 'mdfe', url: urlServico('MDFe', uf, tpAmb, 'MDFeDistDFeInt', '1.00'), servico: 'MDFeDistribuicaoDFe', acao: 'mdfeDistDFeInteresse', … })`, também sem `embrulhar`; o header leva `versaoDados` `1.00`.
3. **Leitura dos `docZip`.** `schema` sem `_vX.XX.xsd`: `procMDFe` (raiz `mdfeProc`; `chave` do `Id="MDFe<44>"`; `emit`, `ide` e `infProt` lidos do trecho de cada grupo, não do primeiro `xNome` do XML) e `procEventoMDFe` (`chave` de `chMDFe`; `nProt` e `xEvento` do `retEventoMDFe`). Qualquer outro `schema` (resumos) vira `'outro'`, com o XML inteiro.
4. **Por chave: fora.** O ACBr não envia (`ACBrMDFe.pas:757-765` lança "Aguardando a SEFAZ implementar") e o `distDFeInt_v1.00.xsd` do MDF-e não tem `consChMDFe`. `PedidoDistribuicaoMDFe` não tem `chave`. Registrar em `PROGRESSO.md` como fora do escopo, não como desvio.
5. **Rota.** `POST /mdfe/nao-encerrados` com `uf`, `tpAmb` e `CNPJ` ou `CPF` (os mesmos nomes do pedido), mais `certificado` e `senha`; passa pela trava `MDFE_PRODUCAO` como as outras `/mdfe/*`. Distribuição segue sem rota (decisão do `00`).
6. **PROGRESSO.md, nota (não desvio):** o ACBr não manda a distribuição ao `AN` (o `DefinirURL` de `:2857-2882` está comentado); usa a UF configurada, que cai no SVRS. Desvios de verdade: documento de 14 ou 11 caracteres no não encerrados; um só entre `ultNSU` e `nsu`.

## Testes

`test/mdfe/naoEncerrados.test.ts` e `test/mdfe/distribuicao.test.ts`, certificado `lerCertificado(pfxDeTeste('1234'), '1234', new Date('2026-11-11T12:00:00Z'))`:

- `não encerrados, pedido`: `gerarConsNaoEnc({ uf: 'MG', tpAmb: '2', CNPJ: '11222333000181' })` é exatamente `<consMDFeNaoEnc xmlns="http://www.portalfiscal.inf.br/mdfe" versao="3.00"><tpAmb>2</tpAmb><xServ>CONSULTAR NÃO ENCERRADOS</xServ><CNPJ>11222333000181</CNPJ></consMDFeNaoEnc>`; com `CPF: '11144477735'`, `<CPF>`; dois documentos, nenhum ou `CNPJ: '123'` → `ErroDFe`. Passa em `consMDFeNaoEnc_v3.00.xsd` (`schemas/mdfe/`).
- `não encerrados, retorno`: `simularSefaz` com `retConsMDFeNaoEnc` 111 e dois `infMDFe` → `mdfes.length === 2`, `mdfes[0].chave` e `nProt` iguais aos do texto; 112 sem `infMDFe` → `mdfes` vazio e `cStat 112`; 215 → `cStat 215`, `mdfes` vazio, sem lançar.
- `não encerrados, envio`: `pedidos[0].url === urlServico('MDFe', 'MG', '2', 'MDFeConsNaoEnc', '3.00')` (host `mdfe-homologacao.svrs.rs.gov.br`); `soapAction` termina em `MDFeConsNaoEnc/mdfeConsNaoEnc"`; o corpo traz `<soap12:Header><mdfeCabecMsg xmlns="http://www.portalfiscal.inf.br/mdfe/wsdl/MDFeConsNaoEnc"><cUF>31</cUF><versaoDados>3.00</versaoDados>` e `<mdfeDadosMsg xmlns="http://www.portalfiscal.inf.br/mdfe/wsdl/MDFeConsNaoEnc"><consMDFeNaoEnc`.
- `distribuição, pedido`: `gerarDistribuicaoMDFe({ tpAmb: '2', uf: 'MG', cnpjCpf: '11222333000181', ultNSU: 7 })` é `<distDFeInt xmlns="http://www.portalfiscal.inf.br/mdfe" versao="1.00"><tpAmb>2</tpAmb><CNPJ>11222333000181</CNPJ><distNSU><ultNSU>000000000000007</ultNSU></distNSU></distDFeInt>` (sem `cUFAutor`) e passa em `distDFeInt_v1.00.xsd`; `nsu: '15'` → `<consNSU><NSU>000000000000015</NSU></consNSU>`; `'1234567'` → `<CPF>00001234567</CPF>`; `ultNSU` e `nsu` juntos e NSU de 16 dígitos → `ErroDFe`.
- `distribuição, retorno`: `simularSefaz` com `retDistDFeInt` 138, `ultNSU` 2, `maxNSU` 5 e três `docZip` (gzip + base64): `procMDFe_v3.00.xsd` (o `REF` do MDF-e com um `protMDFe` 100), `procEventoMDFe_v3.00.xsd` (cancelamento com `retEventoMDFe` 135) e `resMDFe_v1.00.xsd`. Afirma os `tipo` na ordem (`procMDFe`, `procEventoMDFe`, `outro`), `chave` igual à de `chaveDoXML(REF)`, `resumo.CNPJ` igual ao `<emit><CNPJ>` do `REF`, `resumo.UFIni` e `UFFim` lidos do `<ide>`, `resumo.cStat` 100, `resumo.tpEvento` `'110111'` e `resumo.nProt` o do `retEventoMDFe`.
- `distribuição, envio`: `soapAction` termina em `MDFeDistribuicaoDFe/mdfeDistDFeInteresse"`; header `<versaoDados>1.00</versaoDados>`; corpo `<mdfeDadosMsg xmlns="…/wsdl/MDFeDistribuicaoDFe"><distDFeInt`; `urlServico('MDFe', 'SVRS', '2', 'MDFeDistDFeInt', '1.00')` igual à de `'MG'`.
- `rota`: em `test/mdfe/servidor.test.ts`, `/mdfe/nao-encerrados` com `tpAmb: '1'` volta 422 `/MDFE_PRODUCAO/` (e `CTE_PRODUCAO=1` não libera); `CNPJ` e `CPF` juntos volta 422 sem pedido à SEFAZ; com `simularSefaz` volta 200 e `mdfes`.

**Reais** (homologação), com `MDFE_PFX`, `MDFE_PFX_SENHA`, `MDFE_UF`; titular do certificado como documento (`titular(cert).cnpj`):

- `real: não encerrados`: sem flag além das variáveis do certificado (consulta, sem efeito). Afirma `cStat` 111 ou 112 e imprime `cStat`, `xMotivo` e o número de MDF-e abertos. Se vier 111, a lista é o que a parte 06 precisa fechar.
- `real: distribuição por ultNSU 0`, `{ skip: process.env.MDFE_DISTRIBUICAO !== '1' }`: afirma `cStat` 137 ou 138 e imprime `ultNSU`, `maxNSU` e o número de documentos. 656 é falha externa (pendência).

```bash
node --env-file=.env --test --test-name-pattern=real test/mdfe/naoEncerrados.test.ts
MDFE_DISTRIBUICAO=1 node --env-file=.env --test --test-name-pattern=real test/mdfe/distribuicao.test.ts
```

Distribuição: uma execução, nunca em loop nem em CI, nunca em produção.

## Passos

- [ ] Escrever os testes offline e `/mdfe/nao-encerrados`; `node --test test/mdfe/naoEncerrados.test.ts test/mdfe/distribuicao.test.ts test/mdfe/servidor.test.ts`: falham.
- [ ] `src/mdfe/naoEncerrados.ts`, `src/mdfe/distribuicao.ts`, exportar em `src/mdfe/index.ts`, rota em `src/servidor.ts`; ver passar.
- [ ] `npm test` e `npm run typecheck` inteiros.
- [ ] Escrever e rodar os reais (não encerrados; distribuição uma vez).
- [ ] Registrar em `planos/mdfe/PROGRESSO.md`: parte 08, `cStat`/`xMotivo` dos reais, as notas e desvios da entrega 6.
- [ ] `git add src/mdfe/naoEncerrados.ts src/mdfe/distribuicao.ts src/mdfe/index.ts src/servidor.ts test/mdfe/naoEncerrados.test.ts test/mdfe/distribuicao.test.ts test/mdfe/servidor.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem CNPJ, chave, NSU ou protocolo reais (regra 15); commit `feat(mdfe): MDF-e nao encerrados e distribuicao DF-e`.

## Fora desta parte

Guardar `ultNSU` e esperar 1 hora entre consultas (quem chama); rota de distribuição; `distMDFe` e consulta por placa, cadastro de transportador e de frota (há XSD, o ACBr não implementa); encerrar os MDF-e que a consulta lista (parte 06).

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Não encerrados real rodado com `cStat` 111 ou 112 registrado; distribuição real rodada uma vez, com `cStat` ou a pendência em `PROGRESSO.md`.
