---
name: devflow
description: Fluxo de desenvolvimento completo, do início ao fim (brainstorm → plano → build → TDD → code review → security → finalizar), usando Superpowers com estilo caveman e ponytail. Use quando o usuário escrever "use o fluxo de desenvolvimento", "utilize o fluxo de desenvolvimento", digitar /devflow, pedir "devflow" ou pedir para tocar uma feature pelo fluxo inteiro.
argument-hint: <feature ou tarefa>
---

# Devflow

Tarefa: $ARGUMENTS

O painel do mod Devflow acompanha cada estágio sozinho, detectando a skill que você invoca. Por isso, **invoque cada skill com a ferramenta Skill** (nunca "de memória"), senão o diagrama não anda.

Para configurar projetos, comunicação entre eles e guias nesta máquina, use `/devflow:setup`. O fluxo funciona sem ele.

## 0. Modos (sempre primeiro)

1. Invoque `caveman:caveman`: respostas curtas e diretas durante todo o fluxo.
2. Invoque `ponytail:ponytail` (nível `full`): a menor mudança que resolve a tarefa, sem over-engineering.

Os dois valem até o fim. Se o usuário disser `stop caveman` ou `stop ponytail`, desligue só aquele modo.

## Estágios

Siga na ordem. Só pule um estágio se o usuário pedir ou se a skill do estágio disser que não se aplica, e diga em uma linha por que pulou.

| # | Estágio | Skill | Sai quando |
|---|---------|-------|-----------|
| 1 | Brainstorm | `superpowers:brainstorming` | design aprovado pelo usuário (ou ele pulou as perguntas) |
| 2 | Plano | `superpowers:writing-plans` | plano salvo e aprovado |
| 3 | Build | `superpowers:subagent-driven-development` (padrão); `superpowers:executing-plans` se o usuário quiser execução inline ou não houver subagentes; `superpowers:dispatching-parallel-agents` para tarefas independentes em paralelo | todas as tarefas do plano feitas |
| 4 | TDD | `superpowers:test-driven-development` | cada tarefa com teste vermelho → verde → refactor (dentro do build ou como passada final de cobertura) |
| 5 | Code review | `superpowers:requesting-code-review` | findings tratados (use `superpowers:receiving-code-review` para responder) |
| 6 | Security | `security-review` para o diff da branch; `security-audit` (Cloudflare) quando o usuário pedir auditoria completa/pen test ou a mudança tocar auth, input externo, permissões, segredos ou dados de outros usuários | sem findings altos/críticos abertos |
| 7 | Finalizar | `superpowers:verification-before-completion`, depois **Como testar para o QA** (regra abaixo), depois `superpowers:finishing-a-development-branch` | verificado com evidência; "Como testar" tratado; integração decidida pelo usuário |

## Regras

- **Projetos e guias:**
  - Se esta skill trouxer no fim o bloco `devflow: projetos ativos`, leia o `README.md` dos guias listados antes do brainstorm. Passe os caminhos dos guias relevantes nos briefs dos subagentes de plano e build. Use o nome do projeto como `<projeto>` nos nomes de spec, plano e sdd.
  - Se o bloco pedir para perguntar em quais projetos o usuário vai mexer, pergunte antes do estágio 1.
  - Se o projeto não estiver registrado, siga normal. Sugira `/devflow:setup` uma vez, só se fizer sentido.
- **Segredos:**
  - Ler `.env`, `app/etc/env.php`, `auth.json`, `credentials.json` e afins pede confirmação. Antes, diga em uma linha por que precisa ler.
  - Senha ou token literal no código é barrado: use variável de ambiente (`.env` + `env()`).
  - Testes, factories, seeders e fixtures podem ter senha de exemplo. Token real com formato conhecido é barrado em qualquer lugar.

- **Docs sempre em `~/docs/`** (caminho absoluto, nunca relativo ao projeto): spec em `~/docs/superpowers/specs/YYYY-MM-DD-<projeto>-<feature>.md`, plano em `~/docs/superpowers/plans/YYYY-MM-DD-<projeto>-<feature>.md`, SDD em `~/docs/superpowers/sdd/YYYY-MM-DD-<projeto>-<feature>-implementation/`. Isso substitui o `docs/superpowers/...` relativo que as skills sugerem. O mod recusa Write/Edit de spec/plano fora de `~/docs/superpowers/`.
- **Sem SSH para staging/homolog/produção.** Nunca use `ssh`, `scp`, `sftp`, `rsync` remoto, `ssh-add` nem leia chaves (`~/.ssh`, `id_*`, `.pem`, `.ppk`). O mod bloqueia. Se precisar de algo de um servidor, peça ao usuário para rodar com `! <comando>` e colar a saída.
- **Deletes só com confirmação.** `rm`, `git clean/rm/branch -D/reset --hard`, `docker rm/volume rm/prune`, `DROP/TRUNCATE/DELETE FROM`, `artisan migrate:fresh/db:wipe`, `redis-cli del/flush*` e tools MCP de delete pedem aprovação da pessoa (mesmo em auto mode). Antes, diga em uma linha o que vai apagar e por quê.
- **Limite de 5h a 90%:** quando o mod avisar (toast ou contexto `devflow: limite de 5h`), pare no fim do passo atual, mostre onde o fluxo está e o próximo passo, e sugira pausar até o reset. Só siga se o usuário confirmar.
- **Como testar (estágio 7):** depois da verificação e antes de `finishing-a-development-branch`, pergunte ao Dev se a mudança vai para o QA. Se não, siga. Se sim:
  1. Peça a chave do Jira e escreva `~/docs/dev/<projeto>/YYYY-MM-DD-<CHAVE>-como-testar.md` (crie a pasta) a partir de `como-testar.md` (na pasta base desta skill), com Write.
  2. Na massa de dados, as queries SQL são **texto para o QA rodar**. Você não as executa.
  3. Com o conector Atlassian ativo e a **confirmação do Dev**, comente o **conteúdo em texto** na atividade (é o que o Claude do QA lê pelo conector) e anexe o `.md`. Sem conector, mostre o caminho e peça ao Dev para anexar.
- Ao entrar em cada estágio, diga em uma linha: `Estágio N/7: <nome>`.
- Ao terminar cada estágio, diga o próximo e espere aprovação só onde a skill do estágio exigir (brainstorm, plano, integração).
- Fique de olho no painel: com contexto acima de 85%, sugira compactar antes do próximo estágio; com limite semanal acima de 90%, avise antes de disparar subagentes.
- Não faça push nem merge sem pedido explícito.
