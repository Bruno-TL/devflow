---
name: qa
description: Fluxo do QA no ciclo 1 (contexto → plano de teste → execução → aprovação → documento → entrega) e registro da validação em Production. Use em /devflow:qa, quando o usuário escrever "use o fluxo de testes", pedir para testar uma atividade do Jira ou quando o modo QA redirecionar para cá.
argument-hint: <CHAVE-JIRA> | producao <CHAVE-JIRA>
---

# Devflow QA

Atividade: $ARGUMENTS

O painel do mod acompanha a **atividade** (criar o documento do ciclo 1, Chrome/Cypress/newman, `Status: ciclo 1 aprovado`, pandoc, envio por Jira, Monday, Slack ou Gmail), só para frente; não lê os anúncios `Estágio N/6`. Se ficar para trás, o usuário pode usar `/devflow-stage <id>`. Não há skills externas neste fluxo.

## 0. Antes de tudo

1. Leia `~/system-design/devflow.json`. Se `mode` não for `qa`, **pare** e sugira `/devflow:mode qa`. Sem `qa.envs`, sugira `/devflow:setup qa` e **pare**.
2. **Não invoque caveman nem ponytail.** Use linguagem completa, em pt-BR, com o QA e no documento (ele vai para outra pessoa).
3. **Uma pergunta por vez** ao QA.
4. Diga em uma linha: o Claude não toca no banco de dados nem executa nada em Production; as queries são rodadas pelo QA. A aprovação do ciclo 1 é sempre do QA.
5. Se os argumentos começarem com `producao` (ou `produção`), vá para a seção **Production**. Senão, é o ciclo 1.

**Atividade (Jira ou Monday):** leia a atividade e os comentários/updates com as tools do conector ativo (Jira: `getJiraIssue` e afins; Monday: busca do item e `get_updates`). Em documento antigo o campo da Identificação é `Atividade Jira:`; mantenha. Anexo pode não ser legível pelo conector; use o comentário em texto que o Dev deixou. Se faltar o "Como testar" ou o documento do PO, avise o QA e siga com o que tiver.

## Ciclo 1

Siga na ordem. Anuncie cada estágio com `Estágio N/6: <nome>`. A partir do estágio 2, ao entrar em cada estágio, atualize o campo `Estágio: N` do documento: a retomada usa esse campo e não refaz a execução depois da aprovação.

| # | Estágio |
|---|---|
| 1 | Contexto |
| 2 | Plano de teste |
| 3 | Execução |
| 4 | Aprovação |
| 5 | Documento |
| 6 | Entrega |

### Estágio 1/6: Contexto

1. **Retomada:** procure `~/docs/qa/*/*-<CHAVE>-ciclo1.md`. Se existir, abra, diga em que estágio parou (campo `Estágio` da Identificação) e siga dele. Reteste depois da correção do Dev cai aqui e volta ao Estágio 3.
2. Sem documento: leia a atividade no Jira ou no Monday (descrição e comentários: documento do PO com os critérios de aceite e o "Como testar" do Dev).
3. Pergunte o projeto e o ambiente (staging ou homolog), usando `qa.envs`. Production não é opção no ciclo 1.
4. Pergunte o nome do QA (uma pergunta). Ele vai no campo `QA:` do documento e no comentário de Production.
5. `git -C ~/system-design pull --ff-only` (se falhar, avise e siga) e leia `~/system-design/<projeto>/docs/README.md`.
6. Se faltar o "Como testar", avise e siga com o que tem.

### Estágio 2/6: Plano de teste

1. Monte a lista de casos: (a) critérios de aceite do PO, (b) passos do Dev, (c) **regressão em volta**, a partir dos guias e do código (ex.: orçamento → pedido → integração). Leitura de código: guias primeiro, depois Grep/Read pontuais; nunca varra o repositório.
2. Se o projeto tem `qa.cypress` ou `qa.postman`, pergunte se usa nesta atividade. Sem a chave, o fluxo segue sem a ferramenta.
3. Marque cada caso como `Claude` (Cypress/newman, se em uso, ou Chrome) ou `QA` (manual ou query).
4. Mostre a lista e peça a aprovação do QA.
5. **Crie o documento já aqui:** leia `modelo.md` (na pasta base desta skill, a "Base directory for this skill" que você recebeu) e crie `~/docs/qa/<projeto>/YYYY-MM-DD-<CHAVE>-ciclo1.md` com Write, nunca com `cp`. Crie a pasta se faltar. Rascunho com `QA: <nome>`, `Status: ciclo 1 em andamento`, `Estágio: 2`, `Production: —`, os casos nas seções 2, 3 e 5 e a seção 4 "Massa de dados" com as queries do "Como testar" do Dev, copiadas como texto (o Claude nunca as executa; quem roda é o QA).

### Estágio 3/6: Execução

- Casos `Claude`: rode no ambiente escolhido (staging ou homolog), apontando **explicitamente** a URL do ambiente (`--config baseUrl=...`, `CYPRESS_BASE_URL=...`, environment do Postman de staging/homolog). Nunca use Production; nos specs, use caminhos relativos (`cy.visit('/x')`), nunca a URL de Production.
- **Cypress dentro do clone do projeto:** as dependências ficam no `package.json` da raiz do projeto e `npm install`/`npm ci` na raiz é barrado. Se faltarem, peça ao QA para rodar ele mesmo `! npm ci` na raiz. Rode o Cypress a partir da pasta configurada, com `--project <raiz do projeto>` quando o `cypress.config.*` está na raiz.
- **Chrome:** depois de qualquer clique ou tecla que possa mudar a página, chame `tabs_context_mcp` antes da próxima ação; assim o mod vê se a aba caiu em Production. Se caiu, navegue de volta para staging/homolog.
- Casos `QA`: mostre o passo e a query do Dev na hora certa e **espere** o resultado. Não rode query nenhuma.
- A cada resultado (passou, falhou ou bloqueado, com evidência), atualize a seção 5 do documento e o campo `Estágio`, para a retomada em outra sessão.
- Para cada falha, ofereça a **mensagem de bug pronta para colar**: passos para reproduzir, esperado × obtido, ambiente e evidência. O bug vai para o Dev por conversa; não abra issue no Jira.

### Estágio 4/6: Aprovação

Mostre o resumo (casos, resultados, falhas). **Pare e espere** o QA aprovar o ciclo 1; nunca aprove por ele. Pergunte se registra as falhas sem resolução em "Pendências conhecidas" (sim ou não).

### Estágio 5/6: Documento

Complete o documento criado no estágio 2: seções 6 a 8 (pendências só se o QA quis, "Como testar no ciclo 2", roteiro de Production) e `Status: ciclo 1 aprovado`. O "Como testar no ciclo 2" é um roteiro prático, passo a passo, para outra pessoa.

### Estágio 6/6: Entrega

Pergunte: **Baixar** ou **Enviar** (pode fazer os dois).
- **Baixar:** gere o `.docx` ao lado do `.md` e mostre o caminho:

  ```bash
  pandoc ~/docs/qa/<projeto>/<arquivo>.md -o ~/docs/qa/<projeto>/<arquivo>.docx
  ```

- **Enviar:** gere o `.docx` (como em Baixar) e invoque a skill `devflow:envio` (ferramenta Skill) com: "entrega do ciclo 1 da atividade <CHAVE>", o resumo do resultado e o `.docx`. Ela detecta os conectores ativos (Jira, Monday, Slack, Gmail), confere se estão na conta da empresa e só envia com a confirmação do QA. No Jira/Monday, o resumo vai como comentário/update **na própria atividade testada**, com o `.docx` anexo; Slack e Gmail recebem o aviso com o link.

Editar ou transicionar a atividade pede autorização do usuário.

## Production

Entrada: `producao <CHAVE-JIRA>`, em sessão nova, depois do deploy. Anuncie `Production`.

1. Ache o documento em `~/docs/qa/*/*-<CHAVE>-ciclo1.md`. Sem ele, avise e pare.
2. Mostre o roteiro da seção 8, **um passo por vez**. O Claude não executa nada (nem navegador, nem Cypress, nem query); o QA testa e informa o resultado.
3. No fim, **com confirmação do QA**: preencha a seção 9 (data, QA, resultado por passo), troque `Production: —` por `Production: validado em <data>` na Identificação e invoque `devflow:envio` com "validação em Production da atividade <CHAVE>" e o texto "Validado em Production em <data> por <QA>" (nome do campo `QA:` do documento; se faltar, pergunte), para os destinos que o QA escolher.
4. **Falha em Production:** redija a mensagem para o Dev (passos, esperado × obtido, evidência), registre a falha na seção 9 e **não** escreva "validado" nem comente "Validado em Production".
