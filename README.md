# Devflow

Fluxo de desenvolvimento completo para o Claude Code, montado com as skills do Superpowers:

1. Brainstorm
2. Plano
3. Build
4. TDD
5. Code review
6. Big O (skill `devflow:big-o` em modo Pipeline sobre o diff: veredito APROVADO, ATENCAO ou BLOQUEAR para tempo, memória e idas ao banco)
7. Code Review Dev (pacote para o Dev revisar: arquivos alterados, o que foi feito e testes manuais de tela ou de rota no Postman)
8. Security
9. Finalizar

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

   O setup pergunta se você é Dev, PO ou QA. PO e QA podem ir direto com `/devflow:setup po` e `/devflow:setup qa`.

   O setup confere os plugins (Superpowers, caveman, ponytail), pergunta quais projetos você usa e onde eles ficam, quais conversam entre si e por onde (docker, URL, ngrok), e oferece gerar os guias de system-design de cada projeto a partir do código.

## Uso

Comece o fluxo de uma destas formas:

```
/devflow:devflow <tarefa>
```

ou escreva "use o fluxo de desenvolvimento para <tarefa>".

Quando a sessão está dentro de um projeto registrado, ou numa pasta que contém projetos registrados, o fluxo carrega os guias desses projetos e dos que conversam com eles. Se a sessão estiver na home, o fluxo pergunta em quais projetos você vai mexer. Em pasta que não está registrada, o fluxo funciona do mesmo jeito, só que sem guias.

## Modos

O devflow tem três modos: **Dev** (o fluxo acima), **PO** e **QA**. O modo vale para a máquina e fica em `~/system-design/devflow.json`.

- `/devflow:mode` mostra o modo atual e o status de cada um (Ativo, Configurado, Inativo).
- `/devflow:mode po|dev|qa` troca de modo. Sair do PO ou do QA pede confirmação, porque as travas deles saem.
- O painel lateral mostra os três modos com o status de cada um.

## Modo PO

Para quem define atividades sem mexer no código. Roda em 6 estágios, uma pergunta por vez:

1. Contexto (guias do system-design e leitura do código)
2. Descoberta
3. Documento
4. Revisão
5. Aceite (gera o .docx com pandoc)
6. Envio (cria a atividade no Jira e/ou Monday, avisa no Slack e/ou Gmail e anexa o arquivo que você escolher: cópia assinada ou .docx)

Setup: `/devflow:setup po` clona o system-design e os projetos (só leitura), mapeia as branches Production/Staging/Homolog, confere os conectores de envio e o pandoc. Depois, `/devflow:po <atividade>`.

**Onde fica o documento:** `~/docs/po/<projeto>/YYYY-MM-DD-<slug>.md` (e o `.docx` ao lado).

**Travas do PO:**
- Escrita só em `~/docs/po/`, `~/system-design/devflow.json` (mais o `.git/info/exclude` do system-design), `/tmp` e na memória e planos do Claude. Código dos projetos, `git commit/pull/merge`, `npm install` e afins são barrados.
- As travas cobrem os comandos de escrita comuns e protegem contra engano do Claude; não são uma sandbox.
- GitHub só leitura (criar PR, push e semelhantes são barrados, também via conector).
- Editar, mover ou apagar no Jira ou no Monday pede autorização, inclusive pelo gateway `executeWrite`/`executeDestructive`. Criar atividade e anexar arquivo passam.
- Documento com `Status: assinado` não é alterado sem autorização. Mudança vira `-v2`.
- Trocar para Dev/QA pede confirmação.

**Acesso:** o PO precisa de permissão de leitura no repositório privado do GitHub deste mod e no do system-design.

### Plugins e conectores do PO

| O quê | Para quê | Envia dados? |
|---|---|---|
| `pm-skills` (`pm-execution`, `pm-product-discovery`) | Skills de descoberta e documento | Não: só skills em Markdown, sem scripts, hooks nem MCP |
| Conectores de envio (Jira, Monday, Slack, Gmail) | Criar a atividade, anexar o .docx e avisar | Sim, para a conta conectada; o envio confere se é a da empresa (ver **Conectores de envio**) |
| `pandoc` | Gerar o .docx | Não |
| `product-management` / `engineering` (opcionais) | Skills extras da Anthropic | Os MCPs embutidos (Slack, Linear, Notion...) enviariam dados. Só use com `deniedMcpServers` gravado **antes** de instalar; o setup guia o passo a passo |

## Modo QA

Para quem testa as atividades sem mexer no código. Entrada: `/devflow:qa <CHAVE>` ou "use o fluxo de testes". O ciclo 1 roda em 6 estágios, uma pergunta por vez, em pt-BR e sem caveman/ponytail:

1. Contexto (atividade e comentários no Jira ou Monday, guias do system-design; retoma o documento se já existir)
2. Plano de teste (critérios do PO, passos do Dev e regressão em volta; o documento já nasce aqui)
3. Execução (Cypress/newman ou Chrome em staging/homolog; casos manuais e queries ficam com o QA)
4. Aprovação (sempre do QA)
5. Documento
6. Entrega (baixar `.docx` e/ou enviar por Jira, Monday, Slack ou Gmail, com confirmação)

**Production:** `/devflow:qa producao <CHAVE>`, em sessão nova, depois do deploy. O Claude mostra o roteiro um passo por vez; o QA testa e informa. Com confirmação, registra a validação no documento e envia o aviso pelos destinos escolhidos. Falha em Production nunca vira "validado".

**Quem faz o quê:**
- **Claude:** lê a atividade (Jira ou Monday) e os guias, monta o plano, roda Cypress/newman ou o Chrome em staging/homolog, escreve o documento e redige o bug (para o Dev, por conversa).
- **QA:** roda as queries do Dev, testa o que é manual, valida em Production e aprova o ciclo 1.

Setup: `/devflow:setup qa` configura o system-design, os projetos (clone raso, só leitura), as URLs de staging/homolog/production, Cypress/Postman (só se você tem e quer usar), os conectores de envio e o pandoc. Tudo vai para o bloco `qa` do `devflow.json`.

**Travas do QA** (mensagens começam com `devflow (QA):`):
- **Banco de dados:** clientes comuns de banco (`mysql`, `mariadb`, `psql`, `mongo*`, `redis-cli`, `sqlite3`, dumps/restores, `artisan tinker/db/migrate`, `bin/magento db:`/`setup:db*`, `magerun db:` e afins) e MCPs com nome ou ação de banco são barrados, até para leitura. A lista é fixa: não é uma sandbox.
- **Production:** comando, WebFetch, navegação do Chrome ou entrada de MCP com host de Production (inclusive `www.`) é barrado. Tools do Jira/Atlassian e envios (Slack, Gmail, Monday) passam, porque só carregam texto (e os envios pedem confirmação).
- **Aba do Chrome em Production:** trava as outras ações do Chrome até navegar para staging/homolog. Clique num link que leva a Production só é detectado no próximo `navigate`/`tabs_context_mcp` (a skill chama `tabs_context_mcp` depois de cada clique ou tecla que muda a página).
- **Computer-use:** barrado.
- **Sem hosts de Production configurados:** Cypress, newman, WebFetch e Chrome pedem confirmação.
- **Cypress/newman** (também `npm run` de scripts `cy`, `e2e` ou `newman` e `npm/yarn/pnpm/bun test`) sem alvo explícito de staging/homolog pedem confirmação.
- **URL de Production em arquivo de teste** (pastas de Cypress/Postman) é barrada; no documento do QA (`~/docs/qa`) é livre, porque ele traz o roteiro de Production.
- **Código dos projetos é só leitura**, exceto as pastas de Cypress/Postman configuradas. Instalar dependências só é liberado (com confirmação) dentro dessas pastas.
- **Git:** `commit` e `push` são barrados.
- **Jira/Monday:** editar, transicionar e comentar pedem confirmação na ferramenta. Criar atividade e anexar arquivo passam na ferramenta; o fluxo do QA só envia depois da sua confirmação.
- **Config:** sair do modo QA ou mudar os alvos de `qa` no `devflow.json` pede confirmação.
- As travas protegem contra engano do Claude; não são uma sandbox.

**Dev, estágio Finalizar:** depois da verificação e antes de decidir a integração, o fluxo Dev pergunta se a mudança vai para o QA. Se sim, gera o "Como testar" (atividade, ambiente, pré-requisitos, massa de dados com queries SQL para o QA rodar, passos com resultado esperado, fluxos em volta e como desfazer os dados). Com a confirmação do Dev, envia pela skill `devflow:envio`: comentário em texto na atividade do Jira/Monday (é o que o Claude do QA lê), com o `.md` anexo, e aviso no Slack/Gmail; sem conector, mostra o caminho e pede para anexar. O Dev não executa as queries. Depois da integração, o fluxo também oferece avisar o PR pelos mesmos destinos.

## Conectores de envio

PO (atividade nova), QA (entrega e Production) e Dev ("Como testar" e PR) enviam pela skill `devflow:envio`, usando os conectores **já conectados no Claude**: Jira, Monday, Slack e Gmail, em qualquer combinação.

- **Detecção:** a cada envio, só são oferecidos os conectores ativos na sessão.
- **Conta da empresa:** o conector envia pela conta ligada ao Claude, que pode ser pessoal. Antes de enviar, a skill confere a conta de cada conector com a gravada em `connectors` e para se for outra (reconecte em Claude → Configurações → Conectores).
- **Projetos liberados:** só projetos marcados no setup como desta empresa (`destinations[projeto]`) enviam. Projeto de outra empresa ou pessoal fica de fora: a skill recusa e o mod barra envio, criação de atividade e anexo quando a sessão está dentro dele. Sem o setup de conectores (bloco `connectors`), nada muda.
- **Destinos e agenda:** `destinations[projeto]` guarda o padrão (projeto Jira, board Monday, canal Slack, e-mails) e `contacts` guarda a agenda de e-mails. No envio você seleciona da lista; e-mail novo é oferecido para entrar nela.
- **Confirmação:** tudo é mostrado antes e só sai com o seu ok. O mod também pede confirmação na ferramenta para mensagem do Slack, e-mail, update do Monday e comentário, em qualquer modo. Rascunho não pede.
- **Setup:** `/devflow:setup conectores` (ou dentro do setup de cada modo).

## Onde fica cada coisa

| O quê | Onde |
|---|---|
| Config da máquina | `~/system-design/devflow.json` |
| Guias por projeto | `~/system-design/<projeto>/docs/` (índice em `README.md`) |
| Specs, planos e artefatos de execução | `~/docs/superpowers/{specs,plans,sdd}/` (ou `<projeto>/docs/superpowers/` com `localDocs: true`) |
| Documentos do PO | `~/docs/po/<projeto>/` |
| Documentos do QA (ciclo 1) | `~/docs/qa/<projeto>/YYYY-MM-DD-<CHAVE>-ciclo1.md` |
| Code Review Dev | `~/docs/dev/<projeto>/YYYY-MM-DD-<feature>-code-review-dev.md` |
| "Como testar" do Dev | `~/docs/dev/<projeto>/YYYY-MM-DD-<CHAVE>-como-testar.md` |

## Travas de segurança

Valem sempre, com ou sem setup, inclusive em subagentes.

- **SSH bloqueado:** `ssh`, `scp`, `sftp`, `rsync` remoto e leitura de chaves (`~/.ssh`, `id_*`, `.pem`, `.ppk`).
- **Delete pede confirmação:** `rm`, `git clean`/`branch -D`/`reset --hard`, `docker rm`/`prune`, `DROP`/`TRUNCATE`/`DELETE FROM`, `artisan migrate:fresh`/`db:wipe`, `redis-cli del`/`flush*` e tools MCP de delete.
- **Ler segredo pede confirmação:** `.env`/`.env.*` (exceto `.example`, `.sample`, `.dist` e `.template`), `app/etc/env.php`, `auth.json`, `credentials.json`, `.npmrc`, `.pgpass`, `.my.cnf`, `*.key`, `*.p12` e `*.pfx`. Comandos como `cp .env.example .env` passam direto, porque não leem o conteúdo.
- **Senha literal barrada:** escrever senha ou token literal no código é bloqueado. Arquivos de teste, factories, seeders e fixtures podem ter senha de exemplo, mas token real com formato conhecido (AWS, GitHub, Stripe, chave privada...) é barrado em qualquer arquivo. Variável do Postman (`{{token}}`) passa.
- **Docs no lugar certo:** specs e planos só podem ser gravados em `~/docs/superpowers/`. Projeto com `localDocs: true` na config também aceita `docs/superpowers/` dentro dele.

## Comandos

| Comando | O que faz |
|---|---|
| `/devflow:devflow <tarefa>` | Inicia o fluxo |
| `/devflow:setup` | Configura ou atualiza projetos, guias e plugins (Dev, PO ou QA) |
| `/devflow:mode [po\|dev\|qa]` | Mostra ou troca o modo |
| `/devflow:po <atividade>` | Inicia o fluxo do PO |
| `/devflow:qa <CHAVE>` | Inicia o ciclo 1 do QA |
| `/devflow:qa producao <CHAVE>` | Registra a validação em Production |
| `/devflow-pane` | Abre o painel |
| `/devflow-stage <id>` | Marca o estágio à mão |
| `/devflow-reset` | Zera o diagrama |

## Desenvolvimento

```bash
claude plugin test .
claude plugin validate .
```
