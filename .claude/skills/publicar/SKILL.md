---
name: publicar
description: Commita as mudanças pendentes, sobe a versão do pacote, publica o acbrjs no npm público e faz o push com a tag.
disable-model-invocation: true
---

# Publicar nova versão do acbrjs

Leva o que está no working tree até o npm público (`https://www.npmjs.com/package/acbrjs`), como em "Publicar nova versão" do `CLAUDE.md`. **Versão publicada é imutável**: nada é publicado sem o aceite do usuário no passo 2.

## 1. Conferir

1. `git status --short`: sem mudanças pendentes, pule o commit e use só o bump.
2. `git branch --show-current` deve ser `master`. Outro branch: pare e pergunte.
3. `npm test` e `npm run typecheck`, os dois verdes. Falhou: pare e mostre a saída.
4. `git diff` e `git status`: nada da regra 15 do `CLAUDE.md` entra no commit (`.pfx`, `.env`, PEM, senha, CNPJ/IE/chave real, nome de cliente ou empresa, caminho da máquina). Achou: pare e avise.
5. `npm pack --dry-run`: só `dist/`, `schemas/`, `data/`, `LICENSE`, `README.md` e `package.json`. Nada de `saida/`, `.env` ou `.pfx`.

## 2. Propor

Mostre ao usuário, numa única pergunta (`AskUserQuestion`):

- **A mensagem do commit**, no formato do `git log` (`feat: …` em inglês). O corpo tem até 6 linhas, uma mudança por linha. Se a rodada veio do `/atualizar-acbr`, reaproveite a mensagem que ele gerou.
- **O tipo de bump**, com o número que vai resultar (`version` do `package.json`):

| Tipo | Quando |
|---|---|
| `patch` | Só `.ini`, XSD ou correção sem mudança de comportamento |
| `minor` | Comportamento novo ou XML gerado diferente |
| `major` | Quebra a API pública (exports, assinaturas, tipos) |

Recomende um. Sem aceite, não siga.

## 3. Executar

Em ordem. Se um passo falhar, pare e mostre o erro:

1. `git add -A` e `git commit` com a mensagem aprovada. Sem `--no-verify`.
2. `npm version <tipo>`: cria o commit da versão e a tag `v<versão>`.
3. `npm publish`: o `prepare` roda o build antes.
   - Erro de autenticação (401/403, ou `ENEEDAUTH`): peça ao usuário `! npm login` e tente de novo. Pedido de OTP (`EOTP`): peça o código e rode `npm publish --otp=<código>`. A versão ainda não saiu, então a tag local continua valendo.
   - Erro de versão já existente (409): não apague a tag nem republique. Pare e avise.
4. `git push --follow-tags`. Falhou depois do publish: a versão já está no npm. Corrija o push (rede, permissão), sem desfazer commit nem tag.

## 4. Relatar

Em até 5 linhas:

- a versão publicada;
- o hash do commit e a tag;
- o link `https://www.npmjs.com/package/acbrjs/v/<versão>`.
