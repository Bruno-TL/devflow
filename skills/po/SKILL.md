---
name: po
description: Fluxo de documentação do PO, do contexto ao envio da atividade (contexto → descoberta → documento → revisão → aceite → envio por Jira, Monday, Slack ou Gmail). Use em /devflow:po, quando o usuário escrever "use o fluxo de documentação", pedir "documentação do PO" ou quando o modo PO redirecionar para cá.
argument-hint: <atividade>
---

# Devflow PO

Atividade: $ARGUMENTS

O painel do mod acompanha cada estágio detectando a skill que você invoca. Por isso, **invoque cada skill com a ferramenta Skill** (nunca "de memória"), senão o painel não anda.

## 0. Antes de tudo

1. Leia `~/system-design/devflow.json`. Se `mode` não for `po`, **pare** e sugira `/devflow:mode po`. Sem `po.systemDesignRepo`, sugira também `/devflow:setup`.
2. **Não invoque caveman nem ponytail.** Use linguagem completa e profissional, em pt-BR, com o PO e no documento.
3. **Uma pergunta por vez** ao PO.
4. Diga em uma linha: o modo PO não altera código, não sobe nada ao GitHub, e alterar Jira/Monday ou documento assinado pede autorização.

## Estágios

Siga na ordem. Anuncie cada um com `Estágio N/6: <nome>`.

| # | Estágio | Skill a invocar (ferramenta Skill) |
|---|---|---|
| 1 | Contexto | esta própria skill (`devflow:po`) |
| 2 | Descoberta | `stakeholder-map`, `identify-assumptions-existing` ou `identify-assumptions-new`, `interview-script` |
| 3 | Documento | `user-stories`, `test-scenarios`, `create-prd` (referência), `job-stories` |
| 4 | Revisão | `pre-mortem` |
| 5 | Aceite | Bash com `pandoc` |
| 6 | Envio | `devflow:envio` (criar a atividade no Jira/Monday e avisar no Slack/Gmail) |

As skills de descoberta, documento e revisão vêm do plugin `pm-skills` (`/devflow:setup` instala). Se uma não existir, faça o passo você mesmo e diga em uma linha que pulou a skill.

## Estágio 1/6: Contexto

1. `git -C ~/system-design pull --ff-only`. Se falhar, avise e siga com o que tem.
2. **Projeto:** liste os `projects` do `devflow.json` e as pastas de `~/system-design/` que têm `docs/README.md`. Pergunte qual.
3. **Situação:** pergunte `iniciando`, `novo` ou `legado`.
4. **Ambiente do código** (só se a situação não for `iniciando` e o projeto tiver código clonado em `projects[].path`): pergunte
   "De qual ambiente pego o código para contexto? Production | Staging | Homolog | Não usar código".
   Mostre só os ambientes que existem em `po.branches[projeto]`. Com a escolha, atualize só essa branch (`<path>` é o `path` do projeto):
   - `git -C <path> fetch --depth 1 origin <branch>`
   - `git -C <path> switch --detach origin/<branch>` (clone raso: `merge --ff-only` falha com "unrelated histories")

   Se algum passo falhar, avise o PO e siga com o que tem. Nunca use `reset --hard` nem apague nada.
5. Registre `Base do código: <Ambiente> (<branch>, commit <git -C <path> rev-parse --short HEAD>)`. Sem código: `Base do código: não usado`.
6. Leia `~/system-design/<projeto>/docs/README.md` (os guias).

**Leitura de código:** guias primeiro. Depois Grep/Read pontuais, ou o subagente `Explore` com uma pergunta objetiva. **Nunca varra o repositório.**

## Estágio 2/6: Descoberta

Levante com o PO, uma pergunta por vez: o problema, quem pede, quem aprova, o objetivo e o indicador de sucesso.
- Invoque `stakeholder-map` para mapear envolvidos e aprovadores.
- Projeto `iniciando`: invoque `identify-assumptions-new`. `novo` ou `legado`: `identify-assumptions-existing`.
- Invoque `interview-script` quando houver cliente ou usuário a entrevistar.

## Estágio 3/6: Documento

1. Leia `modelo.md` (na pasta base desta skill, a "Base directory for this skill" que você recebeu) e crie o documento com Write em `~/docs/po/<projeto>/YYYY-MM-DD-<slug>.md`, sem usar `cp`. Crie a pasta se faltar. Use a data de hoje e um slug curto em kebab-case.
2. Preencha as 14 seções. Invoque `user-stories` e `test-scenarios` para a seção 10, `job-stories` quando fizer sentido, e use `create-prd` como referência de estrutura.
3. Novo e legado: busque as regras de negócio no código **antes** de escrever "Como funciona hoje" e "Regras de negócio".
4. Cada situação muda o documento:
   - **iniciando:** sem código e talvez sem guia. A seção 5 vira "Situação atual do negócio". Decisões técnicas iniciais podem ir em "Notas para o Dev".
   - **novo:** guias e código recentes. "Como funciona hoje" curto.
   - **legado:** "Como funciona hoje" obrigatório e detalhado, com base no código. "Impacto" lista telas, APIs e integrações tocadas.
5. Linguagem de negócio nas seções 1 a 13. Arquivos, tabelas e endpoints vão só na seção 14.

## Estágio 4/6: Revisão

Invoque `pre-mortem`. Procure lacunas, contradições com o código, riscos e dúvidas para o cliente. Corrija o documento e leve as dúvidas em aberto ao PO.

## Estágio 5/6: Aceite

1. Gere o .docx **sem** a seção "Notas para o Dev": corte do título `## 14. Notas para o Dev` até o fim para um arquivo temporário em `/tmp` (por exemplo com `sed '/^## 14\. Notas para o Dev/,$d'`) e rode:

   ```bash
   pandoc /tmp/<arquivo>.md -o ~/docs/po/<projeto>/<mesmo-nome>.docx
   ```

2. Diga ao PO onde está o .docx para enviar ao cliente. **Pare e espere** o PO dizer quem aceitou e quando. Não avance sem essa resposta.
3. Com a resposta, grave o aceite: um Write com o arquivo inteiro, ou Edits em que `Status: assinado` só entra no último. Preencha a tabela da seção 13 e a linha `Aceite: <nome>, <data>` na Identificação. Nunca faça um Edit depois de o status estar assinado.

**Depois do aceite**, qualquer mudança vira novo arquivo `...-v2.md` (leia o assinado e crie o `-v2.md` com Write, já com `Status: rascunho` e a `Versão` nova; nunca `cp`, que nasce assinado e trava o primeiro Edit) e o fluxo volta ao Estágio 5/6. Não edite o `.md` assinado nem regere o .docx dele: o mod pede autorização. O único Edit esperado no documento assinado é o do link da atividade.

## Estágio 6/6: Envio

Só depois do aceite confirmado. O envio passa pela skill `devflow:envio` (invoque com a ferramenta Skill): ela detecta os conectores ativos (Jira, Monday, Slack, Gmail), confere se cada um está na conta da empresa e só envia com a confirmação do PO.

1. Prepare o conteúdo: título da atividade e descrição = o documento inteiro, com a linha `Aceite: <nome>, <data>` no topo.
   O formato aceito e o limite de tamanho variam por conector. Acima de ~30 mil caracteres, use o resumo (seções 1 a 3, 6, 7, 10 e 14) e mande o .docx completo como anexo.
2. Pergunte ao PO qual arquivo anexar: a cópia assinada que ele recebeu do cliente, ou o .docx exportado (que não é a versão assinada).
3. Invoque `devflow:envio` com: "atividade nova do projeto <projeto>: <título>", o conteúdo e o anexo. A atividade é criada no tracker escolhido (Jira e/ou Monday); Slack e Gmail recebem o aviso com o link.
4. Grave o link da atividade no campo `Atividade:` da Identificação (em documento antigo o campo é `Jira:`) e mostre ao PO. Esse Edit mexe num documento já assinado, então o mod vai pedir autorização: avise o PO antes, dizendo que é só para registrar o link, e peça que autorize.

Editar ou transicionar uma atividade já criada (Jira ou Monday) pede autorização do usuário.
