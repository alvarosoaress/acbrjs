# Changelog

Mudanças do pacote `acbrjs` por versão. Quebras de compatibilidade vêm primeiro, com o que fazer para migrar. Até a 1.0.0, o histórico está só no `git log`.

## [Não publicado]

### Quebras

- CT-e OS: sai da raiz `acbrjs` e de `acbrjs/cte` e passa para `acbrjs/cteos`, com os mesmos nomes (`gerarCTeOS`, `autorizar`, `gerarDACTE`, `validarCTeOS`…). Troque `from 'acbrjs'` ou `from 'acbrjs/cte'` por `from 'acbrjs/cteos'` nos imports do OS. O comum (`lerCertificado`, `assinar`, `validarXSD`, `ErroDFe`/`ErroCTe`, `lerTag`, `UF`…) continua em `acbrjs`. `acbrjs/cte` fica com os serviços da família (status, consulta, cancelamento, CC-e, QR Code) e recebe o CT-e modelo 57.
- Servidor HTTP: a trava de produção das rotas do OS passa de `CTE_PRODUCAO` para `CTEOS_PRODUCAO`. Renomeie a variável no ambiente do servidor.
- Servidor HTTP: `/consultar` e `/cancelar` recusam com 422 a chave que não seja de CT-e OS (modelo 67).

### Novidades

- Servidor HTTP: `/autorizar` (OS) e `/cte/autorizar` aceitam o XML já assinado em `cte`. A trava de produção segue o `tpAmb` do documento enviado (do XML ou de `cte.ide.tpAmb`) e ignora o `tpAmb` do corpo; antes, o XML em string era sempre bloqueado.
- Servidor HTTP: rotas `/cte/status`, `/cte/autorizar`, `/cte/consultar` e `/cte/cancelar` para o CT-e modelo 57, com a trava `CTE_PRODUCAO`.

## [2.0.0] - 2026-12-16

Sincroniza com o ACBr r49825 (antes r49538).

### Quebras

- CT-e OS, NF-e e BP-e TM: o `gIBSCBS` agora sai sempre e o `gTribSN` nunca, como o padrão novo do ACBr (`fggSomentegIBSCBS`), porque a NT 2026/005 foi prorrogada. Afeta quem emite pelo Simples Nacional (CRT 1). Para manter as regras da NT 2026/005, passe `emit.regrasNT2026005: true`.
- NF-e: `ide.gPagAntecipado` saiu do modelo, porque a regra BC01-10 proíbe o grupo no `ide`. Passe as chaves em `det[].gPagAntecipado`.
- NF-e: `prod.indBemMovelUsado` passou de `boolean` para `'1' | '2' | '3'`. Troque `true` por `'1'`.
- NF-e: `gTransfCred` (CST 800) exige `competApur` (`AAAA-MM`), obrigatório no XSD novo.
- NF-e: no débito de pagamento antecipado (`tpNFDebito` 06), só o ICMS `PrevistoPagtoAntecip` sai; outro tipo de ICMS é descartado.
- NF-e: emitente sem IE também perde o `ICMSUFDest`. Com IE `ISENTO`, na devolução e no crédito 03, o ICMS volta a sair.
- NFS-e: na produção restrita (`tpAmb` 2), a DPS e o pedido de evento saem com `versao="1.02"`. A chave da NFS-e pode trazer letras. Se você valida ou guarda a chave como só dígitos, aceite `[0-9A-Z]`.

### Novidades

- NF-e: grupos novos de IBS/CBS: `gRedBC`, `gCBS.indTransicao408`, `gEstornoCred.dPerda` e `gCredPresOper.xDecPag`. Com `cCredPres` de 01 a 04, um `xDecPag` vazio sai com a declaração padrão.
- NF-e: `det[].DFeReferenciado` em lista (até 99), com `indRefPerda`.
- NF-e: `prod.nDPI` e `prod.identProd`.
- NF-e: `emit.gIdentificacaoAdicional`, `emit.cIndOpCN` (contranota do PR), `dest.cCIBObra` e `dest.gIdentificacaoAdicional`.
- NF-e: `tpNFDebito` 09 (retorno por recusa parcial), que mantém ICMS, IPI, PIS e COFINS.
- NF-e: `IS.pIS` com 4 casas.
- DANFE da reforma: o quadro de informações complementares ficou mais largo, com fonte maior. O texto que não cabe passa para a continuação mais cedo.
- DANFSe: as linhas em branco repetidas na descrição do serviço viram uma só.
- XSD atualizados: `leiauteNFe` e `DFeTiposBasicos` da NF-e, `cteTiposBasico` e `DFeTiposBasicos` do CT-e e os XSD 1.02 da NFS-e na produção restrita. O e-mail do CT-e passou a ter outro formato válido.
