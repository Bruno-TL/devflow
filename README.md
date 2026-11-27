# Devflow

Fluxo de desenvolvimento completo para o Claude Code, montado com as skills do Superpowers:

1. Brainstorm
2. Plano
3. Build
4. TDD
5. Code review
6. Security
7. Finalizar

As respostas saem no estilo caveman (curtas) e ponytail (a menor mudança que resolve).

Um painel lateral mostra o estágio atual, o uso de contexto e os limites de uso (5h e semanal).

## Requisitos

- Claude Code com suporte a mods (`claude plugin test` disponível).
- Linux ou WSL.

## Instalação

1. Clone este repositório em `~/.claude/mods/devflow`.
2. Aponte o Claude Code para o mod em `~/.claude/settings.json`:

   ```json
   {
     "env": {
       "CLAUDE_CODE_PLUGIN_DIRS": "/home/<usuario>/.claude/mods/devflow"
     }
   }
   ```

   Se o arquivo já tiver um bloco `env`, só acrescente a chave.

3. Abra uma sessão nova do Claude Code e rode:

   ```
   /devflow:setup
   ```

   O setup confere os plugins (Superpowers, caveman, ponytail), pergunta quais projetos você usa e onde eles ficam, quais conversam entre si e por onde (docker, URL, ngrok), e oferece gerar os guias de system-design de cada projeto a partir do código.

## Uso

Comece o fluxo de uma destas formas:

```
/devflow:devflow <tarefa>
```

ou escreva "use o fluxo de desenvolvimento para <tarefa>".

Quando a sessão está dentro de um projeto registrado, ou numa pasta que contém projetos registrados, o fluxo carrega os guias desses projetos e dos que conversam com eles. Se a sessão estiver na home, o fluxo pergunta em quais projetos você vai mexer. Em pasta que não está registrada, o fluxo funciona do mesmo jeito, só que sem guias.

## Onde fica cada coisa

| O quê | Onde |
|---|---|
| Config da máquina | `~/system-design/devflow.json` |
| Guias por projeto | `~/system-design/<projeto>/docs/` (índice em `README.md`) |
| Specs, planos e artefatos de execução | `~/docs/superpowers/{specs,plans,sdd}/` |

## Travas de segurança

Valem sempre, com ou sem setup, inclusive em subagentes.

- **SSH bloqueado:** `ssh`, `scp`, `sftp`, `rsync` remoto e leitura de chaves (`~/.ssh`, `id_*`, `.pem`, `.ppk`).
- **Delete pede confirmação:** `rm`, `git clean`/`branch -D`/`reset --hard`, `docker rm`/`prune`, `DROP`/`TRUNCATE`/`DELETE FROM`, `artisan migrate:fresh`/`db:wipe`, `redis-cli del`/`flush*` e tools MCP de delete.
- **Ler segredo pede confirmação:** `.env`/`.env.*` (exceto `.example`, `.sample`, `.dist` e `.template`), `app/etc/env.php`, `auth.json`, `credentials.json`, `.npmrc`, `.pgpass`, `.my.cnf`, `*.key`, `*.p12` e `*.pfx`. Comandos como `cp .env.example .env` passam direto, porque não leem o conteúdo.
- **Senha literal barrada:** escrever senha ou token literal no código é bloqueado. Arquivos de teste, factories, seeders e fixtures podem ter senha de exemplo, mas token real com formato conhecido (AWS, GitHub, Stripe, chave privada...) é barrado em qualquer arquivo.
- **Docs no lugar certo:** specs e planos só podem ser gravados em `~/docs/superpowers/`.

## Comandos

| Comando | O que faz |
|---|---|
| `/devflow:devflow <tarefa>` | Inicia o fluxo |
| `/devflow:setup` | Configura ou atualiza projetos, guias e plugins |
| `/devflow-pane` | Abre o painel |
| `/devflow-stage <id>` | Marca o estágio à mão |
| `/devflow-reset` | Zera o diagrama |

## Desenvolvimento

```bash
claude plugin test .
claude plugin validate .
```
