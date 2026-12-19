import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, Timer, SessionContextUsage, SessionCost, SessionRateLimit } from 'claude-code'

import type { Flow, Limit, Meter, Modes, Role } from '../types'
import { isSecretFile, readsSecret, secretLiteral, tokenIn } from './secrets'
import { contextBlock, guideIndex, linkedOf, paneLabel, parseConfig, qaTargets, resolveProjects, type Config, type Mode } from './projects'
import { bashTargets, isSigned, normalize, poBash, poMcp, poWrite } from './po-guards'
import { hitsProd, isTestRun, qaBash, qaMcp, qaTool, qaWrite } from './qa-guards'
import { MODE_LABEL, modeRows, rowText } from './modes'
import { isTrackerCreate, outbound, sendBlocked, sendReason, sendRule } from './connectors'

const PANE = 'devflow'
const TITLE = 'Devflow'

type Stage = { id: string; label: string; skills: string[] }

// Ordem do fluxo. Cada skill (último segmento do nome, sem "plugin:") leva a um estágio.
const DEV_STAGES: Stage[] = [
  { id: 'brainstorm', label: 'Brainstorm', skills: ['brainstorming'] },
  { id: 'plan', label: 'Plano', skills: ['writing-plans'] },
  {
    id: 'build',
    label: 'Build',
    skills: [
      'subagent-driven-development',
      'executing-plans',
      'dispatching-parallel-agents',
      'using-git-worktrees',
    ],
  },
  { id: 'tdd', label: 'TDD', skills: ['test-driven-development'] },
  {
    id: 'review',
    label: 'Code review',
    skills: ['requesting-code-review', 'receiving-code-review', 'ponytail-review', 'code-review'],
  },
  { id: 'bigo', label: 'Big O', skills: ['big-o'] },
  { id: 'devreview', label: 'Code Review Dev', skills: [] },
  { id: 'security', label: 'Security', skills: ['security-review', 'security-audit'] },
  {
    id: 'finish',
    label: 'Finalizar',
    skills: ['verification-before-completion', 'finishing-a-development-branch'],
  },
]

const PO_STAGES: Stage[] = [
  { id: 'contexto', label: 'Contexto', skills: [] },
  {
    id: 'descoberta',
    label: 'Descoberta',
    skills: ['stakeholder-map', 'identify-assumptions-existing', 'identify-assumptions-new', 'interview-script'],
  },
  { id: 'documento', label: 'Documento', skills: ['user-stories', 'test-scenarios', 'create-prd', 'job-stories'] },
  { id: 'revisao', label: 'Revisão', skills: ['pre-mortem'] },
  { id: 'aceite', label: 'Aceite', skills: [] },
  { id: 'jira', label: 'Envio', skills: [] },
]

const QA_STAGES: Stage[] = [
  { id: 'contexto', label: 'Contexto', skills: [] },
  { id: 'plano', label: 'Plano de teste', skills: [] },
  { id: 'execucao', label: 'Execução', skills: [] },
  { id: 'aprovacao', label: 'Aprovação', skills: [] },
  { id: 'documento', label: 'Documento', skills: [] },
  { id: 'entrega', label: 'Entrega', skills: [] },
  { id: 'producao', label: 'Production', skills: [] },
]

const STAGES_BY_MODE: Record<Mode, Stage[]> = { dev: DEV_STAGES, po: PO_STAGES, qa: QA_STAGES }
const stagesOf = (mode: Mode) => STAGES_BY_MODE[mode]

const EMPTY_FLOW: Flow = { stage: null, prev: null, skill: null, visited: [], changedAt: 0 }

const flow = atom({ plugin: 'devflow', key: 'flow' } as const, EMPTY_FLOW, { shape: 'flow-1' })
const modes = atom(
  { plugin: 'devflow', key: 'modes' } as const,
  { caveman: false, ponytail: false },
  { shape: 'modes-1' },
)
const meter = atom({ plugin: 'devflow', key: 'meter' } as const, null, { shape: 'meter-1' })
const EMPTY_ROLE: Role = { current: 'dev', configured: [], paths: [], localDocs: [], noSend: [], qa: qaTargets(null) }
const role = atom({ plugin: 'devflow', key: 'role' } as const, EMPTY_ROLE, { shape: 'role-4' })
// shortcut: um flag por sessão, não por aba; upgrade se o QA usar várias abas
const prodTab = atom({ plugin: 'devflow', key: 'prodTab' } as const, false, { shape: 'prodTab-1' })
const CHROME = 'mcp__claude-in-chrome__'
// Só estas mostram a URL da aba; texto de página (links, canonical) não marca Production.
const TAB_URL = new Set(['navigate', 'tabs_context_mcp', 'tabs_create_mcp'].map(t => CHROME + t))
// Liberadas com a aba em Production: sair dela (navigate/create ainda passam pelo qaTool).
const TAB_ESCAPE = new Set([...TAB_URL, CHROME + 'tabs_close_mcp'])
const QA_TARGETS_REASON = 'devflow (QA): mudar os alvos do QA (envs/cypress/postman) no devflow.json afrouxa as travas do QA. Confirme.'
const projects = atom({ plugin: 'devflow', key: 'projects' } as const, null as string | null, { shape: 'projects-1' })

// ---------- projetos da máquina (~/system-design/devflow.json) ----------

let configWarned = false

// Lê um arquivo; se o engine recusar, cai para cat. null = ausente/ilegível.
async function readText($: EngineInterface, path: string): Promise<string | null> {
  try {
    return String(await $.fs.read(path))
  } catch {
    const r = await $.process.run(['cat', path]).catch(() => null)
    return r && r.exitCode === 0 ? r.stdout : null
  }
}

const SIGNED_REASON = 'devflow (PO): documento assinado pelo cliente. Confirme a alteração.'
const leaveReason = (m: 'po' | 'qa') => {
  const M = m.toUpperCase()
  return `devflow (${M}): sair do modo ${M} desliga as travas do ${M}. Confirme.`
}

// p já normalizado: documento em ~/docs/po cujo .md (o próprio ou o irmão do .docx) está assinado.
async function signedDoc($: EngineInterface, p: string, home: string): Promise<boolean> {
  if (!p.startsWith(`${home}/docs/po/`)) return false
  const text = await readText($, p.replace(/\.docx$/, '.md'))
  return text !== null && isSigned(text)
}

async function loadConfig($: EngineInterface, home: string): Promise<{ cfg: Config | null; invalid: boolean }> {
  const path = `${home}/system-design/devflow.json`
  if (!(await $.fs.exists(path))) return { cfg: null, invalid: false }
  let text: string | null = null
  try {
    text = String(await $.fs.read(path))
  } catch {
    // o engine pode recusar ler fora da pasta da sessão: cai para cat
    const r = await $.process.run(['cat', path]).catch(() => null)
    if (r && r.exitCode === 0) text = r.stdout
  }
  const cfg = text === null ? null : parseConfig(text)
  return { cfg, invalid: !cfg }
}

// Lê o modo e os projetos da config; config ausente ou inválida volta ao padrão.
async function loadRole($: EngineInterface): Promise<Role> {
  let next = EMPTY_ROLE
  try {
    const home = (await $.env.get('HOME')) ?? ''
    const { cfg } = await loadConfig($, home)
    if (cfg) next = { current: cfg.mode, configured: cfg.configured, paths: cfg.projects.map(p => p.path), localDocs: cfg.projects.filter(p => p.localDocs).map(p => p.path), noSend: sendRule(cfg), qa: qaTargets(cfg) }
  } catch {
    // sem config legível: fica no padrão
  }
  await update($, role, () => next)
  return next
}

// Pasta usada para achar os projetos: a da sessão, ou o repositório principal quando é uma worktree fora dele.
async function projectDir($: EngineInterface, cfg: Config, cwd: string, home: string): Promise<string> {
  if (resolveProjects(cfg, cwd, home).kind !== 'none') return cwd
  const r = await $.process
    .run(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd })
    .catch(() => null)
  const out = r?.exitCode === 0 ? r.stdout.trim() : ''
  return out.endsWith('/.git') ? out.slice(0, -'/.git'.length) : cwd
}

async function projectContext($: EngineInterface): Promise<string> {
  const home = (await $.env.get('HOME')) ?? ''
  const { cfg, invalid } = await loadConfig($, home)
  if (invalid) {
    if (!configWarned) {
      configWarned = true
      $.ui.toast('Devflow: devflow.json inválido, seguindo sem guias.')
    }
    await update($, projects, () => 'Projeto: config inválida')
    return 'devflow: ~/system-design/devflow.json inválido; seguindo sem guias. Rode /devflow:setup para corrigir.'
  }
  const cwd = await $.session.cwd()
  const res = cfg ? resolveProjects(cfg, await projectDir($, cfg, cwd, home), home) : ({ kind: 'none' } as const)
  const withGuide = new Set<string>()
  if (cfg && res.kind === 'active') {
    for (const p of [...res.projects, ...linkedOf(cfg, res.projects).map(l => l.project)]) {
      if (await $.fs.exists(guideIndex(home, p.name))) withGuide.add(p.name)
    }
  }
  await update($, projects, () => paneLabel(res))
  return contextBlock(res, cfg, home, n => withGuide.has(n))
}

// "use o fluxo de desenvolvimento", "utilize o fluxo de desenvolvimento" (tolera "use o o", acentos e caixa).
const START = /\b(use|usa|utilize|utiliza|usar|utilizar)\s+(o\s+)*fluxo\s+de\s+desenvolvimento\b/
const START_QA = /\b(use|usa|utilize|utiliza|usar|utilizar)\s+(o\s+)*fluxo\s+de\s+(testes?|qa)\b/
const START_PO = /\b(use|usa|utilize|utiliza|usar|utilizar)\s+(o\s+)*fluxo\s+de\s+documenta[cç][aã]o\b/

// ---------- travas de segurança ----------

// Acesso remoto por SSH (staging/homolog/produção) e leitura de chaves da máquina.
const CMD_POS = String.raw`(^|[;&|(\x60"']|\$\()\s*(sudo\s+|exec\s+|xargs\s+(-\S+\s+)*)?`
const SSH_CMD = new RegExp(CMD_POS + String.raw`(ssh|scp|sftp|ssh-add|ssh-copy-id|sshpass|autossh|mosh)(\s|$)`)
const RSYNC_REMOTE = /\brsync\b[^;&|]*(-e\s*['"]?ssh|\s[\w.-]+@?[\w.-]+:)/
const KEY_PATH = /(~|\$HOME|\/home\/[^/\s]+|[A-Za-z]:[\\/]Users[\\/][^\\/]+)?[\\/]?\.ssh([\\/]|\b)|\bid_(rsa|ed25519|ecdsa|dsa)\b|\.pem\b|\.ppk\b/
const sshReason = (cmd: string) =>
  SSH_CMD.test(cmd) || RSYNC_REMOTE.test(cmd) || KEY_PATH.test(cmd)
    ? 'devflow: acesso SSH / chaves da máquina bloqueado (staging, homolog, produção). Peça ao usuário para rodar ele mesmo com `! <comando>`.'
    : null

// Comandos que apagam algo: sempre pergunta à pessoa (mesmo em auto mode).
const DELETE_CMD = [
  new RegExp(CMD_POS + String.raw`(rm|rmdir|unlink|shred|truncate)(\s|$)`),
  /\bfind\b[^;&|]*\s-delete\b/,
  /\bgit\s+(clean|rm|branch\s+-[dD]|branch\s+--delete|push\s+[^;&|]*(--delete|\s:)|stash\s+(drop|clear)|worktree\s+remove|reset\s+--hard)\b/,
  /\bdocker(-compose)?\s+(compose\s+)?(rm|rmi|down\s+[^;&|]*-v|volume\s+(rm|prune)|system\s+prune|image\s+(rm|prune)|container\s+(rm|prune)|network\s+rm)\b/,
  /\b(drop\s+(table|database|schema|index|view)|truncate\s+table|delete\s+from)\b/i,
  /\bartisan\s+(migrate:(fresh|reset|rollback)|db:wipe)\b/,
  /\bredis-cli\b[^;&|]*\b(del|flushall|flushdb|unlink)\b/i,
]
const isDelete = (cmd: string) => DELETE_CMD.some(r => r.test(cmd))
const MCP_DELETE = /^mcp__.*(^|_)(delete|remove|drop|del|hdel|xdel|srem|zrem|lrem|lpop|rpop|expire|rename)($|_)/i

// Specs e planos só em ~/docs/superpowers/, salvo projeto com localDocs (aí valem em <projeto>/docs/superpowers/).
const HOME_DOCS = /^(\/(?:home|Users)\/[^/]+|[A-Za-z]:[\\/]Users[\\/][^\\/]+)[\\/]docs[\\/]superpowers[\\/]/
const SP_DOC = /[\\/](docs[\\/]|\.)superpowers[\\/]|[\\/](specs|plans|sdd)[\\/]\d{4}-\d{2}-\d{2}-[^\\/]*$/
const inLocalDocs = (path: string, roots: string[]) => {
  const p = normalize(path, '')
  return p.includes('/docs/superpowers/') && roots.some(r => p.startsWith(r + '/'))
}
const docsReason = (path: string, local: string[]) =>
  SP_DOC.test(path) && !HOME_DOCS.test(path) && !inLocalDocs(path, local)
    ? `devflow: specs/planos/sdd vão em ~/docs/superpowers/{specs,plans,sdd}/ (caminho absoluto), não em ${path}.`
    : null

const readReason = (file: string) => `devflow: ${file} pode conter segredos. Confirme a leitura.`
const literalReason = (file: string) =>
  `devflow: parece senha/token literal em ${file}. Use variável de ambiente (.env + env()). Se for falso positivo, peça ao usuário para escrever ele mesmo.`

const short = (skill: string) => skill.split(':').pop() ?? skill
const stageOf = (mode: Mode, skill: string) => stagesOf(mode).find(s => s.skills.includes(short(skill)))
const indexOf = (mode: Mode, id: string | null) => stagesOf(mode).findIndex(s => s.id === id)

async function goTo($: EngineInterface, mode: Mode, stageId: string, skill: string | null) {
  const now = await $.clock.now()
  await update($, flow, f => {
    if (f.stage === stageId) return { ...f, skill: skill ?? f.skill }
    const visited = f.stage && !f.visited.includes(f.stage) ? [...f.visited, f.stage] : f.visited
    return { stage: stageId, prev: f.stage, skill, visited, changedAt: now }
  })
  const label = stagesOf(mode)[indexOf(mode, stageId)]?.label ?? stageId
  $.ui.status(`devflow: ${label}`)
}

// Nem todo estágio passa por uma skill (TDD inline, review por subagente, push/PR à mão):
// a atividade também avança o diagrama, só para frente e só com o fluxo já ativo.
const TEST_CMD = /\b(test:unit|jest|vitest|pytest|phpunit|artisan\s+test|(npm|pnpm|yarn|bun)\s+(run\s+)?test)\b/
const FINISH_CMD = /\bgit\s+push\b|\bgh\s+pr\s+create\b/
const REVIEW_AGENT = /review|revis/i

const PANDOC_CMD = /\bpandoc\b/
// Envio (upload de anexo, comentário); leitura/download de anexo não conta.
const QA_DELIVER = /^mcp__.+__(\w*upload|add)/i
const QA_DOC = /\/docs\/qa\/.+\.md$/
const DEV_REVIEW_DOC = /\/docs\/dev\/.+-code-review-dev\.md$/

export function activityStage(mode: Mode, e: { tool: string } & Record<string, unknown>, stage: string | null = null): [string, string] | null {
  if (mode === 'po') {
    if (e.tool === 'Bash' && PANDOC_CMD.test(String(e.command ?? ''))) return ['aceite', 'pandoc']
    if (isTrackerCreate(e.tool)) return ['jira', 'criar atividade']
    if (sendReason(e.tool)) return ['jira', 'envio']
    return null
  }
  if (mode === 'qa') {
    const cmd = String(e.command ?? '')
    const file = String(e.file_path ?? '')
    if ((e.tool === 'Write' || e.tool === 'Edit') && QA_DOC.test(file)) {
      if (/Status:\s*ciclo 1 aprovado/.test(String(e.content ?? e.new_string ?? ''))) return ['documento', 'aprovado']
      if (e.tool === 'Write' && file.endsWith('-ciclo1.md')) return ['plano', 'documento']
    }
    if (e.tool.startsWith(CHROME) || (e.tool === 'Bash' && isTestRun(cmd))) return ['execucao', 'testes']
    if (e.tool === 'Bash' && PANDOC_CMD.test(cmd)) return ['entrega', 'pandoc']
    if (QA_DELIVER.test(e.tool)) return ['entrega', 'envio']
    // Slack/Gmail/update antes do documento é conversa (ex.: bug para o Dev), não entrega.
    if (sendReason(e.tool) && indexOf('qa', stage) >= indexOf('qa', 'documento')) return ['entrega', 'envio']
    return null
  }
  if (e.tool === 'Bash') {
    const cmd = String(e.command ?? '')
    if (FINISH_CMD.test(cmd)) return ['finish', FINISH_CMD.exec(cmd)![0]]
    if (TEST_CMD.test(cmd)) return ['tdd', 'testes']
  }
  if ((e.tool === 'Write' || e.tool === 'Edit') && DEV_REVIEW_DOC.test(String(e.file_path ?? ''))) return ['devreview', 'documento']
  if (e.tool === 'Agent' && REVIEW_AGENT.test(`${e.description ?? ''} ${e.subagent_type ?? ''}`)) return ['review', 'subagente']
  return null
}

async function advance($: EngineInterface, mode: Mode, stageId: string, what: string) {
  const f = await read($, flow)
  if (f.stage && indexOf(mode, stageId) > indexOf(mode, f.stage)) await goTo($, mode, stageId, what)
}

type Reading = { context: SessionContextUsage; rateLimits: SessionRateLimit[]; cost?: SessionCost }

async function measure($: EngineInterface, e: Reading) {
  const m: Meter = {
    ctxTokens: e.context.tokens,
    ctxWindow: e.context.window,
    ctxPct: e.context.percent,
    limits: e.rateLimits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt })),
    usd: e.cost?.usd,
  }
  await update($, meter, () => m)
}

// ---------- desenho ----------

const bar = (pct: number, width: number) => {
  const full = Math.max(0, Math.min(width, Math.round((pct / 100) * width)))
  return '█'.repeat(full) + '░'.repeat(width - full)
}
const tone = (pct: number) => (pct >= 90 ? 'error' : pct >= 70 ? 'warning' : 'success')
const kTok = (n?: number) => (n === undefined ? '?' : n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}`)

function untilReset(iso: string | undefined, now: number) {
  if (!iso) return ''
  const ms = Date.parse(iso) - now
  if (!Number.isFinite(ms) || ms <= 0) return 'reset já'
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  if (h >= 24) return `reset ${Math.floor(h / 24)}d${h % 24}h`
  return `reset ${h}h${String(m).padStart(2, '0')}`
}

let frame = 0
let pauseWarnedFor: string | undefined // resetsAt da janela já avisada

const PAUSE_AT = 90
const fiveHour = (m: Meter | null) => m?.limits.find(l => l.kind === 'five_hour')
const pauseHint = (pct: number) =>
  `devflow: limite de 5h em ${Math.round(pct)}% (>= ${PAUSE_AT}%). Antes de seguir, sugira ao usuário pausar o fluxo até o reset; não dispare subagentes nem comece estágio novo sem ele confirmar.`

export const register: Register = on => {
  let tick: Timer | undefined

  on('session.start', async ($, e, next) => {
    configWarned = false
    await $.command.register({ name: 'devflow-pane', description: 'Abre o painel do Devflow' })
    const mode0 = (await loadRole($)).current
    await $.command.register({
      name: 'devflow-stage',
      description: 'Marca o estágio atual do Devflow à mão',
      argumentHint: stagesOf(mode0).map(s => s.id).join('|'),
    })
    await $.command.register({ name: 'devflow-reset', description: 'Zera o diagrama do Devflow' })

    void $.ui.open({ id: PANE, title: TITLE })

    try {
      await measure($, await $.session.usage())
    } catch {
      // sem leitura ainda: o painel mostra "aguardando"
    }

    // Animação: avança o quadro e redesenha só enquanto há um estágio ativo.
    tick?.cancel()
    tick = $.clock.every(350, () => {
      frame = (frame + 1) % 1000
      void read($, flow).then(f => {
        if (f.stage && f.stage !== 'finish') $.ui.invalidate('ui.render')
      })
    })

    return next(e)
  })

  on('command.run', { command: 'devflow-pane' }, async $ => {
    await $.ui.open({ id: PANE, title: TITLE })
    return { text: 'Painel Devflow aberto.' }
  })

  on('command.run', { command: 'devflow-reset' }, async $ => {
    await update($, flow, () => EMPTY_FLOW)
    $.ui.status(undefined)
    return { text: 'Devflow zerado.' }
  })

  on('command.run', { command: 'devflow-stage' }, async ($, e) => {
    const id = e.args.trim()
    const mode = (await read($, role)).current
    if (indexOf(mode, id) < 0) return { text: `Estágios: ${stagesOf(mode).map(s => s.id).join(', ')}` }
    await goTo($, mode, id, null)
    return { text: `Devflow: estágio ${id}.` }
  })

  // Detecta a skill que está rodando (slash command, Skill tool ou preload de subagente).
  on('skill.prompt', async ($, e, next) => {
    const name = short(e.skill)
    if (name === 'devflow') {
      const { current } = await loadRole($)
      if (current === 'po') {
        // só o aviso: o texto da skill Dev manda ligar caveman/ponytail antes do devflow:po
        return {
          text: `devflow: modo PO ativo. Não siga o fluxo Dev: invoque a skill "devflow:po" com a ferramenta Skill, passando a mesma tarefa.`,
        }
      }
      if (current === 'qa') {
        return {
          text: 'devflow: modo QA ativo. Não siga o fluxo Dev: invoque a skill "devflow:qa" com a ferramenta Skill, passando a mesma tarefa.',
        }
      }
      await update($, flow, () => EMPTY_FLOW)
      let block: string | null = null
      try {
        block = await projectContext($)
      } catch {
        // config é extra: qualquer falha segue o fluxo sem bloco
      }
      const r = await next(e)
      return block ? { text: `${r.text}\n\n${block}` } : r
    } else if (name === 'po') {
      await loadRole($)
      await update($, flow, () => EMPTY_FLOW)
      await goTo($, 'po', 'contexto', null)
      let block: string | null = null
      try {
        block = await projectContext($)
      } catch {
        // config é extra: qualquer falha segue o fluxo sem bloco
      }
      const r = await next(e)
      return block ? { text: `${r.text}\n\n${block}` } : r
    } else if (name === 'qa') {
      await loadRole($)
      await update($, flow, () => EMPTY_FLOW)
      await goTo($, 'qa', /^Atividade:\s*produ[cç][aã]o\b/im.test(e.text) ? 'producao' : 'contexto', null)
      let block: string | null = null
      try {
        block = await projectContext($)
      } catch {
        // config é extra: qualquer falha segue o fluxo sem bloco
      }
      const r = await next(e)
      return block ? { text: `${r.text}\n\n${block}` } : r
    } else if (name === 'caveman') {
      await update($, modes, m => ({ ...m, caveman: true }))
    } else if (name === 'ponytail') {
      await update($, modes, m => ({ ...m, ponytail: true }))
    } else {
      const mode = (await read($, role)).current
      const stage = stageOf(mode, e.skill)
      if (stage) {
        await goTo($, mode, stage.id, name)
        const five = fiveHour(await read($, meter))
        if (five && five.percentUsed >= PAUSE_AT) {
          const r = await next(e)
          return { text: `${pauseHint(five.percentUsed)}\n\n${r.text}` }
        }
      }
    }
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    const t = e.text.toLowerCase()
    if (/\bstop caveman\b/.test(t)) await update($, modes, m => ({ ...m, caveman: false }))
    if (/\bstop ponytail\b/.test(t)) await update($, modes, m => ({ ...m, ponytail: false }))
    const po = START_PO.test(t)
    const qa = START_QA.test(t)
    const asked = po || qa || START.test(t)
    if (asked && !t.trimStart().startsWith('/')) {
      const cur = (await read($, role)).current
      const target = po ? 'devflow:po' : qa ? 'devflow:qa' : cur === 'po' ? 'devflow:po' : cur === 'qa' ? 'devflow:qa' : 'devflow:devflow'
      await update($, flow, () => EMPTY_FLOW)
      void $.ui.open({ id: PANE, title: TITLE })
      return next({
        ...e,
        context: [
          ...(e.context ?? []),
          `O usuário pediu o fluxo de ${target === 'devflow:po' ? 'documentação' : target === 'devflow:qa' ? 'testes' : 'desenvolvimento'}. Antes de qualquer outra coisa, invoque a skill "${target}" com a ferramenta Skill, passando como args a tarefa descrita na mensagem (sem a frase de ativação). Se a mensagem não tiver tarefa, invoque sem args e pergunte qual é a tarefa.`,
        ],
      })
    }
    const f = await read($, flow)
    const five = fiveHour(await read($, meter))
    if (f.stage && f.stage !== 'finish' && five && five.percentUsed >= PAUSE_AT) {
      return next({ ...e, context: [...(e.context ?? []), pauseHint(five.percentUsed)] })
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('session.measure', async ($, e, next) => {
    await measure($, e)
    const five = e.rateLimits.find(l => l.kind === 'five_hour')
    if (five && five.percentUsed >= PAUSE_AT && pauseWarnedFor !== (five.resetsAt ?? 'x')) {
      pauseWarnedFor = five.resetsAt ?? 'x'
      $.ui.toast(`Devflow: 5h em ${Math.round(five.percentUsed)}%. Hora de pausar o fluxo.`)
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const r = await next(e)
    const failed = 'deny' in r || r.isError
    const mode = (await read($, role)).current
    const hit = failed ? null : activityStage(mode, e as never, (await read($, flow)).stage)
    if (hit) await advance($, mode, hit[0], hit[1])
    const written = String((e as { file_path?: unknown }).file_path ?? '')
    const cmd = String((e as { command?: unknown }).command ?? '')
    // Bash também grava a config (sed, echo >); reler a mais é barato
    if (!failed && ((e.tool === 'Write' || e.tool === 'Edit') ? written.endsWith('/system-design/devflow.json') : e.tool === 'Bash' && cmd.includes('devflow.json'))) await loadRole($)
    if (!failed && mode === 'qa' && TAB_URL.has(e.tool)) {
      const { prodHosts } = (await read($, role)).qa
      await update($, prodTab, () => hitsProd(JSON.stringify(r), prodHosts))
    }
    return r
  })

  // Travas: SSH/chaves, deletes e caminho de specs/planos. Valem em qualquer loop, inclusive subagentes.
  on('tool.check', async ($, e, next) => {
    const input = (e.input ?? {}) as Record<string, unknown>
    const rl = await read($, role)
    const guarded = rl.current === 'dev' ? null : rl.current
    const qa = guarded === 'qa'
    const home = guarded ? ((await $.env.get('HOME')) ?? '') : ''
    if (e.tool === 'Bash' || e.tool === 'PowerShell') {
      const cmd = String(input.command ?? '')
      const ssh = sshReason(cmd)
      if (ssh) return { decision: 'deny', reason: ssh }
      if (guarded) {
        const cwd = (await $.session.cwd()) ?? ''
        const v = qa ? qaBash(cmd, cwd, home, rl.paths, rl.qa) : poBash(cmd, cwd, home, rl.paths)
        if (v) return v
        for (const t of bashTargets(cmd, cwd, home)) {
          if (t === `${home}/system-design/devflow.json`) return { decision: 'ask', reason: leaveReason(guarded) }
          if (await signedDoc($, t, home)) return { decision: 'ask', reason: SIGNED_REASON }
        }
      }
      if (isDelete(cmd)) return { decision: 'ask', reason: `devflow: comando apaga algo. Confirme: ${cmd.slice(0, 200)}` }
      if (tokenIn(cmd)) return { decision: 'deny', reason: literalReason('comando') }
      const secret = readsSecret(cmd)
      if (secret) return { decision: 'ask', reason: readReason(secret) }
    }
    const path = String(input.file_path ?? input.notebook_path ?? input.path ?? '')
    if (path && KEY_PATH.test(path)) return { decision: 'deny', reason: sshReason('~/.ssh') ?? 'bloqueado' }
    const writes = e.tool === 'Write' || e.tool === 'Edit' || e.tool === 'NotebookEdit'
    if (guarded && path && writes) {
      const v = qa ? qaWrite(path, home, rl.qa, String(input.content ?? input.new_string ?? input.new_source ?? '')) : poWrite(path, home)
      if (v) return v
      const p = normalize(path, home)
      if (await signedDoc($, p, home)) return { decision: 'ask', reason: SIGNED_REASON }
      if (p === `${home}/system-design/devflow.json`) {
        let after: string | null = String(input.content ?? '')
        if (e.tool === 'Edit') {
          const cur = await readText($, p)
          const o = String(input.old_string ?? '')
          const n = String(input.new_string ?? '')
          after = cur === null || !o ? cur : input.replace_all ? cur.split(o).join(n) : cur.replace(o, () => n)
        }
        const nextCfg = after === null ? null : parseConfig(after)
        if (after !== null && nextCfg?.mode !== guarded) return { decision: 'ask', reason: leaveReason(guarded) }
        if (qa && nextCfg && JSON.stringify(qaTargets(nextCfg)) !== JSON.stringify(rl.qa)) return { decision: 'ask', reason: QA_TARGETS_REASON }
      }
    }
    if (qa) {
      const v = qaTool(e.tool, input, rl.qa)
      if (v) return v
      if (e.tool.startsWith(CHROME) && !TAB_ESCAPE.has(e.tool) && (await read($, prodTab)))
        return { decision: 'deny', reason: 'devflow (QA): aba em Production; navegue para staging/homolog antes.' }
    }
    if (rl.noSend.length && outbound(e.tool)) {
      const blocked = sendBlocked((await $.session.cwd()) ?? '', rl.paths, rl.noSend)
      if (blocked)
        return { decision: 'deny', reason: `devflow: o projeto em ${blocked} não está liberado para conectores (pode ser de outra empresa). Para liberar, rode /devflow:setup conectores.` }
    }
    if (guarded && e.tool.startsWith('mcp__')) {
      const v = qa ? qaMcp(e.tool) : poMcp(e.tool)
      if (v) return v
    }
    if (writes || e.tool === 'Read' || e.tool === 'Grep') {
      const glob = e.tool === 'Grep' && typeof input.glob === 'string' ? input.glob : ''
      if (path && isSecretFile(path)) return { decision: 'ask', reason: readReason(path) }
      if (glob && isSecretFile('/' + glob.replace(/\*/g, '').replace(/\.$/, ''))) return { decision: 'ask', reason: readReason(glob) }
    }
    if (path && writes) {
      const content = String(input.content ?? input.new_string ?? input.new_source ?? '')
      const old = typeof input.old_string === 'string' ? input.old_string : undefined
      if (secretLiteral(content, path, old)) return { decision: 'deny', reason: literalReason(path) }
    }
    if (path && writes) {
      const docs = docsReason(path, rl.localDocs)
      if (docs) return { decision: 'deny', reason: docs }
    }
    if (MCP_DELETE.test(e.tool)) return { decision: 'ask', reason: `devflow: ${e.tool} apaga dados. Confirme.` }
    const send = sendReason(e.tool)
    if (send) return { decision: 'ask', reason: send }
    return next(e)
  }).catch(() => ({ decision: 'deny', reason: 'devflow: trava de segurança falhou; chamada recusada.' }))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const f = await read($, flow)
    const md = await read($, modes)
    const pj = await read($, projects)
    const mt = await read($, meter)
    const now = await $.clock.now()
    const rl = await read($, role)
    const STAGES = stagesOf(rl.current)
    const cur = indexOf(rl.current, f.stage)
    const width = Math.max(8, Math.min(20, (e.props.bodyColumns ?? 40) - 24))
    const isFresh = f.changedAt > 0 && now - f.changedAt < 4000

    const rows: RenderChildren[] = []
    STAGES.forEach((s, i) => {
      const isCur = i === cur
      const isDone = f.visited.includes(s.id) && !isCur
      const mark = isCur ? '▶' : isDone ? '✓' : '○'
      rows.push(
        <Box>
          <Text color={isCur ? 'claude' : isDone ? 'success' : undefined} dimColor={!isCur && !isDone}>
            {mark} {i + 1}{' '}
          </Text>
          <Text
            bold={isCur}
            inverse={isCur && isFresh && frame % 2 === 0}
            color={isCur ? 'claude' : isDone ? 'success' : undefined}
            dimColor={!isCur && !isDone}
          >
            {s.label}
          </Text>
          {isCur && f.skill ? <Text dimColor> · {f.skill}</Text> : null}
        </Box>,
      )
      if (i === STAGES.length - 1) return
      // Conector: o que sai do estágio atual anima um pulso descendo até o próximo.
      if (isCur) {
        const pos = frame % 3
        for (let r = 0; r < 3; r++) {
          rows.push(
            <Text color="claude">
              {'  '}
              {r === pos ? '●' : '┆'}
              {r === 2 ? ` → ${STAGES[i + 1]?.label ?? ''}` : ''}
            </Text>,
          )
        }
      } else {
        rows.push(
          <Text color={i < cur ? 'success' : undefined} dimColor={i >= cur}>
            {'  │'}
          </Text>,
        )
      }
    })

    const limit = (kind: string) => mt?.limits.find((l: Limit) => l.kind === kind)
    const meterRow = (label: string, pct: number | undefined, tail: string) => (
      <Box>
        <Text>{label} </Text>
        {pct === undefined ? (
          <Text dimColor>aguardando leitura</Text>
        ) : (
          <Text color={tone(pct)}>
            {bar(pct, width)} {Math.round(pct)}%
          </Text>
        )}
        {tail ? <Text dimColor> {tail}</Text> : null}
      </Box>
    )

    const five = limit('five_hour')
    const week = limit('seven_day')
    const spend = limit('spend_limit')

    return (
      <Box flexDirection="column">
        <Text bold>Modo atual: {MODE_LABEL[rl.current]}</Text>
        {modeRows(rl.current, rl.configured).map(row => (
          <Text
            bold={row.status === 'ativo'}
            color={row.status === 'ativo' ? (row.note === 'falta setup' ? 'warning' : 'claude') : row.status === 'configurado' ? 'success' : undefined}
            dimColor={row.status === 'inativo'}
          >
            {rowText(row)}
          </Text>
        ))}
        <Box>
          <Text color={md.caveman ? 'success' : undefined} dimColor={!md.caveman}>
            caveman {md.caveman ? 'on' : 'off'}
          </Text>
          <Text dimColor> · </Text>
          <Text color={md.ponytail ? 'success' : undefined} dimColor={!md.ponytail}>
            ponytail {md.ponytail ? 'on' : 'off'}
          </Text>
        </Box>
        {pj ? <Text dimColor>{pj}</Text> : null}
        <Text> </Text>
        {cur < 0 ? <Text dimColor>Nenhum estágio ainda. Rode {rl.current === 'po' ? '/devflow:po' : rl.current === 'qa' ? '/devflow:qa' : '/devflow:devflow'}.</Text> : null}
        {rows}
        <Text> </Text>
        <Text bold>Uso</Text>
        {meterRow('Contexto', mt?.ctxPct, mt ? `${kTok(mt.ctxTokens)}/${kTok(mt.ctxWindow)}` : '')}
        {meterRow('5h      ', five?.percentUsed, untilReset(five?.resetsAt, now))}
        {meterRow('Semana  ', week?.percentUsed, untilReset(week?.resetsAt, now))}
        {spend ? meterRow('Gasto   ', spend.percentUsed, untilReset(spend.resetsAt, now)) : null}
        {mt?.usd !== undefined ? <Text dimColor>Custo da sessão: ${mt.usd.toFixed(2)}</Text> : null}
      </Box>
    )
  })
}
