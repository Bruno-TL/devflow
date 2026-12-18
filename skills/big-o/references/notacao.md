# Notação, recorrências e armadilhas

## Índice
1. Definições
2. Caso × limite
3. Regras de soma
4. Laços que enganam
5. Recorrências
6. Amortizado, médio e esperado
7. Espaço
8. Erros comuns

## 1. Definições
Para n grande o bastante e constantes positivas:

| Notação | Significa | Leitura |
|---|---|---|
| f = O(g) | f ≤ c·g | cresce no máximo como g |
| f = Ω(g) | f ≥ c·g | cresce no mínimo como g |
| f = Θ(g) | as duas | cresce exatamente como g |

Dizer "é O(n²)" de um algoritmo linear é verdade, mas inútil. Prefira sempre o limite mais justo.

## 2. Caso × limite

| Algoritmo | Melhor | Médio | Pior |
|---|---|---|---|
| Busca linear | Θ(1) | Θ(n) | Θ(n) |
| Insertion sort | Θ(n) | Θ(n²) | Θ(n²) |
| Quicksort (pivô aleatório) | Θ(n log n) | Θ(n log n) | Θ(n²) |
| Merge sort | Θ(n log n) | Θ(n log n) | Θ(n log n) |
| Busca em hash | Θ(1) | Θ(1) | Θ(n) |

O melhor caso **não** é "n pequeno": é a entrada mais favorável *para cada n*.

## 3. Regras de soma
- Em sequência, soma: Θ(n) + Θ(m) = Θ(n + m). Só reduza a um termo se souber qual domina.
- Aninhado, multiplica: n vezes algo de custo Θ(m) = Θ(n·m).
- Laço interno que muda de tamanho: some de verdade. Pedidos com m₁, m₂, ... itens custam Θ(n + M), com M = total de itens, e não Θ(n·m_máx).
- A base do log não importa; o expoente importa: 2ⁿ e 3ⁿ são classes diferentes.

## 4. Laços que enganam

| Código | Parece | É | Por quê |
|---|---|---|---|
| dois `for` com dois ponteiros que só avançam | n² | Θ(n) | cada ponteiro anda no máximo n |
| `for j = i; j < n` | menos que n² | Θ(n²) | n(n+1)/2 |
| `for i *= 2` com laço interno até i | n log n | Θ(n) | 1 + 2 + 4 + ... + n < 2n |
| `for i *= 2` com laço interno até n | n | Θ(n log n) | log n voltas de n |
| `for j = i; j <= n; j += i` | n² | Θ(n log n) | n/1 + n/2 + ... (harmônica) |
| `while (fila)` com `shift()` | n | Θ(n²) em filas grandes | cada `shift` pode mover tudo |
| DFS/BFS com lista de adjacência | V·E | Θ(V + E) | cada aresta é vista um número constante de vezes |
| `for i até √n` (teste de primo) | polinomial | Θ(√n) no valor, exponencial nos bits | o tamanho da entrada é o número de dígitos |

## 5. Recorrências
**Teorema mestre**, para T(n) = a·T(n/b) + f(n), com c = log_b(a):

| Compare f(n) com n^c | Resultado |
|---|---|
| f menor (polinomialmente) | Θ(n^c) |
| f = Θ(n^c) | Θ(n^c · log n) |
| f maior (polinomialmente) e regular | Θ(f) |

Formas frequentes:

| Recorrência | Solução | Exemplo |
|---|---|---|
| T(n/2) + 1 | Θ(log n) | busca binária |
| T(n−1) + 1 | Θ(n) | percorrer lista |
| T(n−1) + n | Θ(n²) | quicksort no pior caso; `slice(1)` em recursão |
| 2T(n/2) + 1 | Θ(n) | percorrer árvore equilibrada |
| 2T(n/2) + n | Θ(n log n) | merge sort |
| 2T(n−1) + 1 | Θ(2ⁿ) | torres de Hanói |
| T(n−1) + T(n−2) + 1 | Θ(φⁿ), φ ≈ 1,618 | Fibonacci ingênuo; O(2ⁿ) vale, mas não é justo |

O teorema mestre não serve para T(n−1) nem para divisões desiguais; desenhe a árvore e some por nível.

**Com memorização**: tempo = estados distintos × custo por estado (sem contar as chamadas recursivas). Espaço = estados + profundidade da pilha.

## 6. Amortizado, médio e esperado
- **Amortizado**: garantia sobre uma *sequência* de operações, para qualquer entrada. `push`: uma cópia de n a cada n inserções, logo Θ(1) por operação. Uma operação isolada ainda pode custar Θ(n), o que importa se houver limite de latência.
- **Médio**: depende de uma distribuição de entradas. Diga qual.
- **Esperado**: depende do sorteio feito pelo algoritmo, não da entrada.

Com entrada hostil, o caso médio não protege: colisões de hash e regex com retrocesso são ataques conhecidos (CWE-407 e CWE-1333).

## 7. Espaço
Declare os componentes: auxiliar, saída, pico, pilha.

| Código | Auxiliar | Observação |
|---|---|---|
| `map`/`filter` | Θ(1) fora a saída | a saída é Θ(n) |
| recursão em lista de n itens | Θ(n) | pilha; risco de estouro |
| recursão em árvore | Θ(altura) | Θ(log n) equilibrada, Θ(n) degenerada |
| merge sort | Θ(n) | vetor temporário |
| quicksort in-place | Θ(log n) | pilha, se recorrer primeiro no lado menor |
| `reduce` com `[...acc, x]` | Θ(n) no pico | Θ(n²) alocados no total |
| generator / stream | Θ(1) ou Θ(lote) | só se ninguém acumular o resultado |
| cache sem limite | cresce com as chaves distintas | é vazamento, não constante |

## 8. Erros comuns
- Confundir O com pior caso e Ω com melhor caso.
- Somar a entrada ou a saída ao espaço "extra" sem avisar.
- Descartar o termo menor quando as variáveis são independentes: Θ(n + m) não vira Θ(n).
- Tratar operação com string como Θ(1). Comparar, concatenar e gerar hash de string custa o tamanho dela.
- Concluir que `Promise.all` reduz a complexidade: o número de operações é o mesmo; o que cai é o tempo de espera.
- Comparar classes iguais como se fossem empate. Θ(n) com uma query por item perde de Θ(n) em memória.
