---
name: setup
description: Configura o devflow nesta máquina — projetos, como se comunicam, CLAUDE.md, guias de system-design e plugins. Use em /devflow:setup, ou quando o usuário pedir para configurar o devflow, registrar um projeto ou atualizar os guias de um projeto.
argument-hint: [o que mudar]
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
- **Se existe:** mostre um resumo com os projetos (nome, caminho, stack), os links e quais projetos já têm `docs/README.md`. Pergunte o que mudar: adicionar projeto, remover, editar links, atualizar guias ou revisar plugins. Faça só os passos que valem para a resposta.
- **Se não existe:** faça o setup do zero, passos 2 a 7.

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
  "projects": [
    { "name": "loja-frontend", "path": "/home/u/projetos/loja-frontend", "stack": "vue3", "claudeMd": true },
    { "name": "loja-backend", "path": "/home/u/projetos/loja-backend", "stack": "laravel12", "claudeMd": true }
  ],
  "links": [
    { "from": "loja-frontend", "to": "loja-backend", "via": "url", "detail": "VITE_API_URL=http://localhost:8000/api; front chama o back por REST com Sanctum" }
  ]
}
```

Regras do arquivo:
- `version` é `1`.
- Cada `name` é kebab-case e único.
- `path` é absoluto, sem `/` no fim.
- `via` é `docker`, `url`, `ngrok` ou `outro`.
- Um JSON inválido é ignorado pelo mod, e o fluxo segue sem guias.

Ao terminar, diga que a config vale a partir do próximo `/devflow:devflow`, porque o mod relê o arquivo sempre que o fluxo começa.

O devflow funciona sem setup e em pastas que não estão registradas. Nesses casos ele só não tem os guias.
