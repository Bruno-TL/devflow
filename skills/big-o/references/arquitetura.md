# Escala em arquiteturas

Em um sistema, o custo dominante raramente é CPU. Analise cada fluxo por **recurso**: idas pela rede, linhas lidas, bytes transferidos, memória, conexões e locks.

## Roteiro
1. Escolha o fluxo (por exemplo, "abrir o painel do cliente") e as variáveis: usuários ativos U, requisições por segundo q, itens por requisição n, linhas da tabela N, instâncias p.
2. Escreva o custo **por requisição** em cada componente.
3. Multiplique pela vazão para achar a carga de cada componente.
4. O componente que satura primeiro é o gargalo. Otimizar os outros não aumenta a capacidade.
5. Repita com 10× e diga qual satura em seguida.

| Componente | Custo por requisição | Carga com vazão q | Cresce com |
|---|---|---|---|

## Amplificação
Procure os pontos em que uma entrada gera muitas saídas:

| Padrão | Custo | Saída possível |
|---|---|---|
| N+1 (banco ou API) | 1 + n idas | lote, join, endpoint agregado |
| cada instância com cada instância | Θ(p²) conexões ou mensagens | broker, líder, particionamento |
| evento entregue a todos os seguidores | Θ(s) escritas por publicação | montar na leitura, ou híbrido para contas grandes |
| polling de U clientes a cada T s | U/T req/s, mesmo sem novidade | WebSocket, SSE, intervalo adaptativo |
| varredura periódica da tabela toda | Θ(N) por execução | marca d'água (`atualizado_em`, id) com índice |
| repetição em camadas (r tentativas em d níveis) | até r^d chamadas | repetir em um só nível, com recuo e limite |
| invalidar o cache inteiro | Θ(chaves) recargas de uma vez | por chave, com validade variada e trava de recarga |

## Três contas rápidas
**Lei de Little**: L = λ × W. Em estado estável, 200 req/s com 50 ms de banco cada ocupam 10 conexões em média. Se a latência sobe para 500 ms, são 100, e o pool esgota.

**Fila**: se a chegada λ passa da capacidade μ, a fila cresce (λ − μ) por segundo, sem limite. Perto da saturação a espera dispara; em um modelo simples (M/M/1), é proporcional a 1/(1 − ocupação). A 90% a resposta média é 10× o tempo de serviço.

**Escala horizontal**: a lei universal de escalabilidade modela a capacidade com p instâncias como

C(p) = p / (1 + σ(p − 1) + κ·p(p − 1))

em que σ é a contenção (espera por recurso comum) e κ é a coerência (custo de manter cópias de acordo). Com κ = 0 sobra a lei de Amdahl: teto de 1/σ. Com κ > 0 existe um ponto em que **adicionar instâncias reduz a vazão**. Na prática: aumentar o número de servidores não resolve um lock ou banco compartilhado.

## Onde o custo se esconde
- **Latência em cadeia**: chamadas em série somam; em paralelo vale a mais lenta. Com 20 chamadas paralelas que são lentas em 1% das vezes, cerca de 18% das páginas pegam ao menos uma lenta (1 − 0,99²⁰).
- **Cache**: custo médio = acerto + taxa de falha × custo da falha. Cair de 99% para 98% de acerto **dobra** a carga no banco.
- **Paralelismo no cliente**: `Promise.all` de n itens por requisição vira q·n conexões disputadas.
- **Partição desigual**: dividir em p partes só ajuda se a chave distribuir bem. Um cliente gigante mantém Θ(N) em uma parte.
- **Multicliente em um banco só**: filtre por cliente na primeira coluna do índice; sem isso, o custo cresce com a soma de todos os clientes.
- **Retenção**: log, histórico e tabela de eventos crescem com o tempo, não com os usuários. Defina expurgo ou partição por data.

## Ordem de preferência das soluções
Da mais barata para a mais cara de manter: limitar (paginação, teto), agrupar (lote, join), indexar, mover para fila, cachear, pré-calcular, replicar leitura, particionar. Explique por que a anterior não basta antes de propor a seguinte.
