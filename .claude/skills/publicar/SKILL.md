---
name: publicar
description: Commita as mudanças pendentes, escreve o CHANGELOG, sobe a versão, publica o acbrjs no npm, faz o push com a tag e cria o Release no GitHub.
disable-model-invocation: true
---

# Publicar nova versão do acbrjs

Leva o que está no working tree até o npm público (`https://www.npmjs.com/package/acbrjs`) e ao Release do GitHub, como em "Publicar nova versão" do `CLAUDE.md`. **Versão publicada é imutável**: nada é publicado sem o aceite do usuário no passo 2.

## 1. Conferir

1. `git status --short`: sem mudanças pendentes, pule o commit e use só o bump.
2. `git branch --show-current` deve ser `master`. Outro branch: pare e pergunte.
3. `npm test` e `npm run typecheck`, os dois verdes. Falhou: pare e mostre a saída.
4. `git diff` e `git status`: nada da regra 15 do `CLAUDE.md` entra no commit (`.pfx`, `.env`, PEM, senha, CNPJ/IE/chave real, nome de cliente ou empresa, caminho da máquina). Achou: pare e avise.
5. `npm pack --dry-run`: só `dist/`, `schemas/`, `data/`, `CHANGELOG.md`, `LICENSE`, `README.md` e `package.json`. Nada de `saida/`, `.env` ou `.pfx`.
6. `gh auth status`: logado no `github.com`. Sem login, peça ao usuário `! gh auth login`. `gh` não encontrado: peça a instalação (`winget install GitHub.cli`) e uma sessão nova.

Pronto quando: os seis passaram.

## 2. Propor

Escolha o bump pelo maior impacto da rodada e calcule o número que vai resultar (`version` do `package.json`):

| Tipo | Quando |
|---|---|
| `patch` | Só `.ini`, XSD ou correção sem mudança de comportamento |
| `minor` | Comportamento novo ou XML gerado diferente |
| `major` | Quebra a API pública (exports, assinaturas, tipos) ou o XML de quem já usa |

Prepare dois textos, em português brasileiro:

- **A seção do `CHANGELOG.md`** da versão resultante, no formato do passo 2 de "Publicar nova versão" do `CLAUDE.md` e das seções que já estão no arquivo. Se o topo já tem a seção dessa versão, revise-a contra o `git diff`. Cada mudança que quem usa o pacote percebe ganha uma entrada; cada quebra diz o que fazer para migrar.
- **A mensagem do commit**, no formato do `git log` (`feat: …`). O corpo tem até 6 linhas, uma mudança por linha. Se a rodada veio do `/atualizar-acbr`, reaproveite a mensagem que ele gerou.

Mostre os dois textos na resposta e peça, num `AskUserQuestion`, o aceite deles e do bump, com o número resultante e a sua recomendação. Sem aceite, não siga.

## 3. Executar

Em ordem. Se um passo falhar, pare e mostre o erro:

1. Grave a seção aprovada no topo do `CHANGELOG.md`, abaixo da introdução.
2. `git add -A` e `git commit` com a mensagem aprovada. Sem `--no-verify`.
3. `npm version <tipo>`: cria o commit da versão e a tag `v<versão>`.
4. `npm publish`: o `prepare` roda o build antes.
   - Erro de autenticação (401/403, ou `ENEEDAUTH`): peça ao usuário `! npm login` e tente de novo. Pedido de OTP (`EOTP`): peça o código e rode `npm publish --otp=<código>`. A versão ainda não saiu, então a tag local continua valendo.
   - Erro de versão já existente (409): não apague a tag nem republique. Pare e avise.
5. `git push --follow-tags`. Falhou depois do publish: a versão já está no npm. Corrija o push (rede, permissão), sem desfazer commit nem tag.
6. Release no GitHub: rode no Git Bash o bloco do passo 6 de "Publicar nova versão" do `CLAUDE.md`. Ele tira do `CHANGELOG.md` a seção da versão e a usa como notas. Confira antes que o arquivo de notas não está vazio. Falhou: a versão já está no npm e a tag no GitHub; corrija e rode só este passo de novo.

Pronto quando: `gh release view v<versão>` mostra as notas da seção.

## 4. Relatar

Em até 5 linhas:

- a versão publicada;
- o hash do commit e a tag;
- o link `https://www.npmjs.com/package/acbrjs/v/<versão>`;
- o link do Release (`gh release view v<versão> --json url`).
