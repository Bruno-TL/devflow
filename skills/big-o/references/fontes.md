# Fontes

Consultadas em dezembro de 2026.

## Teoria
- OpenDSA (Virginia Tech), "Common Misunderstandings": limite × caso, e por que o melhor caso não é n pequeno. https://opendsa-server.cs.vt.edu/ODSA/Books/CS3/html/AnalMisunderstanding.html
- Harvey Mudd, CS 70, "O and Ω": quando usar cada notação. https://www.cs.hmc.edu/cs70/lessons/week08/lesson2/bigoandomega/
- Sedgewick e Wayne, Algorithms 4ª ed., 1.4 "Analysis of Algorithms": regressão log-log e teste da dobra, com o aviso de que a dobra não identifica fatores logarítmicos. https://www.cs.princeton.edu/courses/archive/fall18/cos226/lectures/14AnalysisOfAlgorithms.pdf
- Cormen et al., Introduction to Algorithms: definições, teorema mestre e amortização (referência clássica, não consultada on-line).

## Como modelos de IA erram
- Chambon et al., 2025, "BigO(Bench)": desempenho fraco em prever complexidade, com dificuldade particular na noção de espaço extra. Motivou o passo 4 e a medição opcional. https://arxiv.org/abs/2503.15242

## Plataformas
- ECMAScript, coleções com chave: Map e Set devem ter acesso médio sublinear. https://tc39.es/ecma262/2023/multipage/keyed-collections.html
- V8, "Optimizing hash tables". https://v8.dev/blog/hash-code
- PostgreSQL, LIMIT e OFFSET: linhas puladas ainda são computadas. https://www.postgresql.org/docs/current/queries-limit.html
- MariaDB, "Pagination Optimization". https://mariadb.com/docs/server/ha-and-performance/optimization-and-tuning/query-optimizations/pagination-optimization
- Laravel, Eloquent: `chunkById`, `lazy`, `cursor` e o buffer do PDO. https://laravel.com/docs/13.x/eloquent
- Vue, Performance e Watchers: `shallowRef`, virtualização e custo do `watch` profundo. https://vuejs.org/guide/best-practices/performance e https://vuejs.org/guide/essentials/watchers.html

## Escala e segurança
- Gunther, "A General Theory of Computational Scalability Based on Rational Functions": lei universal e Amdahl como caso particular. https://arxiv.org/abs/0808.1431
- CWE-407, complexidade algorítmica ineficiente. https://cwe.mitre.org/data/definitions/407
- CWE-1333, regex ineficiente (ReDoS). https://cwe.mitre.org/data/definitions/1333.html

## Medições próprias
Os tempos citados em `custos-por-stack.md` foram medidos em Node 22 e PHP 8.3 em um contêiner Linux de 2 núcleos. As linhas sem link (Magento, NestJS, parte de PHP e SQL) vêm de conhecimento geral das plataformas: confirme na versão do projeto quando a decisão depender delas.
