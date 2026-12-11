# Code Review Dev: <feature>

**Projeto:** <projeto> · **Branch:** <branch> · **Base:** <branch base>
**Data:** <AAAA-MM-DD>

## 1. Arquivos alterados

| Arquivo | O que mudou |
|---------|-------------|
| `<caminho>` | <uma linha> |

## 2. O que foi feito

- **Objetivo:** <o que a mudança resolve>
- **Decisões:** <escolhas e por quê>
- **Fora do escopo:** <o que não foi feito>
- **Code review automático:** <findings e como foram tratados>

## 3. Testes manuais

### Front-end

| # | Tela / rota | Ação | Resultado esperado |
|---|-------------|------|--------------------|
| 1 | <url ou rota> | <o que fazer> | <o que deve acontecer> |

### API (Postman)

#### <MÉTODO> <url>

- **Headers:** `Authorization: Bearer {{token}}`, `Content-Type: application/json`
- **Body:**

```json
{}
```

- **Esperado:** <status> — <resposta ou campo que importa>

<!-- Sem front-end nem rota: troque a seção 3 por "Sem teste manual aplicável: <por quê>". -->

## 4. Revisão do Dev

- [ ] Aprovado
- Ajustes pedidos: <...>
