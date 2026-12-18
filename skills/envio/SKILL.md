---
name: envio
description: Envia uma atualização ou entrega do devflow (atividade, documento, "Como testar", validação, PR) para Jira, Monday, Slack e/ou Gmail pelos conectores já conectados no Claude, conferindo antes se cada conector está na conta da empresa. Use quando os fluxos PO, QA ou Dev chegarem a um ponto de envio, ou quando o usuário pedir para avisar/enviar/notificar uma entrega do projeto ou da atividade por Jira, Monday, Slack ou e-mail.
argument-hint: <o que enviar> [projeto] [atividade]
---

# Envio

Envio: $ARGUMENTS

Quem chama (PO, QA ou Dev) já preparou o conteúdo: o documento, o resumo e os anexos. Esta skill só escolhe os destinos, confere as contas e envia. Use a linguagem do modo que chamou: pt-BR completo no PO e no QA, curto no Dev.

Os quatro destinos valem o mesmo: o usuário escolhe qualquer combinação de Jira, Monday, Slack e Gmail.

## 1. Ler a config

Leia `~/system-design/devflow.json` (pode não existir: siga sem padrões). Use estes blocos:

- `connectors.<destino>`: a conta da empresa em cada conector. `jira.site` (ex.: `empresa.atlassian.net`), `monday.account` (nome ou slug da conta), `slack.workspace`, `gmail.account` (e-mail da empresa).
- `destinations[projeto].<destino>`: o padrão do projeto. `jira.project`, `monday.board` (e `group`, opcional), `slack.channel`, `gmail.to` (lista de e-mails).
- `contacts`: a agenda de e-mails, `[{ "name": "...", "email": "..." }]`.
- Legado: sem `destinations[projeto].jira`, use `po.jira[projeto]` ou `qa.jira[projeto]` como padrão do Jira.

**Projeto liberado?** Descubra o projeto do envio (o que quem chamou passou, o da pasta da sessão ou, na dúvida, pergunte). Com o bloco `connectors` na config, só envie se existir `destinations[projeto]`. Se não existir, **pare**: diga que o projeto não está liberado para os conectores (pode ser de outra empresa), não ofereça destinos e oriente `/devflow:setup conectores` para liberar. O mod também barra as tools de envio quando a sessão está dentro de um projeto não liberado. Sem o bloco `connectors` (setup nunca rodado), siga e sugira o setup uma vez.

## 2. Detectar os conectores ativos

Nos conectores do Claude, o nome do servidor aparece como UUID (`mcp__<uuid>__<ação>`), então procure pela **ação**:

1. Primeiro, nas tools já disponíveis nesta sessão.
2. Depois, com ToolSearch, nas tools adiadas (deferred), em uma só rodada.
3. Se ToolSearch não existir nesta máquina, use só a lista de tools da sessão.


| Destino | Procure | Tools típicas |
|---|---|---|
| Jira | `jira issue comment attachment` | `createJiraIssue`, `addCommentToJiraIssue`, `uploadAttachmentToJiraIssue`, `atlassianUserInfo` |
| Monday | `monday create item update board` | `create_item`, `create_update`, `get_board_info`, `get_user_context` |
| Slack | `slack send message channel` | `slack_send_message`, `slack_search_channels`, `slack_read_user_profile` |
| Gmail | `gmail send email draft profile` | `send_email`/`send_message`, `create_draft`, `get_profile` |

Só ofereça o que existe. Para o que faltar e estiver configurado no `devflow.json`, diga em uma linha que o conector não está conectado nesta sessão (Claude → Configurações → Conectores, ou `/mcp`) e siga com os outros.

## 3. Conferir a conta (antes de qualquer envio)

O conector envia **pela conta que está ligada ao Claude**, que pode não ser a da empresa (ex.: Gmail pessoal). Para cada destino escolhido, chame a tool de identidade e compare com `connectors.<destino>`:

- Jira: o site acessível (`getAccessibleAtlassianResources` ou `atlassianUserInfo`) contém `jira.site`.
- Monday: `get_user_context` (conta e usuário) bate com `monday.account`.
- Slack: o workspace do usuário bate com `slack.workspace`.
- Gmail: o e-mail do perfil é `gmail.account`.

**Diferente:** pare esse destino. Mostre a conta conectada × a esperada e explique: desconectar e conectar de novo com a conta da empresa em Claude → Configurações → Conectores. Não envie pela conta errada, nem "só desta vez".
**Sem `connectors.<destino>` gravado:** mostre a conta conectada e pergunte se é a da empresa. Se sim, ofereça gravar em `connectors` (passo 6).
**Sem tool de identidade:** avise que não deu para conferir e peça confirmação explícita da conta.

## 4. Escolher destinos e destinatários

Uma pergunta (AskUserQuestion, `multiSelect`) com os destinos ativos, com o padrão do projeto marcado na descrição. Depois, por destino escolhido:

- **Jira:** projeto e tipo (padrão do projeto; liste com as tools da Atlassian se precisar). Atividade nova ou comentário na existente, conforme quem chamou.
- **Monday:** board (padrão do projeto) e, para atividade nova, o grupo; para atualização, o item (procure pelo nome ou chave da atividade).
- **Slack:** canal (padrão do projeto) ou pessoa.
- **Gmail:** destinatários **selecionados da agenda**: pergunta `multiSelect` com os e-mails de `destinations[projeto].gmail.to` primeiro e depois os de `contacts` (4 opções por pergunta e até 4 perguntas numa chamada: até 16 contatos selecionáveis; além disso, use "Outro"). E-mail novo entra por "Outro": valide o formato e, ao final, ofereça salvá-lo (passo 6). Pergunte também se quer cópia (cc).

## 5. Mostrar e enviar

Mostre, por destino: conta de envio, destino exato (projeto/board/canal/e-mails), título ou assunto, corpo e anexos. **Só envie depois da confirmação do usuário.** O mod também pede confirmação na ferramenta para mensagem do Slack, e-mail, update do Monday e comentário: é esperado.

- Corpo: o resumo que quem chamou preparou, com o link da atividade (Jira/Monday) e, se houver, do PR. No Slack, curto (até ~10 linhas) com o link; no e-mail, assunto `[<projeto>] <atividade>: <o que é>` e o resumo completo.
- Anexo: Jira com `uploadAttachmentToJiraIssue`; Monday pelo fluxo de upload do conector (`get_asset_upload_url` → `finalize_asset_upload`), se existir; Slack e Gmail recebem o link ou o texto, porque os conectores costumam não anexar arquivo local. Se a tool não anexar, diga e peça para anexar à mão.
- Gmail sem tool de envio (só `create_draft`): crie o rascunho e avise que precisa ser enviado pelo Gmail. Não diga que enviou.
- Falhou: diga qual destino falhou e o erro, e siga com os outros. No fim, liste o que foi enviado, com os links, e o que não foi.

Nunca invente link, ID de board ou canal: use o que a tool devolveu.

## 6. Guardar para a próxima

Ao final, se surgiu algo novo, ofereça gravar **em uma pergunta só** no `~/system-design/devflow.json` (merge, preservando todo o resto):

- e-mails novos em `contacts` (sem duplicar pelo e-mail; peça o nome se não souber) e, se o usuário quiser, em `destinations[projeto].gmail.to`;
- canal, board ou projeto usados como novo padrão em `destinations[projeto]` (só de projeto já liberado; liberar projeto é só pelo setup);
- conta confirmada em `connectors.<destino>`.

Só grave com o sim do usuário.
