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

   O setup pergunta se você é Dev ou PO. PO pode ir direto com `/devflow:setup po`.

   O setup confere os plugins (Superpowers, caveman, ponytail), pergunta quais projetos você usa e onde eles ficam, quais conversam entre si e por onde (docker, URL, ngrok), e oferece gerar os guias de system-design de cada projeto a partir do código.

## Uso

Comece o fluxo de uma destas formas:

```
/devflow:devflow <tarefa>
```

ou escreva "use o fluxo de desenvolvimento para <tarefa>".

Quando a sessão está dentro de um projeto registrado, ou numa pasta que contém projetos registrados, o fluxo carrega os guias desses projetos e dos que conversam com eles. Se a sessão estiver na home, o fluxo pergunta em quais projetos você vai mexer. Em pasta que não está registrada, o fluxo funciona do mesmo jeito, só que sem guias.

## Modos

O devflow tem três modos: **Dev** (o fluxo acima), **PO** e **QA** (em breve). O modo vale para a máquina e fica em `~/system-design/devflow.json`.

- `/devflow:mode` mostra o modo atual e o status de cada um (Ativo, Configurado, Inativo).
- `/devflow:mode po|dev|qa` troca de modo. Sair do PO pede confirmação, porque as travas dele saem.
- O painel lateral mostra os três modos com o status de cada um.

## Modo PO

Para quem define atividades sem mexer no código. Roda em 6 estágios, uma pergunta por vez:

1. Contexto (guias do system-design e leitura do código)
2. Descoberta
3. Documento
4. Revisão
5. Aceite (gera o .docx com pandoc)
6. Jira (cria a atividade e anexa o arquivo que você escolher (cópia assinada ou .docx))

Setup: `/devflow:setup po` clona o system-design e os projetos (só leitura), mapeia as branches Production/Staging/Homolog, confere o conector Atlassian e o pandoc. Depois, `/devflow:po <atividade>`.

**Onde fica o documento:** `~/docs/po/<projeto>/YYYY-MM-DD-<slug>.md` (e o `.docx` ao lado).

**Travas do PO:**
- Escrita só em `~/docs/po/`, `~/system-design/devflow.json` (mais o `.git/info/exclude` do system-design), `/tmp` e na memória e planos do Claude. Código dos projetos, `git commit/pull/merge`, `npm install` e afins são barrados.
- As travas cobrem os comandos de escrita comuns e protegem contra engano do Claude; não são uma sandbox.
- GitHub só leitura (criar PR, push e semelhantes são barrados, também via conector).
- Editar, mover ou apagar no Jira pede autorização, inclusive pelo gateway `executeWrite`/`executeDestructive`. Criar atividade e anexar arquivo passam.
- Documento com `Status: assinado` não é alterado sem autorização. Mudança vira `-v2`.
- Trocar para Dev/QA pede confirmação.

**Acesso:** o PO precisa de permissão de leitura no repositório privado do GitHub deste mod e no do system-design.

### Plugins e conectores do PO

| O quê | Para quê | Envia dados? |
|---|---|---|
| `pm-skills` (`pm-execution`, `pm-product-discovery`) | Skills de descoberta e documento | Não: só skills em Markdown, sem scripts, hooks nem MCP |
| Atlassian MCP (`https://mcp.atlassian.com/v2/mcp`) | Criar a atividade e anexar o .docx no Jira | Sim, só para o seu site Jira, via OAuth (`/mcp`) |
| `pandoc` | Gerar o .docx | Não |
| `product-management` / `engineering` (opcionais) | Skills extras da Anthropic | Os MCPs embutidos (Slack, Linear, Notion...) enviariam dados. Só use com `deniedMcpServers` gravado **antes** de instalar; o setup guia o passo a passo |

## Onde fica cada coisa

| O quê | Onde |
|---|---|
| Config da máquina | `~/system-design/devflow.json` |
| Guias por projeto | `~/system-design/<projeto>/docs/` (índice em `README.md`) |
| Specs, planos e artefatos de execução | `~/docs/superpowers/{specs,plans,sdd}/` |
| Documentos do PO | `~/docs/po/<projeto>/` |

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
| `/devflow:setup` | Configura ou atualiza projetos, guias e plugins (Dev ou PO) |
| `/devflow:mode [po\|dev\|qa]` | Mostra ou troca o modo |
| `/devflow:po <atividade>` | Inicia o fluxo do PO |
| `/devflow-pane` | Abre o painel |
| `/devflow-stage <id>` | Marca o estágio à mão |
| `/devflow-reset` | Zera o diagrama |

## Desenvolvimento

```bash
claude plugin test .
claude plugin validate .
```
