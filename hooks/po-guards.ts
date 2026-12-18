import { mondayWrite } from './connectors'

// Travas do modo PO (puro, sem engine nem I/O): PO não altera código, GitHub, Jira nem documento assinado.
export type Verdict = { decision: 'deny' | 'ask'; reason: string } | null

const deny = (what: string): Verdict => ({ decision: 'deny', reason: `devflow (PO): ${what} bloqueado no modo PO.` })
const ask = (what: string): Verdict => ({ decision: 'ask', reason: `devflow (PO): ${what} altera algo fora do seu escopo. Confirme.` })

// Normaliza (., .., //, barra final); o módulo não pode importar node:path.
function clean(p: string): string {
  const out: string[] = []
  for (const s of p.split('/')) {
    if (s === '..') out.pop()
    else if (s && s !== '.') out.push(s)
  }
  return '/' + out.join('/')
}
const inside = (p: string, root: string) => p === root || p.startsWith(root + '/')

function resolve(w: string, cwd: string, home: string): string {
  const x = w.replace(/^(~|\$HOME|\$\{HOME\})(?=\/|$)/, home)
  return clean(x.startsWith('/') ? x : `${cwd}/${x}`)
}

// free: raízes extras liberadas (QA: docs/qa e pastas de teste); raiz vazia nunca libera.
export function poWrite(path: string, home: string, free: string[] = []): Verdict {
  const p = resolve(path, home, home)
  const ok =
    free.some(r => r && inside(p, clean(r))) ||
    inside(p, `${home}/docs/po`) ||
    p === `${home}/system-design/devflow.json` ||
    p === `${home}/system-design/.git/info/exclude` ||
    inside(p, `${home}/.claude/projects`) ||
    inside(p, `${home}/.claude/plans`) ||
    inside(p, '/tmp')
  return ok ? null : deny(`escrever em ${path}`)
}

type Seg = { words: string[]; out: string[] }

// Tokeniza respeitando aspas; separa comandos em && || ; | & ( ) ` e newline.
// Redirecionamentos: só o alvo de > >> &> conta (2>&1 e fd são descartados); < e << descartam o próximo token.
function parse(cmd: string): Seg[] {
  const segs: Seg[] = []
  let cur: Seg = { words: [], out: [] }
  let w = ''
  let has = false
  let mode: 'word' | 'out' | 'drop' = 'word'
  const push = () => {
    if (has) {
      if (mode === 'out') cur.out.push(w)
      else if (mode === 'word') cur.words.push(w)
      mode = 'word'
    }
    w = ''
    has = false
  }
  const end = () => {
    push()
    mode = 'word'
    if (cur.words.length || cur.out.length) segs.push(cur)
    cur = { words: [], out: [] }
  }
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i]
    if (c === "'") {
      const j = cmd.indexOf("'", i + 1)
      const e = j < 0 ? cmd.length : j
      w += cmd.slice(i + 1, e)
      has = true
      i = e
    } else if (c === '"') {
      has = true
      for (i++; i < cmd.length && cmd[i] !== '"'; i++) {
        if (cmd[i] === '\\' && i + 1 < cmd.length) i++
        w += cmd[i]
      }
    } else if (c === '\\' && i + 1 < cmd.length) {
      w += cmd[++i]
      has = true
    } else if (c === '>' || (c === '&' && cmd[i + 1] === '>')) {
      if (has && /^\d+$/.test(w)) { w = ''; has = false } else push()
      if (c === '&') i++
      while (cmd[i + 1] === '>' || cmd[i + 1] === '|') i++
      if (cmd[i + 1] === '&') { // 2>&1: duplicação de fd, sem alvo
        i++
        while (/[\d-]/.test(cmd[i + 1] ?? '')) i++
      } else mode = 'out'
    } else if (c === '<') {
      push()
      while (cmd[i + 1] === '<') i++
      mode = 'drop'
    } else if (c === '\n' || c === ';' || c === '|' || c === '&' || c === '(' || c === ')' || c === '`') end()
    else if (c === ' ' || c === '\t') push()
    else { w += c; has = true }
  }
  end()
  return segs
}

const GIT_MUT = new Set(['apply', 'am', 'commit', 'cherry-pick', 'rebase', 'revert', 'stash', 'restore', 'add', 'reset', 'clean', 'rm', 'mv'])
const DEP_VERB = /^(install|i|ci|update|upgrade|add|require|remove|uninstall)$/
const opt = (a: string) => a.startsWith('-')

function checkSeg(words: string[], out: string[], cwd: string, home: string, roots: string[], free: string[]): Verdict {
  const isFree = (p: string) => free.some(r => inside(p, r))
  const guarded = (p: string) => {
    if (isFree(p)) return false
    if (p === `${home}/system-design/devflow.json` || p === `${home}/system-design/.git/info/exclude`) return false
    return roots.some(r => inside(p, r)) || inside(p, `${home}/system-design`)
  }
  const hit = (arg: string) => guarded(resolve(arg, cwd, home))
  const w = [...words]
  while (w.length && (/^\w+=/.test(w[0]) || /^(sudo|command|exec|nohup|time|env)$/.test(w[0]))) w.shift()
  const [c, ...a] = w

  for (const t of out) if (hit(t)) return deny(`redirecionar saída para ${t}`)
  if (!c) return null

  if (/^(ba|z|da)?sh$/.test(c)) {
    const i = a.indexOf('-c')
    return i >= 0 && a[i + 1] ? poBash(a[i + 1], cwd, home, roots, free) : null
  }
  if (c === 'git') {
    const g = [...a]
    for (let i = 0; i < g.length; ) {
      if (g[i] === '-C' || g[i] === '-c') g.splice(i, 2)
      else if (opt(g[i])) g.splice(i, 1)
      else break
    }
    const [sub, ...r] = g
    if (sub === 'push' || (sub === 'remote' && /^(add|set-url)$/.test(r[0] ?? ''))) return deny(`git ${sub} (GitHub)`)
    if (GIT_MUT.has(sub)) return deny(`git ${sub}`)
    if (sub === 'checkout' && r.includes('--')) return deny('git checkout --')
    if ((sub === 'merge' || sub === 'pull') && !r.includes('--ff-only')) return deny(`git ${sub} sem --ff-only`)
    return null
  }
  if (c === 'gh') {
    // deny por padrão: só leitura passa
    if (!a[0] || opt(a[0]) || /^(search|status|browse)$/.test(a[0]) || (a[0] === 'auth' && a[1] === 'status')) return null
    if (a[0] === 'api') {
      const m = a.findIndex(x => /^(-X|--method)$/.test(x))
      const method = m >= 0 ? a[m + 1] : (a.find(x => /^(-X|--method=)./.test(x)) ?? '').replace(/^(-X|--method=)/, '')
      if ((method && method.toUpperCase() !== 'GET') || a.some(x => /^(-f|-F|--field|--raw-field|--input)/.test(x))) return deny('gh api de escrita (GitHub)')
      return null
    }
    return /^(view|list|status|diff|checks)$/.test(a[1] ?? '') ? null : deny(`gh ${a[0]} ${a[1] ?? ''} (GitHub)`)
  }
  if (/^(npm|pnpm|yarn|composer|pip3?)$/.test(c) && DEP_VERB.test(a.find(x => !opt(x)) ?? '')) {
    const what = `${c} ${a.find(x => !opt(x))}`
    return isFree(cwd) ? ask(what) : deny(what)
  }

  const args = a.filter(x => !opt(x))
  if (c === 'tee') return args.find(hit) ? deny('tee em arquivo do projeto') : null
  if (c === 'sed' && a.some(x => /^(-[nEsrz]*i|--in-place)/.test(x))) {
    // sem -e/-f, o 1º argumento é o script, não arquivo
    const rest = a.some(x => /^(-e|-f|--expression|--file)/.test(x)) ? args : args.slice(1)
    return rest.find(hit) ? deny('sed -i em arquivo do projeto') : null
  }
  if (c === 'perl' && a.some(x => /^-[pnalw]*i/.test(x))) {
    const e = a.findIndex(x => x === '-e')
    const files = args.filter((_, i) => a[e + 1] !== args[i])
    return files.find(hit) ? deny('perl -i em arquivo do projeto') : null
  }
  if (/^(cp|install)$/.test(c)) return args.length && hit(args[args.length - 1]) ? deny(`${c} para o projeto`) : null
  if (/^(mv|touch|mkdir|rm|rmdir|truncate|ln)$/.test(c)) return args.find(hit) ? deny(`${c} no projeto`) : null
  if (c === 'patch' && guarded(cwd)) return deny('patch no projeto')
  return null
}

// free: raízes fora da proteção (QA: pastas de teste); install dentro delas vira ask. Raiz vazia nunca libera.
export function poBash(cmd: string, cwd: string, home: string, paths: string[], free: string[] = []): Verdict {
  const roots = paths.map(clean)
  const fr = free.filter(Boolean).map(clean)
  let dir = cwd
  for (const { words, out } of parse(cmd)) {
    if (words[0] === 'cd') dir = resolve(words[1] ?? home, dir, home)
    const v = checkSeg(words, out, dir, home, roots, fr)
    if (v) return v
  }
  return null
}

const GH_WRITE = /^(create_pull_request|push_files|create_or_update_file|merge_pull_request|create_issue|add_issue_comment|create_branch|create_repository|fork_repository|delete_file|update_pull_request|update_pull_request_branch|create_pull_request_review|add_pull_request_review_comment|issue_write|pull_request_review_write|sub_issue_write)$/
const ATL_WRITE = /^((jira|confluence)_)?(edit|update|transition|delete|add|remove|assign|link|move|archive)/i

// Classifica pelo servidor e também pelo nome da ação: conectores aparecem como UUID ou MCP_DOCKER.
export function poMcp(tool: string): Verdict {
  const [server = '', action = ''] = tool.replace(/^mcp__/, '').split('__')
  if (GH_WRITE.test(action.toLowerCase())) return deny(`${action} (GitHub)`)
  if (/github/i.test(server) && !/^(get|list|search|read|view|download|check|find)/i.test(action)) return deny(`${action} (GitHub)`)
  if (/^execute(Write|Destructive)$/.test(action)) return ask(action) // gateway Atlassian: edição/remoção genéricas
  if ((/atlassian|jira|confluence/i.test(server) || /jira|confluence/i.test(action)) && ATL_WRITE.test(action)) return ask(action)
  if (mondayWrite(tool)) return ask(`${action} (Monday)`)
  return null
}

export const isSigned = (text: string) => /^[ \t]*(?:[-*>][ \t]*)*(?:\*\*)?Status(?:\*\*)?[ \t]*:(?:\*\*)?[ \t]*assinado\b/mi.test(text)

export const normalize = (path: string, home: string) => resolve(path, home, home)

// Alvos de escrita de um comando Bash (caminhos absolutos): redirecionamentos, tee, sed/perl -i, cp/mv/install, pandoc -o.
export function bashTargets(cmd: string, cwd: string, home: string): string[] {
  const res: string[] = []
  let dir = cwd
  for (const { words, out } of parse(cmd)) {
    if (words[0] === 'cd') dir = resolve(words[1] ?? home, dir, home)
    const w = [...words]
    while (w.length && (/^\w+=/.test(w[0]) || /^(sudo|command|exec|nohup|time|env)$/.test(w[0]))) w.shift()
    const [c, ...a] = w
    const r = (x: string) => res.push(resolve(x, dir, home))
    out.forEach(r)
    if (!c) continue
    const args = a.filter(x => !opt(x))
    if (/^(ba|z|da)?sh$/.test(c)) {
      const i = a.indexOf('-c')
      if (i >= 0 && a[i + 1]) res.push(...bashTargets(a[i + 1], dir, home))
    } else if (c === 'tee') args.forEach(r)
    else if (c === 'sed' && a.some(x => /^(-[nEsrz]*i|--in-place)/.test(x))) (a.some(x => /^(-e|-f|--expression|--file)/.test(x)) ? args : args.slice(1)).forEach(r)
    else if (c === 'perl' && a.some(x => /^-[pnalw]*i/.test(x))) {
      const e = a.findIndex(x => x === '-e')
      args.filter((_, i) => a[e + 1] !== args[i]).forEach(r)
    } else if (/^(cp|install)$/.test(c) && args.length) r(args[args.length - 1])
    else if (c === 'mv' || c === 'touch' || c === 'truncate') args.forEach(r)
    else if (c === 'pandoc') {
      a.forEach((x, i) => {
        if (/^(-o|--output)$/.test(x) && a[i + 1]) r(a[i + 1])
        else if (x.startsWith('--output=')) r(x.slice(9))
      })
    }
  }
  return res
}
