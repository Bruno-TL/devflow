---
name: mode
description: Troca ou mostra o modo do devflow nesta máquina (Dev, PO ou QA). Use em /devflow:mode, quando o usuário pedir para trocar de modo ou perguntar em qual modo o devflow está, ou citar "modo PO", "modo Dev" ou "modo QA".
argument-hint: [po|dev|qa]
---

# Devflow: modo

Pedido: $ARGUMENTS

Fale em pt-BR. A config fica em `~/system-design/devflow.json`. Use caminho absoluto (descubra a home com `echo $HOME`).

## Sem argumento

Leia `~/system-design/devflow.json` com Read e mostre:

```
Modo atual: <Dev|PO|QA>
  Dev   <Ativo | Configurado | Inativo>
  PO    <...>
  QA    Inativo · em breve
```

- **Ativo:** é o `mode` atual (ausente = `dev`).
- **Configurado:** o modo está em `configured`, mas não é o atual. Config antiga sem `configured` e sem `po`, com pelo menos um projeto, conta como `["dev"]`.
- **Inativo:** o modo não está em `configured`. O QA fica sempre Inativo, "em breve".
- Modo Ativo que não está em `configured`: acrescente `· falta setup` e sugira `/devflow:setup`.
- Sem arquivo: `Modo atual: Dev`, com Dev `Ativo · falta setup`.

Termine listando as opções: `/devflow:mode po`, `/devflow:mode dev`, `/devflow:mode qa`.

## Com argumento (`po`, `dev` ou `qa`)

1. Se o argumento não for um desses três, diga os valores válidos e pare.
2. **Saindo do PO** (modo atual `po` e novo modo diferente): avise que as travas do PO saem (código liberado, GitHub liberado) e peça confirmação ao usuário **antes de gravar**. Sem confirmação, não grave. O mod também pergunta na hora da escrita.
3. Grave o `mode` no `devflow.json` **preservando todos os outros campos** (`projects`, `links`, `configured`, `po` e qualquer outro). Leia o arquivo, troque só `mode` e escreva de volta com Edit (ou Write com o conteúdo completo).
4. Se o arquivo não existir:
   - Para `po` com `~/system-design/.git` ausente: **não crie** o `devflow.json`. Mande o usuário para `/devflow:setup po` (caminho PO), que clona o system-design primeiro e grava o `devflow.json` com `mode: "po"` no fim. Pare aqui.
   - Nos demais casos, crie `~/system-design/devflow.json` com:

   ```json
   { "version": 1, "mode": "<modo>", "projects": [], "links": [] }
   ```

   Crie a pasta `~/system-design/` se faltar.
5. Confirme a troca em uma linha. O painel do mod atualiza sozinho.

## Próximo passo

- **PO** sem `po.systemDesignRepo`: sugira `/devflow:setup po` para configurar o modo PO. Com setup feito, sugira `/devflow:po <atividade>`.
- **Dev:** sugira `/devflow:devflow <tarefa>`. Sem projetos, lembre do `/devflow:setup` (opcional).
- **QA:** diga "ainda não disponível; painel Dev". O modo grava, mas o painel e o fluxo seguem o do Dev.
