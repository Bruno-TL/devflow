---
name: big-o
description: Analisa complexidade de tempo e espaço (Big O, Θ, Ω) de código, queries e arquiteturas, mostra como o custo escala com n e m, aponta o gargalo e compara estruturas de dados. Use sempre que o usuário falar em "big o", "complexidade", "O(n)", "isso escala?", "vai aguentar X registros?", "gargalo", "por que fica lento com muitos dados", "estoura memória", "N+1", "loop dentro de loop", "Map ou array?", "qual estrutura usar", "time/space complexity", "bottleneck", mesmo sem citar a notação. Use também como etapa de revisão de performance em um fluxo automatizado (devFlow, agente, hook, PR), quando ela devolve um bloco curto com veredito. Não use para lentidão que não depende do tamanho dos dados (bundle, rede do usuário, cold start), nem para revisão geral de código.
---

# Big O: análise de complexidade e escala

O objetivo é responder a uma pergunta prática: **o que acontece com este código quando os dados crescem, e vale a pena mexer?** A notação é o meio. Um O(n²) com n ≤ 20 não é problema; um O(n) que faz uma query por item pode derrubar a tela com n = 200.

Responda no idioma do usuário.

## Escolha o modo

| Situação | Modo |
|---|---|
| Pessoa conversando, colando código ou descrevendo uma arquitetura | **Sozinha**: análise completa |
| Outro agente, mod, hook ou etapa de pipeline chamou; ou pediram "só o veredito", "gate", "check" | **Pipeline**: bloco fixo, sem conversa |

Na dúvida, use o modo Sozinha. O raciocínio é o mesmo nos dois; só muda a saída.

## Como analisar

### 1. Dê nome a cada tamanho
Liste as dimensões que crescem de forma independente: `n` = pedidos, `m` = itens por pedido, `q` = requisições por segundo. Chamar tudo de `n` esconde o problema: O(n·m) com m ≤ 5 é linear na prática, e com m ≈ n é quadrático.

Para cada uma, registre o valor de hoje, o esperado e **se existe um teto garantido** (paginação, validação, limite de negócio). Procure o teto no código. Se não achar, escreva "sem teto". Se o volume não foi informado, assuma um valor plausível e marque como **suposição**; só pergunte quando a resposta mudar a recomendação.

### 2. Some o custo linha por linha
Percorra o código e anote **quantas vezes a linha roda × quanto custa cada vez**. O erro mais comum é contar só os `for` visíveis, então procure o custo escondido em:

- métodos que percorrem tudo: `includes`, `find`, `indexOf`, `in_array`, `array_merge`, `contains`, spread `[...a]`, `slice`
- o que o framework faz por você: lazy loading do ORM, `watch` profundo, método chamado no template, serialização JSON
- chamadas a funções do projeto: abra e analise, não presuma O(1)
- recursão: escreva a recorrência e resolva
- I/O: conte **à parte**, como número de idas ao banco ou à API

Custos por linguagem e framework: leia `references/custos-por-stack.md` quando o código usar JS/TS, Vue/Nuxt, NestJS, PHP, Laravel, Magento ou SQL. Recorrências, amortização, caso médio e várias variáveis: `references/notacao.md`.

### 3. Separe o caso do limite
São eixos diferentes, e misturá-los é o erro clássico. **Caso** (melhor, médio, pior) diz *qual entrada*. **Limite** (O, Ω, Θ) diz *o que se sabe sobre o crescimento* naquele caso.

- Escreva Θ quando souber a taxa exata (quase sempre, em código que você leu).
- Use O quando só tiver o teto, e Ω quando só tiver o piso.
- Exemplo: "busca linear: pior caso Θ(n), melhor caso Θ(1); no geral, O(n) e Ω(1)".
- "Médio" e "amortizado" também são diferentes. Busca em hash é Θ(1) *em média*; `push` é Θ(1) *amortizado*.

Se a pessoa só perguntou "qual o Big O?", responda com o O mais justo do pior caso e pare por aí.

### 4. Faça o espaço com o mesmo cuidado
Modelos erram mais em espaço do que em tempo, por isso responda estas quatro perguntas em separado:

1. **Auxiliar**: o que é alocado além da entrada e da saída?
2. **Saída**: qual o tamanho do que é devolvido? Informe à parte, não some em silêncio.
3. **Pico**: quanto fica vivo *ao mesmo tempo*? Criar n arrays temporários, um por vez, dá Θ(n²) de alocação total, mas pico Θ(n). O total pesa no coletor de lixo; o pico é o que estoura a memória.
4. **Pilha**: qual a profundidade da recursão?

### 5. Traduza para números
A notação sem escala não ajuda a decidir. Calcule as operações para n de hoje, 10× e 100×, e compare com o orçamento:

| Contexto | Orçamento típico |
|---|---|
| Renderização / interação na tela | 16 ms por quadro, 100 ms por interação |
| Requisição HTTP | 200 ms |
| Job em fila | o `timeout` e a memória do worker |

Para triagem: cerca de 10⁸ operações simples por segundo em JS ou PHP (laço puro faz mais, objetos e closures fazem menos), 10⁶ a 10⁷ operações de hash por segundo, e 0,5 a 5 ms por ida ao banco. São ordens de grandeza: apresente como estimativa, nunca como medição.

### 6. Aponte o gargalo dominante
Um só, o que manda no total **no volume esperado**, com arquivo e linha. Ele pode não ser o maior termo da notação: n queries de 1 ms pesam mais que n² cópias em memória até dezenas de milhares de itens. Os demais entram em uma linha cada. Otimizar um termo que não domina não muda nada que o usuário perceba.

Ordem usual de impacto: I/O dentro de laço, depois leitura sem limite (tabela inteira em memória), depois algoritmo quadrático, depois constantes.

### 7. Proponha com o preço junto
Toda troca custa algo: memória, escrita mais lenta, código mais difícil, dado desatualizado. Diga o custo e **a partir de que n compensa**. Confira também se a versão nova se comporta igual (ordem, duplicatas, `null`, chaves que colidem), porque uma otimização que muda o resultado é um bug.

Se o código atual serve para o volume real, diga "não mexa". Essa é uma resposta completa.

Escolha de estrutura: `references/estruturas-de-dados.md`. Sistemas, filas, cache e bancos: `references/arquitetura.md`.

### 8. Meça quando houver dúvida
Meça se a derivação depender de detalhe interno do motor, se duas opções tiverem a mesma classe ou se o usuário contestar. Com Node disponível:

```bash
node scripts/crescimento.mjs caso.mjs            # caso.mjs exporta gerar(n) e executar(entrada)
node scripts/crescimento.mjs --csv tempos.csv    # colunas n,ms — para PHP, SQL ou qualquer linguagem
```

O script dobra o n, calcula o expoente e lista as classes compatíveis, da mais próxima para a menos próxima. O caminho é relativo à pasta desta skill, não à do projeto. A medição **não prova** a classe: n e n log n são quase indistinguíveis, e ela só cobre a entrada testada. Use para confirmar ou derrubar a derivação. Se as duas discordarem, revise a derivação antes de culpar o ruído.

Rode medições em dados locais ou sintéticos. `EXPLAIN ANALYZE` executa a query de verdade, portanto não rode em staging ou produção; peça o plano ao usuário.

Diga sempre a origem de cada número: **derivado**, **medido** ou **suposto**.

## Saída: modo Sozinha

Ajuste o tamanho à pergunta. Um trecho de 5 linhas pede uma resposta de poucas linhas. Para uma análise completa:

```markdown
## Complexidade: `nome`

**Veredito:** [uma frase: escala ou não, até que volume, e o que fazer]

| Símbolo | O que é | Hoje | Esperado | Teto |
|---|---|---|---|---|

| Caso | Tempo | Espaço auxiliar | Quando acontece |
|---|---|---|---|

**De onde vem:** [linha → quantas vezes × custo, só as que importam]

**Como escala**
| n | Operações / idas ao banco | Estimativa |
|---|---|---|

**Gargalo:** `arquivo:linha`, [por quê]

| Opção | Tempo | Espaço | O que custa | Compensa quando |
|---|---|---|---|---|

**Recomendação:** [código pronto para colar, ou "não mexa"]

**Confiança:** [o que foi derivado, medido e suposto]
```

## Saída: modo Pipeline

Devolva **somente** este bloco, com estas chaves e nesta ordem, para que outro agente ou hook consiga ler:

```text
BIG-O: APROVADO | ATENCAO | BLOQUEAR
alvo: arquivo:linha (função)
tempo: pior Θ(...) | típico Θ(...)
espaco: auxiliar Θ(...) | pico Θ(...)
io: Θ(...) idas ao banco/API
variaveis: n=... (hoje ~X, teto Y ou "sem teto")
gargalo: uma frase
correcao: uma frase, ou "nenhuma"
confianca: derivado | medido | suposto: [o que foi suposto]
```

Um bloco por função com problema, do mais grave ao menos grave. Se estiver tudo bem, devolva um único bloco APROVADO para o conjunto. Se `io` não se aplica, escreva `nenhuma`. Se pedirem JSON, use as mesmas chaves.

**Critério do veredito**, avaliado no volume esperado e não no n infinito:

- **BLOQUEAR**: estoura o orçamento de tempo ou memória no volume esperado; ou a entrada é controlada por usuário externo, não tem teto e o custo é quadrático ou pior (vira negação de serviço, CWE-407).
- **ATENCAO**: cabe hoje, mas estoura com 10× de crescimento; ou o veredito depende de uma suposição que ninguém confirmou.
- **APROVADO**: cabe com folga, mesmo que a classe pareça ruim.

Não bloqueie por suposição: se o volume é desconhecido e o resultado muda com ele, o máximo é ATENCAO. Bloqueio falso faz o time desligar a verificação.

Em um diff, analise o que mudou e quem chama aquilo: uma função O(n) inocente vira O(n²) quando a mudança a coloca dentro de um laço.

## Antes de entregar

- Toda variável da notação foi definida?
- As operações escondidas foram contadas?
- O pico de memória está separado do total alocado e da saída?
- A correção mantém o comportamento?
- O veredito vale para o volume real, e não só em teoria?

Fontes das afirmações desta skill: `references/fontes.md`.
