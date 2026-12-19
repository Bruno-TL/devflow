---
name: setup
description: Configura o devflow nesta máquina — projetos, como se comunicam, CLAUDE.md, guias de system-design, plugins e conectores de envio (Jira, Monday, Slack, Gmail). Use em /devflow:setup, ou quando o usuário pedir para configurar o devflow, registrar um projeto ou atualizar os guias de um projeto.
argument-hint: [po | qa | conectores | o que mudar]
---

# Devflow setup

Pedido: $ARGUMENTS

Você vai configurar o devflow **nesta máquina**. Cada dev monta a própria config. Fale em pt-BR, **uma pergunta por vez**, e só grave arquivos depois que o usuário confirmar.

Arquivos que você cuida:
- Config: `~/system-design/devflow.json`.
- Guias: `~/system-design/<projeto>/docs/`.

Use sempre o caminho absoluto. Descubra a home com `echo $HOME`.

## 1. Estado atual

Leia `~/system-design/devflow.json` com Read.
- **Modo PO:** se `mode` for `po`, se o argumento for `po` (`/devflow:setup po`), ou se o usuário pedir setup de PO, siga a seção **"Modo PO"** (mais abaixo) e **pule os passos 3 a 6 do Dev**. Nos outros casos, siga o caminho Dev abaixo.
- **Modo QA:** se `mode` for `qa`, se o argumento for `qa` (`/devflow:setup qa`), ou se o usuário pedir setup de QA, siga a seção **"Modo QA"** (mais abaixo) e **pule os passos 3 a 6 do Dev**.
- **Se existe:** mostre um resumo com os projetos (nome, caminho, stack), os links e quais projetos já têm `docs/README.md`. Pergunte o que mudar: adicionar projeto, remover, editar links, atualizar guias ou revisar plugins. Faça só os passos que valem para a resposta.
- **Se não existe:** pergunte "Dev, PO ou QA?". PO segue a seção "Modo PO", QA a seção "Modo QA"; Dev faz o setup do zero, passos 2 a 7.

## 2. Plugins

Rode `claude plugin list` e mostre só o que falta, com os comandos:

| Plugin | Comandos |
|---|---|
| Superpowers | `claude plugin marketplace add anthropics/claude-plugins-official` e `claude plugin install superpowers@claude-plugins-official` |
| caveman | `claude plugin marketplace add JuliusBrussee/caveman` e `claude plugin install caveman@caveman` |
| ponytail | `claude plugin marketplace add DietrichGebert/ponytail` e `claude plugin install ponytail@ponytail` |

- `security-review` já vem no Claude Code.
- `security-audit` é opcional. Sem ele, o estágio Security usa só o `security-review`.
- Rode cada comando **só com aprovação**.
- No fim, avise que plugin instalado só vale em sessão nova.

## 3. Projetos

Antes de perguntar, procure os repositórios git da home, para o dev não esquecer nenhum:

```bash
find ~ -maxdepth 5 -name .git -not -path '*/.*/*' -not -path '*/node_modules/*' -not -path '*/vendor/*' 2>/dev/null
```

- O comando pula pastas ocultas, `node_modules` e `vendor`. Cada resultado é a pasta-mãe do `.git`.
- Mostre a lista numerada: os projetos que já estão na config aparecem marcados como `(registrado)`, e ao lado de cada um vai a stack que você conseguir ver (`composer.json`, `package.json`, `nuxt.config.*`).
- Pergunte quais o dev quer registrar. Ele também pode citar um projeto fora da lista, mais fundo na árvore ou fora da home.
- Se a busca não achar nada, pergunte os caminhos direto.

Para cada projeto escolhido:
- **Nome:** slug kebab-case único, por exemplo `loja-frontend`. É o mesmo `<projeto>` dos nomes de spec, plano e sdd.
- **Caminho:** guarde sempre o caminho absoluto Linux. Converta antes:
  - `Z:\home\u\x` → `/home/u/x`
  - `\\wsl$\<distro>\home\u\x` → `/home/u/x`
  - `\\wsl.localhost\<distro>\home\u\x` → `/home/u/x`
  - Confirme que a pasta existe com `ls`. Se não existir, pergunte de novo.
- **Stack:** texto curto (`magento2`, `laravel12`, `vue3`, `nuxt`...). Proponha a partir do `composer.json` ou do `package.json`, e o dev confirma.
- **CLAUDE.md:** veja se existe na raiz e grave como `claudeMd: true|false`.

## 4. CLAUDE.md ausente

Para cada projeto sem CLAUDE.md, ofereça criar um básico. Leia o projeto e descreva a stack, a estrutura de pastas, como rodar, como testar e as convenções. **Só crie com aprovação. Nunca sobrescreva um CLAUDE.md que já existe.**

## 5. Comunicação

Pergunte quais projetos conversam entre si. Para cada par:
- **Direção:** `from` → `to`, por exemplo front → back.
- **Por onde:** `docker`, `url`, `ngrok` ou `outro`.
- **Detalhe:** o que Claude precisa saber, como a rede docker, o host, a variável de ambiente ou a URL do túnel e como ela é gerada.

Proponha o detalhe lendo `.env.example`, `docker-compose*.yml` e as configs de API, e o dev confirma. Ler o `.env` real pede confirmação, porque o mod trava. Diga antes por que precisa ler.

## 6. Guias de system-design

Pergunte para quais projetos gerar ou atualizar guias. Para cada um, leia o código e escreva em `~/system-design/<projeto>/docs/`:

- `README.md` com o índice dos guias e uma visão geral: stack, estrutura de pastas, como subir o ambiente, como rodar os testes e onde fica cada coisa.
- Um arquivo por tipo de artefato **que o projeto realmente tem**. Cada guia copia o padrão real de um exemplo do repositório e cita o caminho desse exemplo. Exemplos:
  - **Laravel:** `controller.md`, `model.md`, `form-request.md`, `resource.md`, `migration.md`, `job.md`, `testes.md`.
  - **Magento:** `modulo.md`, `controller.md`, `plugin-observer.md`, `di-xml.md`, `repository.md`, `testes.md`.
  - **Vue:** `componente.md`, `store-pinia.md`, `service-axios.md`, `rota.md`, `testes.md`.
- Cada guia diz onde o arquivo vai, a estrutura mínima, as convenções de nome, o que não fazer (erros que o código mostra que o time evita) e como testar.
- **Guia que já existe:** leia, compare com o código atual e mostre a mudança proposta. **Só grave com aprovação.** Nunca sobrescreva sem perguntar.
- **Projeto grande:** use subagentes `Explore` para achar exemplos, um projeto por vez.

### Conectores

Depois dos guias, ofereça a seção **Conectores** (mais abaixo): o Dev usa os conectores no "Como testar" e no aviso de PR. O Dev pode pular.

## 7. Gravar a config

Monte `~/system-design/devflow.json` neste formato. Mostre o arquivo e grave depois da confirmação.

```json
{
  "version": 1,
  "mode": "dev",
  "configured": ["dev"],
  "projects": [
    { "name": "loja-frontend", "path": "/home/u/projetos/loja-frontend", "stack": "vue3", "claudeMd": true },
    { "name": "loja-backend", "path": "/home/u/projetos/loja-backend", "stack": "laravel12", "claudeMd": true }
  ],
  "links": [
    { "from": "loja-frontend", "to": "loja-backend", "via": "url", "detail": "VITE_API_URL=http://localhost:8000/api; front chama o back por REST com Sanctum" }
  ],
  "po": {
    "systemDesignRepo": "git@github.com:empresa/system-design.git",
    "jira": { "loja-backend": { "site": "empresa.atlassian.net", "project": "NFL" } },
    "branches": { "loja-backend": { "production": "main", "staging": "staging", "homolog": "homolog" } }
  },
  "qa": {
    "systemDesignRepo": "git@github.com:empresa/system-design.git",
    "envs": { "loja-backend": { "staging": "https://staging.loja.com", "homolog": "https://homolog.loja.com", "production": "https://loja.com" } },
    "cypress": { "loja-frontend": "/home/u/projetos/loja-frontend/cypress" },
    "postman": { "loja-backend": "/home/u/projetos/loja-postman" },
    "jira": { "loja-backend": { "site": "empresa.atlassian.net", "project": "NFL" } }
  }
}
```

Regras do arquivo:
- `version` é `1`.
- `mode` é `dev`, `po` ou `qa`. Ausente = `dev`. Preserve o valor que já existe. Ele só muda com `/devflow:mode` ou no fim do setup do PO (P7) ou do QA (Q9).
- `configured` lista os modos cujo setup terminou nesta máquina. **No fim de qualquer caminho (Dev, PO ou QA), acrescente o modo sem duplicar** e preserve os que já estavam. Config antiga sem `configured` e sem `po`, com projetos, conta como `["dev"]`.
- `po` só existe depois do setup do PO (campos `systemDesignRepo`, `jira` e `branches`, todos opcionais). Preserve o que já houver ao gravar pelo caminho Dev, e, ao gravar pelo caminho PO, siga o P7 (merge, sem perder projetos Dev nem `links`).
- `connectors`, `destinations` e `contacts` (seção **Conectores**) são opcionais. Preserve-os ao gravar por qualquer caminho.
- Cada `name` é kebab-case e único.
- `path` é absoluto, sem `/` no fim.
- `localDocs` (opcional, `true|false`): o projeto versiona specs, planos e sdd em `<path>/docs/superpowers/` em vez de `~/docs/superpowers/`. Só grave se o dev pedir, e preserve o valor que já houver.
- `via` é `docker`, `url`, `ngrok` ou `outro`.
- Um JSON inválido é ignorado pelo mod, e o fluxo segue sem guias.

- `qa` só existe depois do setup do QA (campos `systemDesignRepo`, `envs`, `cypress`, `postman` e `jira`, todos opcionais; URLs `http(s)://`). `envs[projeto]` tem `staging`, `homolog` e `production`: a `production` é a que a trava do QA usa. `cypress` e `postman` mapeiam projeto → pasta e só existem se o QA tem e usa a ferramenta. Preserve o bloco ao gravar pelos outros caminhos e, pelo QA, siga o Q9.

(No exemplo acima os blocos `po` e `qa` aparecem só como ilustração; num setup Dev eles não são criados.)

Ao terminar, diga que a config vale a partir do próximo `/devflow:devflow`, porque o mod relê o arquivo sempre que o fluxo começa.

O devflow funciona sem setup e em pastas que não estão registradas. Nesses casos ele só não tem os guias.

## Conectores (todos os modos)

Também roda sozinho com `/devflow:setup conectores`. Configura os destinos de envio (Jira, Monday, Slack, Gmail) usados pela skill `devflow:envio`. Uma pergunta por vez; o usuário pode pular qualquer conector.

1. **Quais estão ativos:** procure pela ação (o servidor costuma ser UUID), primeiro nas tools já disponíveis na sessão e depois com ToolSearch nas adiadas (se existir): `jira issue`, `monday board item`, `slack send message`, `gmail send email profile`. Liste o que achou e o que falta. Para o que falta, explique: conectar em Claude → Configurações → Conectores (claude.ai) ou, no Jira, `claude mcp add --transport http atlassian https://mcp.atlassian.com/v2/mcp` e login em `/mcp`.
2. **Conta da empresa:** o e-mail ou a conta conectada no Claude pode não ser a da empresa. Para cada conector ativo, chame a tool de identidade (`atlassianUserInfo`/`getAccessibleAtlassianResources`, `get_user_context`, perfil do Slack, `get_profile` do Gmail), mostre a conta e pergunte se é a da empresa. Se não for, pare esse conector e explique como reconectar com a conta certa; não grave nada dele. Se for, guarde em `connectors`: `jira.site`, `monday.account`, `slack.workspace`, `gmail.account`.
3. **Quais projetos usam os conectores:** a máquina pode ter projetos de outra empresa (ou pessoais), e os conectores enviam pela conta da empresa confirmada no passo 2. Pergunte (AskUserQuestion, `multiSelect`, com os projetos de `projects`; mais de 4, divida em perguntas) **quais projetos são desta empresa e podem enviar**. Nenhum vem marcado por padrão.
   - Projeto liberado = tem a chave `destinations[projeto]` (mesmo vazia, `{}`). Projeto sem a chave **não envia**: a skill de envio recusa e o mod barra as tools de envio quando a sessão está dentro dele.
   - Projeto que deixou de ser liberado: remova a chave `destinations[projeto]`.
   - Projeto do PO/QA sem código clonado (fora de `projects`): pergunte o nome dele também, se o PO/QA enviar por ele.
4. **Destinos padrão (só dos liberados):** para cada projeto liberado, pergunte o padrão de cada conector confirmado (liste com as tools quando der): `destinations[projeto].jira.project`, `.monday.board` (e `group`), `.slack.channel`, `.gmail.to` (lista de e-mails). É só sugestão: muda a cada envio.
5. **Agenda de e-mails:** pergunte os e-mails que costumam receber as entregas (QA, PO, cliente) e grave em `contacts` como `{ "name", "email" }`, sem duplicar. Os envios depois só selecionam dessa lista; e-mail novo usado num envio é oferecido para entrar nela.
6. Grave por **merge** no `devflow.json` (mostre e grave com confirmação), sem mexer em `mode`, `configured`, `projects`, `links`, `po` e `qa`.

Formato:

```json
"connectors": { "jira": { "site": "empresa.atlassian.net" }, "monday": { "account": "empresa" }, "slack": { "workspace": "empresa" }, "gmail": { "account": "voce@empresa.com" } },
"destinations": { "loja-backend": { "jira": { "project": "NFL" }, "monday": { "board": "1234567890" }, "slack": { "channel": "#loja-entregas" }, "gmail": { "to": ["qa@empresa.com"] } } },
"contacts": [{ "name": "Ana (QA)", "email": "ana@empresa.com" }]
```

`po.jira` e `qa.jira` antigos continuam valendo como padrão do Jira quando `destinations[projeto].jira` não existe, mas só liberam o envio se o projeto estiver em `destinations`. Sem o bloco `connectors` (setup de conectores nunca rodado), nada é barrado, como antes.

## Modo PO

Substitui os passos 3 a 6 do Dev. Continua **uma pergunta por vez**, e só grava com confirmação. O PO não precisa de caveman, ponytail nem Superpowers.

### P1. Plugins

Rode `claude plugin list` e mostre só o que falta, com os comandos:

| O quê | Comandos |
|---|---|
| marketplace `pm-skills` | `claude plugin marketplace add phuryn/pm-skills` |
| `pm-execution` | `claude plugin install pm-execution@pm-skills` |
| `pm-product-discovery` | `claude plugin install pm-product-discovery@pm-skills` |

- São só arquivos `SKILL.md`, sem scripts, hooks nem MCP.
- Rode cada comando **só com aprovação** e avise que plugin instalado só vale em sessão nova.
- **Opcionais:** `product-management` e `engineering` (Anthropic). Os dois trazem conectores MCP de terceiros (Slack, Linear, Notion e outros) que enviariam dados para fora. Plugins habilitados conectam seus MCPs no início da sessão, antes de qualquer autenticação, então **bloqueie antes de instalar**. Só ofereça com este procedimento, com aprovação do PO em cada passo:
  1. Leia o `.mcp.json` do plugin (no marketplace dele) e liste as URLs dos servidores.
  2. Grave em `~/.claude/settings.json` (com Read + Edit, sem apagar nada; se `mode` já for `po`, a trava barra essa escrita: mostre o trecho JSON exato e peça ao PO para colar, e confirme em `/mcp`; não tente contornar) uma entrada por servidor: `{ "deniedMcpServers": [ { "serverUrl": "https://mcp.exemplo.com/*" } ] }`. Prefira `serverUrl`; `serverName` (`plugin:<plugin>:<servidor>`) é só rótulo. Não servem `disabledMcpjsonServers` nem `enabledMcpjsonServers` (só valem para o `.mcp.json` do projeto).
  3. Só então instale/habilite o plugin e confirme em `/mcp`, numa sessão nova, que esses servidores não estão conectados. Se algum estiver, desabilite-o ali (`/mcp`, Disable) e avise o PO.
  Se o PO não quiser esse trabalho, não ofereça: os plugins `pm-skills` bastam.

### P2. System-design

Peça o link do repositório de system-design (GitHub).
- `~/system-design` não existe: `git clone <link> ~/system-design`.
- Existe com o mesmo remoto (`git -C ~/system-design remote get-url origin`): `git -C ~/system-design pull --ff-only`.
- Existe com **outro** remoto, ou não é um clone: **pare e pergunte**. Nunca sobrescreva.
- Sem acesso: explique que o PO precisa pedir permissão de leitura do repositório no GitHub.
- O `devflow.json` não deve ser versionado. Se `devflow.json` não estiver no `.gitignore` do clone, acrescente a linha `devflow.json` em `~/system-design/.git/info/exclude` lendo o arquivo e gravando com Edit/Write (nunca `echo >>`: o Bash não pode escrever em `~/system-design`).
- O `devflow.json` só é gravado no P7. Até lá o modo PO não está ativo e as travas não atrapalham o clone.

### P3. Projetos

Liste as pastas de `~/system-design/` que têm `docs/README.md` e pergunte de quais o PO é responsável.

### P4. Código

Para cada projeto escolhido, peça o link do repositório de código e a pasta (padrão `~/projetos/<projeto>`). O PO pode pular projetos: sem código clonado, o projeto não entra em `projects` e segue só com os guias.
1. `git clone --depth 1 --no-single-branch <link> <pasta>` (só leitura, sem instalar nada).
2. `git -C <pasta> ls-remote --heads origin`: liste as branches, proponha qual é Production, Staging e Homolog e o PO confirma. Ambiente sem branch fica de fora.
3. Guarde o projeto em `projects` (`name`, `path` absoluto, `stack`) e o mapa em `po.branches[projeto]` (`production`, `staging`, `homolog`).

### P5. Conectores

Rode a seção **Conectores** acima. Se o PO usa Jira e não tem `destinations[projeto].jira`, o padrão antigo `po.jira[projeto] = { site, project }` também serve.

### P6. Exportação

Rode `pandoc --version`. Se faltar, mostre `sudo apt install pandoc` e rode **só com aprovação**.

### P7. Gravar

Monte o `devflow.json` no formato do passo 7 do Dev. Se já existir, faça **merge**: `projects` por `name` (acrescenta ou atualiza os do PO e mantém os projetos Dev existentes), `links` intactos, `po` mesclado (`systemDesignRepo`, `jira` e `branches` por projeto). Acrescente `"po"` em `configured` sem duplicar e defina `mode: "po"`. Sem arquivo, crie com `links: []`. Mostre o arquivo e grave depois da confirmação.

Ao terminar, diga que o painel já atualiza e que o fluxo começa com `/devflow:po <atividade>`.

## Modo QA

Substitui os passos 3 a 6 do Dev. Continua **uma pergunta por vez**, e só grava com confirmação. O QA não precisa de caveman, ponytail nem Superpowers. O Claude do QA nunca toca no banco de dados nem executa nada em Production.

### Q1. Plugins

Nenhum plugin é obrigatório; para enviar, ao menos um conector (Jira, Monday, Slack ou Gmail, no Q7). Recomende a extensão do Chrome (claude-in-chrome) para o navegador. Rode `claude plugin list` só se o QA quiser conferir.

### Q2. System-design

Igual ao **P2 do PO**: clone ou `pull --ff-only`, parar se o remoto for outro, e `devflow.json` no `.git/info/exclude`.

### Q3. Projetos

Liste as pastas de `~/system-design/` que têm `docs/README.md` e pergunte quais o QA vai testar.

### Q4. Código

Igual ao **P4 do PO**, **sem** o mapa de branches (o QA testa ambientes, não código): clone raso, só leitura, e o projeto vai para `projects` (`name`, `path` absoluto, `stack`).

### Q5. Ambientes

Para cada projeto, peça a URL de **staging**, **homolog** e **production** e grave em `qa.envs[projeto]` (`http(s)://`). Ambiente que o projeto não tem fica de fora. **Production é obrigatória quando o projeto tem Production**: avise o QA que é ela que a trava usa para barrar o Claude (comandos, WebFetch, navegador e MCP em hosts de Production). Sem nenhuma URL de Production configurada, Cypress, newman, WebFetch e Chrome passam a pedir confirmação.

### Q6. Cypress e Postman (opcionais)

O QA hoje pode não ter repositório próprio de Cypress. Para **cada ferramenta e projeto**, pergunte se o QA **tem e quer usar** no fluxo. Só com "sim":
1. Peça a pasta (`qa.cypress[projeto]` ou `qa.postman[projeto]`; caminho absoluto).
2. Confira com `npx cypress --version` / `npx newman --version` dentro da pasta. Se faltar, ofereça instalar e rode **só com aprovação** (a trava só deixa instalar dentro das pastas já gravadas em `qa.cypress`/`qa.postman`). Se o modo já é `qa`, a pasta nova ainda não está lá e o `npm install` seria barrado: **primeiro grave a pasta no `devflow.json`** (merge do Q9, com confirmação do QA) **e só então instale**.
3. Se a pasta do Cypress fica **dentro do clone do projeto** e as dependências estão no `package.json` da raiz, a trava barra `npm install`/`npm ci` na raiz: peça ao QA para rodar ele mesmo `! npm ci` na raiz do projeto. O Cypress roda a partir da pasta configurada, com `--project <raiz do projeto>` quando o `cypress.config.*` está na raiz.

Sem "sim", **não grave a chave** e o fluxo segue sem a ferramenta.

### Q7. Conectores

Igual ao **P5 do PO** (seção **Conectores**).

### Q8. Exportação

Igual ao **P6 do PO** (`pandoc --version`; instalar só com aprovação).

### Q9. Gravar

Igual ao **P7 do PO**, com `qa` no lugar de `po`: merge em `projects` por `name` (mantém os projetos Dev e PO), `links` intactos, `qa` mesclado (`systemDesignRepo`, `envs`, `cypress`, `postman` e `jira` por projeto), sem apagar o bloco `po`. Acrescente `"qa"` em `configured` sem duplicar e defina `mode: "qa"`. Sem arquivo, crie com `links: []`. Mostre o arquivo e grave depois da confirmação. Mudar depois os alvos de `qa` no `devflow.json` pede confirmação do QA (trava).

Ao terminar, diga que o painel já atualiza e que o fluxo começa com `/devflow:qa <CHAVE-JIRA>`.
