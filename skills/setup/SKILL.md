---
name: setup
description: Configura o devflow nesta máquina — projetos, como se comunicam, CLAUDE.md, guias de system-design e plugins. Use em /devflow:setup, ou quando o usuário pedir para configurar o devflow, registrar um projeto ou atualizar os guias de um projeto.
argument-hint: [po | o que mudar]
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
- **Se existe:** mostre um resumo com os projetos (nome, caminho, stack), os links e quais projetos já têm `docs/README.md`. Pergunte o que mudar: adicionar projeto, remover, editar links, atualizar guias ou revisar plugins. Faça só os passos que valem para a resposta.
- **Se não existe:** pergunte "Dev ou PO?". PO segue a seção "Modo PO"; Dev faz o setup do zero, passos 2 a 7.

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
  }
}
```

Regras do arquivo:
- `version` é `1`.
- `mode` é `dev`, `po` ou `qa`. Ausente = `dev`. Preserve o valor que já existe. Ele só muda com `/devflow:mode` ou no fim do setup do PO (P7).
- `configured` lista os modos cujo setup terminou nesta máquina. **No fim de qualquer caminho (Dev ou PO), acrescente o modo sem duplicar** e preserve os que já estavam. Config antiga sem `configured` e sem `po`, com projetos, conta como `["dev"]`.
- `po` só existe depois do setup do PO (campos `systemDesignRepo`, `jira` e `branches`, todos opcionais). Preserve o que já houver ao gravar pelo caminho Dev, e, ao gravar pelo caminho PO, siga o P7 (merge, sem perder projetos Dev nem `links`).
- Cada `name` é kebab-case e único.
- `path` é absoluto, sem `/` no fim.
- `via` é `docker`, `url`, `ngrok` ou `outro`.
- Um JSON inválido é ignorado pelo mod, e o fluxo segue sem guias.

(No exemplo acima o bloco `po` aparece só como ilustração; num setup Dev ele não é criado.)

Ao terminar, diga que a config vale a partir do próximo `/devflow:devflow`, porque o mod relê o arquivo sempre que o fluxo começa.

O devflow funciona sem setup e em pastas que não estão registradas. Nesses casos ele só não tem os guias.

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

### P5. Jira

1. Confira se o conector da Atlassian está ativo (`claude mcp list`). Se não estiver, mostre:
   ```bash
   claude mcp add --transport http atlassian https://mcp.atlassian.com/v2/mcp
   ```
   e peça ao PO para abrir `/mcp` e fazer o login (OAuth). O site da empresa pode precisar de liberação do admin da Atlassian.
2. Conectado, liste os projetos Jira visíveis e pergunte o destino padrão de cada projeto: `po.jira[projeto] = { site, project }`. O PO pode pular. É só sugestão: ele troca a cada envio.

### P6. Exportação

Rode `pandoc --version`. Se faltar, mostre `sudo apt install pandoc` e rode **só com aprovação**.

### P7. Gravar

Monte o `devflow.json` no formato do passo 7 do Dev. Se já existir, faça **merge**: `projects` por `name` (acrescenta ou atualiza os do PO e mantém os projetos Dev existentes), `links` intactos, `po` mesclado (`systemDesignRepo`, `jira` e `branches` por projeto). Acrescente `"po"` em `configured` sem duplicar e defina `mode: "po"`. Sem arquivo, crie com `links: []`. Mostre o arquivo e grave depois da confirmação.

Ao terminar, diga que o painel já atualiza e que o fluxo começa com `/devflow:po <atividade>`.
