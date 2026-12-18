# Escolha de estrutura de dados

Comece pela operação que mais acontece, não pela estrutura. Responda: qual operação é a mais frequente? Precisa de ordem? Há duplicatas? Quantos elementos? Cabe em memória?

## Custos
Caso médio; pior caso entre parênteses quando difere.

| Estrutura | Busca por chave | Inserir | Remover | Em ordem | Memória |
|---|---|---|---|---|---|
| Array | Θ(n); Θ(1) por índice | fim Θ(1)*, meio Θ(n) | Θ(n) | não | baixa |
| Array ordenado | Θ(log n) | Θ(n) | Θ(n) | Θ(n) | baixa |
| Hash (Map, Set, array PHP) | Θ(1) (Θ(n)) | Θ(1)* (Θ(n)) | Θ(1) (Θ(n)) | só de inserção | alta |
| Árvore equilibrada / B-tree | Θ(log n) | Θ(log n) | Θ(log n) | Θ(n), com faixas | média |
| Heap | Θ(n); topo Θ(1) | O(log n) | topo O(log n) | não | baixa |
| Lista ligada | Θ(n) | Θ(1) com o nó em mãos | Θ(1) com o nó (dupla) | não | alta |
| Fila circular | Θ(n) | pontas Θ(1)* | pontas Θ(1) | de chegada | baixa |
| Trie | Θ(tamanho da chave) | idem | idem | por prefixo | alta |
| Union-Find | ≈ Θ(1)* | ≈ Θ(1)* | não | não | baixa |
| Bloom filter | Θ(h), com falso positivo | Θ(h) | não | não | mínima |

\* amortizado; h = número de funções de hash.

## Por necessidade

| Preciso de | Use | Atenção |
|---|---|---|
| "existe?" repetido | Set | abaixo de umas dezenas de itens, array empata |
| cruzar duas listas por id | Map da lista buscada: Θ(n + m) | ids duplicados; tipos da chave |
| agrupar e somar | Map de chave para acumulador | |
| k maiores de n | heap de tamanho k: O(n log k), espaço Θ(k) | com k próximo de n, ordene |
| maior e menor | uma passada: Θ(n) | ordenar seria O(n log n) |
| fila de processamento | fila circular ou índice de leitura | não use `shift()` em fila grande |
| faixa ("entre A e B") | array ordenado ou índice B-tree | hash não atende faixa |
| dados que mudam e precisam ficar ordenados | árvore ou índice do banco | reordenar a cada inserção custa O(n log n) |
| soma de intervalo, dados fixos | soma de prefixos: Θ(1) por consulta | montar custa Θ(n) |
| cache com limite | LRU (Map com remoção do mais antigo) | sem limite vira vazamento |
| autocompletar por prefixo | trie ou índice ordenado | `LIKE 'abc%'` pode usar B-tree (no PostgreSQL, depende da collation ou de `text_pattern_ops`) |
| dependências, caminhos | grafo com lista de adjacência: Θ(V + E) | matriz custa Θ(V²) |

## Quando a opção "pior" ganha
Construir um índice só compensa se houver buscas suficientes. Com `m` itens e `b` buscas:

- sem índice: b × m
- com índice: m (montar) + b

Para **uma** busca, o laço simples ganha. A partir de algumas buscas em listas não triviais, o índice compensa. Arrays pequenos também ganham porque ficam contíguos na memória. Para decidir perto do limite, meça.

## Compromissos a declarar
- **Tempo × espaço**: memorização, índices e pré-cálculo compram tempo com memória.
- **Leitura × escrita**: quanto mais índices, mais cara a escrita.
- **Exato × aproximado**: Bloom filter e HyperLogLog usam pouquíssima memória e aceitam erro.
- **Atualizado × rápido**: cache e dado desnormalizado exigem regra de invalidação.
- **Simples × ótimo**: a diferença tem de pagar a manutenção.
