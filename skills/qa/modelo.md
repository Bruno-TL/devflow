# <Título da atividade>

## 1. Identificação

- Atividade: <CHAVE> (<link do Jira ou Monday>)
- Projeto: <projeto>
- Ambiente: <staging | homolog>
- QA: <nome>
- Data: <AAAA-MM-DD>
- Status: ciclo 1 em andamento
- Estágio: <2 a 6, atualizado ao entrar em cada estágio>
- Production: —

## 2. O que foi testado

<Casos da atividade: critérios de aceite do PO e passos do Dev.>

- C-01: <caso>

## 3. Regressão coberta

<Fluxos em volta da mudança que também foram testados.>

- R-01: <fluxo>

## 4. Massa de dados

<Preenchida no estágio 2 com as queries do "Como testar" do Dev, como texto. Rodadas pelo QA; o Claude não rodou nenhuma.>

## 5. Resultados

| Caso | Quem executou | Resultado | Evidência |
|---|---|---|---|
| C-01 | <Claude / QA> | <passou / falhou / bloqueado> | <print, log ou link> |

## 6. Pendências conhecidas

<Só se o QA quiser registrar. Falhas sem resolução, com o caso e o motivo.>

## 7. Como testar no ciclo 2

<Roteiro prático, passo a passo, para outra pessoa: pré-requisitos, massa de dados, passos e resultado esperado.>

1. <passo> → <resultado esperado>

## 8. Roteiro de Production

<Smoke manual para depois do deploy, passo a passo, com o resultado esperado.>

1. <passo> → <resultado esperado>

## 9. Registro de Production

<Preenchido na entrada de Production: data, QA, resultado de cada passo e falhas.>
