# Como testar: <CHAVE> — <título da atividade>

**Atividade:** <CHAVE> (<link do Jira ou Monday>)
**Projeto:** <projeto>
**Autor (Dev):** <nome> · **Data:** <AAAA-MM-DD>
**Branch / PR:** <branch ou link>

## 1. Ambiente

- Ambiente onde está publicado: <staging | homolog>
- URL: <url>
- Usuário/perfil de teste: <perfil; nunca coloque senha aqui>

## 2. Pré-requisitos

- <flag, configuração, permissão ou dado que precisa existir antes do teste>

## 3. Massa de dados

Queries SQL para o **QA** rodar (o Claude não executa). Cada uma diz o que faz.

| # | O que faz | Query |
|---|-----------|-------|
| 1 | <ex.: acha um cliente elegível> | `SELECT ...` |
| 2 | <ex.: prepara um pedido no status X> | `UPDATE ...` |

## 4. Passos manuais

| # | Passo | Resultado esperado |
|---|-------|--------------------|
| 1 | <ação na tela ou na API> | <o que deve acontecer> |

## 5. Fluxos em volta que podem quebrar

- <fluxo próximo afetado pela mudança e o que conferir nele>

## 6. Como desfazer os dados de teste

Queries ou passos para o QA limpar o que criou/alterou na seção 3 e 4.

| # | O que desfaz | Query ou passo |
|---|--------------|----------------|
| 1 | <...> | `DELETE ...` |
