---
name: atualizar-acbr
description: Atualiza o checkout SVN do ACBr e porta para o acbrjs o que mudou desde a última revisão sincronizada (XSD, .ini, gerador, serviços, documentos auxiliares).
disable-model-invocation: true
---

# Atualizar o acbrjs a partir do ACBr (SVN)

O acbrjs é um **porte** do ACBr. Cada rodada traz o **delta** entre a última revisão sincronizada e a `HEAD` do SVN, e nada além dele. A revisão base é a última linha de [`HISTORICO.md`](HISTORICO.md).

## 1. Localizar e atualizar o ACBr

1. Pergunte ao usuário onde está o checkout do ACBr (`AskUserQuestion`, opção recomendada `../acbr`, ao lado deste repositório).
2. `svn info <caminho>`: a URL deve terminar em `/trunk2`. Outra URL: pare e mostre ao usuário.
3. `svn status -q <caminho>`: mudanças locais fazem o `update` mesclar. Havendo alguma, pare e pergunte o que fazer.
4. `svn update <caminho>` e anote a nova revisão (`svn info --show-item revision <caminho>`).

Pronto quando: a revisão nova é conhecida. Igual à base do `HISTORICO.md`? Diga que não há nada a portar e encerre.

## 2. Levantar o delta

O mapa do que o acbrjs usa do ACBr são as tabelas de referência (fonte única; não copie para cá):

| Documento | Tabela | Destino aqui |
|---|---|---|
| CT-e OS | `PLANO.md` §Referências no ACBr | `src/cte/os/` (só do OS) e `src/cte/` (família), `schemas/cte/`, `data/ACBrCTeServicos.ini` |
| CT-e modelo 57 e Simplificado (writer, `ACBrCTeWebServices.pas`, `ACBrCTe.pas`, `EnvEvento.pas`, DACTE retrato, A5 e de evento do Fortes, `DistDFeInt`/`ConsCad` comuns) | `planos/cte/00-visao-geral.md` §Referências no ACBr | `src/cte/` (57 e família), `src/cte/simp/`, `schemas/cte/`, `data/ACBrCTeServicos.ini`, `src/comum/distribuicao.ts` |
| NF-e | `planos/nfe/00-visao-geral.md` §Onde olhar no ACBr | `src/nfe/`, `schemas/nfe/`, `data/ACBrNFeServicos.ini` |
| BP-e TM | `planos/bpetm/00-visao-geral.md` §Referências no ACBr | `src/bpe/`, `schemas/bpe/`, `data/ACBrBPeServicos.ini` |
| MDF-e | `planos/mdfe/00-visao-geral.md` §Referências no ACBr | `src/mdfe/`, `schemas/mdfe/`, `data/ACBrMDFeServicos.ini` |
| NFS-e (só `PadraoNacional`) | `planos/nfse/00-visao-geral.md` §Referências no ACBr | `src/nfse/`, `schemas/nfse/` (+ `homologacao/`) |
| Comum | arquivos `ACBrDFe*.pas`, `ACBrXml*.pas`, `ACBrDFe.RTC.*` e `ACBrComum`/`ACBrDiversos` citados nas três tabelas | `src/comum/`, gerador IBS/CBS de cada documento |

1. Liste os arquivos alterados: `svn diff --summarize -r <base>:<nova>` em `Fontes/ACBrDFe`, `Fontes/ACBrComum`, `Fontes/ACBrDiversos`, `Exemplos/ACBrDFe/Schemas/{CTe,NFe,BPe,MDFe}`, `Exemplos/ACBrDFe/Schemas/NFSe/PadraoNacional`, `Exemplos/ACBrDFe/ACBrCTe/Delphi/Frm_ACBrCTe.pas` (demo do Simplificado) e `Testes/Recursos`.
2. Cruze a lista com as tabelas. Um arquivo fora delas só entra se alterar comportamento que o acbrjs já porta (ex.: nova unit chamada pelo writer).
3. Dispare um subagent por documento (CT-e OS, CT-e 57, NF-e, BP-e, MDF-e, NFS-e, comum), em paralelo. Cada um lê o `svn diff -r <base>:<nova>` dos seus arquivos e devolve cada mudança de comportamento com `arquivo:linha`, o que mudou e o equivalente no acbrjs (`src/...`).

Pronto quando: todo arquivo alterado da lista do passo 1 tem um destino: **portar**, **copiar**, ou **fora do escopo** com o motivo.

Fora do escopo (listas do `CLAUDE.md` da raiz): NFC-e, contingência além da portada (FS-DA do CT-e), modais além do `rodoOS` no OS, anulação e inutilização do CT-e (fora do 4.00), GTV-e, eventos do fisco do CT-e, BP-e de passagem, grupos da NF-e não portados, units de UI/Delphi, relatórios Fortes de outros documentos, outros DF-e (NFS-e de outros provedores, GNR-e…). Mudança de comportamento comum a esses e ao que portamos **entra**.

## 3. Aprovar a triagem

Mostre ao usuário uma tabela: arquivo do ACBr, mudança, destino (portar / copiar / fora), arquivo do acbrjs afetado. Espere aprovação antes de editar. O usuário pode cortar ou acrescentar linhas.

## 4. Aplicar

Uma mudança por vez, com o teste dela verde antes da próxima.

- **`.ini`**: copie o arquivo inteiro do ACBr para `data/`, sem editar. Antes, procure em §Desvios dos `PROGRESSO.md` uma URL corrigida por conta própria; se existir e o ACBr ainda não a tiver, avise o usuário.
- **XSD**: copie os arquivos que já existem em `schemas/<documento>/` e os novos que eles passarem a incluir (`xs:include`/`xs:import`), mantendo o nome do disco. Tipo usado pelo gerador mudou? Ajuste `model.ts` e `gerar.ts` do documento.
- **XML de referência** (`test/cteos/XMLCompleto_CTeOS_400.xml`, `test/cte/XML*_CTe_400.xml`, `test/nfe/*.XML`, `test/bpe/BPeTM-referencia.xml`; `test/cte/CTeSimp-referencia.xml` é escrito à mão, não vem do ACBr): copie a versão nova e rode o teste "gera o mesmo XML do ACBr". Diferença = porte pendente no gerador, não ajuste no teste.
- **`.pas`**: porte seguindo as Regras de ouro do `CLAUDE.md` (ordem do XSD, `tag()`/`grupo()`, `ErroDFe`, TypeScript apagável). Cada regra nova ganha um teste em `test/<documento>/`.
- **DACTE / DANFE / DABPe**: mudança de layout só com o PDF gerado em `saida/` e conferido no olho pelo usuário.
- **Desvio deliberado** do novo comportamento do ACBr: registre em §Desvios do `PROGRESSO.md` do documento.

## 5. Verificar

1. `npm test`, `npm run typecheck` e `npm run build`, todos verdes.
2. Mudou `.ini`, XSD, gerador ou transporte? Ofereça ao usuário o teste real em homologação do documento afetado (`test/CLAUDE.md`). Rode só com o aceite dele, uma vez, `tpAmb=2` e série 888.

Pronto quando: os três comandos passam, e o teste real rodou ou o usuário o dispensou.

## 6. Registrar

1. Acrescente uma linha em [`HISTORICO.md`](HISTORICO.md) com a data, a revisão base, a nova e um resumo.
2. No `PROGRESSO.md` de cada documento tocado, anote o que foi portado e o que ficou fora, citando a revisão.
3. Linhas citadas nas tabelas de referência mudaram de lugar no ACBr? Atualize os números nas tabelas dos arquivos que você portou.
4. Deixe tudo sem commit. Sugira `npm version minor` (comportamento novo) ou `patch` (só `.ini`/XSD) e o `/publicar`, que também escreve a seção do `CHANGELOG.md`.
5. Gere a mensagem de commit e mostre-a num bloco de código, sem commitar. Use o formato do `git log` (`feat: …` em português brasileiro, título curto) e cite as revisões. O corpo, de até 6 linhas, traz uma mudança portada por linha.
