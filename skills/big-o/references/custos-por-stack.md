# Custos escondidos por stack

Leia só a seção do código em análise. `n` = tamanho da coleção.

## Índice
1. JavaScript / TypeScript
2. Vue / Nuxt / TanStack Query
3. NestJS e ORMs em Node
4. PHP
5. Laravel / Eloquent
6. Magento 2
7. SQL

## 1. JavaScript / TypeScript

| Operação | Tempo | Nota |
|---|---|---|
| `arr[i]`, `push`, `pop` | Θ(1) | `push` amortizado |
| `shift`, `unshift`, `splice` no início | O(n) | `shift` é rápido em arrays pequenos e degrada em grandes |
| `includes`, `indexOf`, `find`, `some` | O(n) | Θ(1) se achar logo no início |
| `slice`, spread, `concat`, `Object.keys` | Θ(tamanho copiado) | |
| `sort` | O(n log n) | TimSort no V8; Θ(n) se já ordenado; altera o original |
| `Map`/`Set` get, has, set | Θ(1) médio | a especificação só exige sublinear |
| `JSON.parse`, `stringify`, `structuredClone` | Θ(tamanho) | bloqueia a thread |
| regex com quantificador aninhado, `(a+)+$` | até exponencial | ReDoS |

Padrões quadráticos que parecem lineares:

| Código | Custo | Troca |
|---|---|---|
| `reduce((acc, x) => [...acc, x], [])` | Θ(n²) | `push` ou `map` |
| `reduce((acc, x) => ({ ...acc, [x.id]: x }), {})` | Θ(n²) | `new Map(...)` ou `Object.fromEntries` |
| `a.filter(x => b.includes(x.id))` | O(n·m) | `Set` de b: Θ(n + m) |
| `a.map(x => b.find(y => y.id === x.id))` | O(n·m) | `Map` de b por id |
| `arr.filter((x, i) => arr.indexOf(x) === i)` | O(n²) | `[...new Set(arr)]` |
| fila com `shift()` | O(n²) em filas grandes | índice de leitura ou fila circular |

Medições de referência (Node 22, uma máquina; valem pela proporção, não pelo valor absoluto):
- `[...acc, x]`: 10 mil itens ≈ 60 ms; 40 mil ≈ 5,4 s. Com `push`: menos de 1 ms.
- `{ ...acc }`: 8 mil chaves ≈ 7 s.
- Esvaziar com `shift()`: 20 mil ≈ 27 ms; 320 mil ≈ 9,5 s (4× a cada dobra).
- `includes` × `Set.has`: equivalentes até umas dezenas de itens; com mil itens, o `Set` foi cerca de 20× mais rápido.

Ao trocar `find` por `Map`, observe: com ids repetidos, `find` devolve o **primeiro** e `new Map(...)` guarda o **último**. E `Map` compara por identidade: `1` e `"1"` são chaves diferentes.

## 2. Vue / Nuxt / TanStack Query

| Padrão | Custo | Troca |
|---|---|---|
| método ou filtro chamado no template | refeito a cada render | `computed` |
| `lista.includes(x)` ou `find` dentro de `v-for` | O(n·m) por render | `computed` que devolve `Set`/`Map` |
| `watch(obj, fn, { deep: true })` | Θ(propriedades aninhadas) por disparo | observar um getter específico |
| `ref()` com lista grande e imutável | custo de proxy por acesso | `shallowRef` |
| `v-for` com milhares de linhas | Θ(n) nós no DOM | paginação ou virtualização |
| `sort()` em array reativo dentro de `computed` | altera a fonte | copiar antes: `[...lista].sort()` |
| estado grande em `useState`/payload SSR | Θ(tamanho) serializado em cada resposta | devolver só os campos usados |
| refetch no TanStack Query | Θ(tamanho da resposta) | compartilhamento estrutural percorre o JSON; avalie desligar em respostas enormes |

`computed` só recalcula se a dependência mudar, mas recalcula **tudo**: continua Θ(n) por mudança.

## 3. NestJS e ORMs em Node

| Padrão | Custo |
|---|---|
| `for (...) await repo.findOne(...)` | Θ(n) queries em série: latência = n × ida e volta |
| `Promise.all(ids.map(findOne))` | ainda Θ(n) queries; disputa o pool de conexões |
| `findMany({ where: { id: { in: ids } } })` | 1 query por lote; fatie listas enormes |
| `include` de várias relações 1:N | multiplica linhas ou vira query por relação, conforme o ORM |
| `findMany()` sem `take` | Θ(tabela) de memória |
| laço síncrono pesado | trava o event loop para **todas** as requisições |

Em GraphQL, o N+1 mora nos resolvers de campo; use DataLoader (agrupa por tick).

## 4. PHP

| Operação | Tempo | Nota |
|---|---|---|
| `$a[$k]`, `isset`, `array_key_exists` | Θ(1) médio | |
| `count`, `strlen` | Θ(1) | o tamanho fica guardado |
| `in_array`, `array_search` | O(n) | constante bem pequena |
| `$a[] = $x`, `array_pop` | Θ(1) amortizado | |
| `array_shift`, `array_unshift` | Θ(n) | reindexa; para fila, `SplQueue` |
| `array_merge` | Θ(soma dos tamanhos) | em laço: Θ(n²) |
| `array_slice`, `array_map`, `array_filter`, `array_flip`, `array_column` | Θ(n) | |
| `sort`, `usort` | O(n log n) típico | estável desde o PHP 8.0 |
| passar array para função | Θ(1) | copia só na primeira escrita: aí Θ(n) |

Trocas: `array_merge` em laço por `array_merge(...$listas)` no fim; `in_array` em laço por `isset` sobre `array_flip`.

Cuidado: `isset` devolve `false` quando o valor é `null`; use `array_key_exists` se isso importar. `array_flip` só aceita int e string, e a chave `"1"` vira `1`.

Medições de referência (PHP 8.3, uma máquina): `array_merge` em laço com 16 mil itens ≈ 120 ms contra 0,2 ms com `[]`; `in_array` em laço com 16 mil ≈ 100 ms contra 0,1 ms com `isset`. Memória por elemento: cerca de 21 bytes em array sequencial de inteiros e 82 bytes com chaves string.

## 5. Laravel / Eloquent

| Padrão | Custo | Troca |
|---|---|---|
| `$pedido->cliente` em laço | 1 + n queries | `with('cliente')`: 2 queries |
| `$post->comments->count()` em laço | n queries e todas as linhas | `withCount('comments')` |
| `$post->comments()->count()` em laço | n queries, **mesmo com** `with` | `withCount` |
| `Model::all()`/`get()` e filtro na Collection | Θ(tabela) de memória | filtrar no SQL |
| `$colecao->where/contains/firstWhere` em laço | O(n·m) | `keyBy` ou `groupBy` antes |
| `chunk($c)` | memória Θ(c), mas pagina por OFFSET: o banco percorre ~N²/(2c) linhas | `chunkById` ou `lazyById`: Θ(N) |
| `cursor()` | 1 model por vez, mas o driver guarda o resultado bruto: Θ(N) | `lazyById` para volumes grandes |
| `save()` em laço | n queries | `upsert` ou `insert` em lotes (não disparam eventos de model) |
| accessor em `$appends` que faz query | N+1 escondido na serialização | eager load ou tirar do `$appends` |
| `paginate()` | soma um `COUNT(*)` | `simplePaginate` ou `cursorPaginate` |

`cursor()` não faz eager loading, portanto usar relação dentro dele recria o N+1. `Model::preventLazyLoading()` em desenvolvimento denuncia o problema.

## 6. Magento 2

| Padrão | Custo | Troca |
|---|---|---|
| `$productRepository->getById()` ou `load()` em laço | n cargas completas de EAV, várias queries cada | collection com filtro por `in` |
| `addAttributeToSelect('*')` | junta todos os atributos | listar só os usados |
| `count($collection)` só para saber o total | carrega tudo | `getSize()` |
| `$collection->getItems()` em catálogo inteiro | Θ(catálogo) de memória | `setPageSize` + `setCurPage` (e `clear()`), ou faixa por `entity_id` |
| `save()` de produto em laço | eventos, índices e cache a cada item | ação em massa ou importação |
| plugin `around`/observer em método quente | multiplica pelo número de chamadas | medir quantas vezes dispara por página |

## 7. SQL
N = linhas da tabela, k = linhas que atendem ao filtro, L = limite.

| Operação | Custo |
|---|---|
| busca por índice B-tree | Θ(log N + k), mais k acessos à tabela se o índice não cobrir as colunas |
| filtro sem índice útil | Θ(N) |
| `LIKE '%x%'` ou função sobre a coluna | não usa índice B-tree comum: Θ(N) |
| `ORDER BY` sem índice | O(k log k); com `LIMIT`, O(k log L) |
| `LIMIT L OFFSET D` | O(D + L): as linhas puladas ainda são processadas |
| paginação por chave (`WHERE id > :ultimo`) | O(log N + L) |
| nested loop join | linhas externas × custo da busca interna |
| hash join | Θ(A + B), com memória proporcional ao lado menor |
| `COUNT(*)` filtrado | Θ(k) |
| subquery correlacionada | pode rodar uma vez por linha externa |

- Índice composto serve da esquerda para a direita: `(status, criado_em)` não ajuda um filtro só por `criado_em`.
- Cada índice acelera leitura e encarece escrita: Θ(log N) por índice em cada INSERT, mais disco.
- Paginação por chave exige ordenação única (some o `id` ao critério) e não permite pular para a página 50.
- Tipo diferente na comparação (coluna string × número) pode anular o índice.
- Confirme com `EXPLAIN`. `EXPLAIN ANALYZE` executa a query.
