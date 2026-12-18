# Parte 11: acabamento e 3.1.0

**Objetivo:** documentação fechada e a versão 3.1.0 pronta para publicar, com o MDF-e completo em `acbrjs/mdfe`. Nada de código novo, e nada vai ao npm sem o ok do usuário.

**Pré-requisito:** partes 01 a 10 prontas em `planos/mdfe/PROGRESSO.md`, inclusive as aprovações no olho dos PDF (09 e 10) e o critério de pronto do XML (parte 06).

## Ler antes

- `planos/mdfe/PROGRESSO.md` inteiro: desvios, pendências, MDF-e emitidos, variáveis `MDFE_*` que as partes criaram (`grep -rhoE "MDFE_[A-Z_]+" src test | sort -u`)
- `planos/cte/16-acabamento.md` (o molde deste arquivo) e `CLAUDE.md` §Publicar nova versão
- `CLAUDE.md` da raiz (todas as seções), `src/CLAUDE.md` (tabelas por documento, `### cte/`, `### bpe/`), `test/CLAUDE.md` (`### cte/`, `## Testes reais em homologação`), `schemas/CLAUDE.md`, `data/CLAUDE.md`
- `README.md`: `## CT-e (modelo 57) de ponta a ponta` e `### Eventos e distribuição` (molde), `## API HTTP`; `.env.example` (bloco do CT-e 57); `CHANGELOG.md` (seção 3.0.0); `.claude/skills/atualizar-acbr/SKILL.md` (tabela do passo 2 e a lista "Fora do escopo"); `insomnia.json`

## Interfaces

- **Consome:** a API pública de `src/mdfe/index.ts` como as partes 01 a 10 deixaram, as rotas `/mdfe/*` de `src/servidor.ts`.
- **Produz:** só documentação e o teste de entradas.

## Entregas

1. **Conferência da API.** `test/mdfe/entradas.test.ts` (crie, se a parte 01 não criou; molde `test/cte/entradas.test.ts`) lista todos os nomes de valor de `acbrjs/mdfe` (partes 02 a 10) e confere que a raiz `acbrjs` não exporta nenhum deles. Nome novo sem estar na lista falha o teste.
2. **Não é quebra, conferir e registrar.** `git diff v3.0.0 -- src/index.ts` vazio; `git diff v3.0.0 -- src/comum | grep '^-[^-]'` sem linha de exportação, assinatura ou comportamento removido (só linhas trocadas por outras com a mesma API); o teste do `envelope` sem `cabecalho` (parte 01) verde, byte a byte; `Modelo` e `Doc` só ganharam membro e não saem de `src/index.ts`. Se algo quebrar, pare e pergunte ao usuário: a versão deixa de ser `minor`.
3. **`CLAUDE.md` da raiz.**
   - "O que é": MDF-e modelo 58, layout 3.00, raiz `<MDFe>`, os 4 modais, 7 eventos, não encerrados, distribuição, DAMDFE e PDF de evento; o que fica fora (lote assíncrono, `tpEmis` 3, SVC e EPEC, consulta por placa, cadastro, eventos do fisco, IBS/CBS, DAMDFE paisagem). "Contingência": MDF-e offline (`tpEmis` 2). "Estado": data do critério de pronto do MDF-e; "Publicar": sai na 3.1.0 (`minor`).
   - "Como rodar localmente": variáveis `MDFE_*`. Estrutura: `src/mdfe/`, `test/mdfe/`, `schemas/mdfe/`, `data/ACBrMDFeServicos.ini`, `planos/mdfe/`.
   - "Como funciona": fluxo da autorização (`MDFeRecepcaoSinc`, gzip + base64, header `mdfeCabecMsg`, `mdfeProc`), do encerramento (`eventoMDFe` 110112 → `procEventoMDFe`) e de não encerrados.
   - "Regras de ouro": nova regra, `src/mdfe/` importa só de `src/comum/`.
   - Diagnóstico: os sintomas de `PROGRESSO.md` (por exemplo, SOAP Fault sem o header, rejeição de MDF-e aberto na placa, 656 na distribuição).
   - "O que NUNCA fazer": `MDFE_PRODUCAO=1` no servidor, `tpAmb` 1, `MDFE_EMITIR`, `MDFE_EVENTOS`, `MDFE_CONTINGENCIA` e `MDFE_DISTRIBUICAO` em loop ou CI, distribuição em produção, MDF-e de teste deixado aberto.
   - Glossário: MDF-e e `mdfeProc`, `tpEmit`, encerramento, MDF-e não encerrado, DAMDFE, `infMunDescarga`, `infANTT`/`infCIOT`/`valePed`, `procEventoMDFe`. "Nomes que mentem": o que `PROGRESSO.md` achar. "Navegação de docs": `planos/mdfe/PROGRESSO.md`. "Perguntas em aberto": cada pendência de `PROGRESSO.md` (teste real que ficou sem rodar, eventos de pagamento sem MDF-e real, distribuição por chave).
4. **`src/CLAUDE.md`, `test/CLAUDE.md`, `schemas/CLAUDE.md`, `data/CLAUDE.md`:** o MDF-e em cada tabela. Em `src/CLAUDE.md`, uma seção `### mdfe/` com um módulo por linha e a tabela de serviços (chave do `.ini`, ação, resultado), como a do BP-e; a mudança aditiva de `src/comum/` (`Modelo 'MDFe'`, `Doc 'mdfe'`, `Chamada.cabecalho`) em `### comum/`. Em `test/CLAUDE.md`, `### mdfe/` e as variáveis dos testes reais.
5. **`README.md`.** Seção "MDF-e de ponta a ponta": gerar, autorizar, consultar, encerrar, cancelar, DAMDFE; um evento (condutor), não encerrados e distribuição (por NSU; sem consulta por chave); PDF de evento; contingência offline. Na "API HTTP": as rotas `/mdfe/*` (status, autorizar, consultar, cancelar, encerrar, nao-encerrados, damdfe), a trava `MDFE_PRODUCAO` ("uma trava não libera a outra") e o 422 para chave de outro modelo. Os exemplos passam no `tsc`: cole cada um num arquivo temporário em `test/` (sem commitar), rode `npm run typecheck` e apague.
6. **`.env.example`:** bloco do MDF-e com as variáveis do `grep` acima (pelo menos `MDFE_PRODUCAO`, `MDFE_PFX`, `MDFE_PFX_SENHA`, `MDFE_UF`, `MDFE_IE`, `MDFE_CMUN`, `MDFE_XMUN`, `MDFE_RNTRC`, `MDFE_PLACA`, `MDFE_EMITIR`, `MDFE_CHAVE`, `MDFE_NPROT`, `MDFE_EVENTOS`, `MDFE_DISTRIBUICAO`, `MDFE_CONTINGENCIA`), cada uma com a linha de comentário que o bloco do CT-e usa.
7. **`.claude/skills/atualizar-acbr/SKILL.md`:** linha do MDF-e na tabela do passo 2 (`planos/mdfe/00-visao-geral.md` §Referências no ACBr → `src/mdfe/`, `schemas/mdfe/`, `data/ACBrMDFeServicos.ini`), "MDF-e" entra no "um subagent por documento" e **sai** de "outros DF-e (MDF-e, NFS-e, GNR-e…)" na lista de fora; `Exemplos/ACBrDFe/Schemas/MDFe` entra na lista do `svn diff`.
8. **`insomnia.json`:** as 7 rotas `/mdfe/*`, no molde das do CT-e 57.
9. **`CHANGELOG.md`:** seção `## [3.1.0] - AAAA-MM-DD` acima da 3.0.0. `### ⚠️ Quebras`: "Nenhuma" só se a entrega 2 confirmar. `### 🚀 Novidades`:
    - o MDF-e em `acbrjs/mdfe` (`gerarMDFe`, `validarMDFe`, `verificar`, `autorizar` com o `mdfeProc`, os 4 modais, offline);
    - `statusServico`, `consultar`, os 7 eventos (cancelamento, encerramento, condutor, inclusão de DF-e e os três de pagamento);
    - `consultarNaoEncerrados` e `distribuicaoDFe`;
    - `gerarDAMDFE` e `gerarPDFEvento`;
    - as rotas `/mdfe/*` com `MDFE_PRODUCAO`. `### 🐛 Correções` se houver. Comportamento visto por quem usa, não refatoração.
10. **`planos/mdfe/PROGRESSO.md` fechado** (partes, desvios, MDF-e emitidos sem chave nem protocolo, que ficam em `saida/`, pendências) e **critério de pronto conferido** contra o `00`, item a item:
    - um MDF-e rodoviário emitido, consultado e encerrado;
    - outro emitido e cancelado, os dois em homologação, série 888, só pelo código Node;
    - DAMDFE (4 modais) e PDF de evento aprovados no olho pelo usuário;
    - nenhum MDF-e de teste aberto (`consultarNaoEncerrados` real devolve 112).

    Faltou algum: diga qual ao usuário; não marque como pronto.

## Testes

- `test/mdfe/entradas.test.ts` (entrega 1) e `test/servidor.test.ts`/`test/mdfe/servidor.test.ts` sem edição.
- `npm test`, `npm run typecheck`, `npm run build`; `dist/mdfe/index.js` e `.d.ts` existem.
- `npm pack --dry-run`: o pacote leva `schemas/mdfe/` e `data/ACBrMDFeServicos.ini` e nenhum arquivo de `test/` ou `saida/`; `package.json` `exports` tem `./mdfe`.
- Regra 15: nos arquivos novos e alterados, nenhum caminho de máquina (`C:\`, `/home/`) e nenhum CNPJ que não seja `11222333000181` ou `11444777000161`; `git diff --cached` conferido.

## Passos

- [ ] Ampliar `test/mdfe/entradas.test.ts`; rodar; corrigir o que faltar exportar.
- [ ] Entrega 2 (não é quebra); depois as entregas 3 a 8 (documentação).
- [ ] `npm test`, `npm run typecheck`, `npm run build`, `npm pack --dry-run`.
- [ ] Entrega 9 (`CHANGELOG`) e entrega 10 (`PROGRESSO.md`, critério de pronto).
- [ ] `git add` de `CLAUDE.md src/CLAUDE.md test/CLAUDE.md schemas/CLAUDE.md data/CLAUDE.md README.md .env.example CHANGELOG.md insomnia.json .claude/skills/atualizar-acbr/SKILL.md test/mdfe/entradas.test.ts planos/mdfe/PROGRESSO.md`; `git diff --cached` sem dado real; commit `docs: acabamento do MDF-e`.
- [ ] **Parar e pedir ao usuário** para rodar `/publicar` (ou autorizar `npm version minor`, `npm publish`, `git push --follow-tags` e o release). Versão publicada é imutável.

## Fora desta parte

Código novo; rotas HTTP de condutor, inclusão de DF-e, eventos de pagamento e distribuição; DAMDFE paisagem; publicar no npm.

## Critério de pronto

`npm test`, `npm run typecheck`, `npm run build` e `npm pack --dry-run` verdes; documentação, `CHANGELOG` e `PROGRESSO.md` prontos; o critério de pronto do `00` conferido item a item; o usuário avisado para publicar a 3.1.0.
