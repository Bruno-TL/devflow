// Config por máquina (~/system-design/devflow.json) e quais projetos valem para a pasta da sessão.

export type Project = { name: string; path: string; stack?: string; claudeMd?: boolean }
export type Link = { from: string; to: string; via: 'docker' | 'url' | 'ngrok' | 'outro'; detail: string }
export type Mode = 'dev' | 'po' | 'qa'
export type Env = 'production' | 'staging' | 'homolog'
export type PoConfig = {
  systemDesignRepo?: string
  jira?: Record<string, { site: string; project: string }>
  branches?: Record<string, Partial<Record<Env, string>>>
}
export type Config = { version: 1; projects: Project[]; links: Link[]; mode: Mode; configured: Mode[]; po?: PoConfig }
export type Resolution = { kind: 'active'; projects: Project[] } | { kind: 'home' } | { kind: 'none' }

const VIAS = new Set(['docker', 'url', 'ngrok', 'outro'])
const MODES = new Set(['dev', 'po', 'qa'])
const isObj = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'

export function parseConfig(text: string): Config | null {
  let raw: any
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!raw || raw.version !== 1 || !Array.isArray(raw.projects)) return null
  const seen = new Set<string>()
  const projects: Project[] = []
  for (const p of raw.projects) {
    if (!p || !isStr(p.name) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.name) || seen.has(p.name)) return null
    if (!isStr(p.path) || !p.path.startsWith('/')) return null
    if (p.stack !== undefined && !isStr(p.stack)) return null
    if (p.claudeMd !== undefined && typeof p.claudeMd !== 'boolean') return null
    seen.add(p.name)
    projects.push({ ...p, path: p.path.length > 1 ? p.path.replace(/\/+$/, '') : p.path })
  }
  const links = raw.links ?? []
  if (!Array.isArray(links)) return null
  for (const l of links) {
    if (!l || !isStr(l.from) || !isStr(l.to) || !isStr(l.detail) || !VIAS.has(l.via)) return null
  }
  const mode = raw.mode ?? 'dev'
  if (!MODES.has(mode)) return null
  if (raw.po !== undefined && (!isObj(raw.po) || (raw.po.systemDesignRepo !== undefined && !isStr(raw.po.systemDesignRepo)) ||
    (raw.po.jira !== undefined && !isObj(raw.po.jira)) || (raw.po.branches !== undefined && !isObj(raw.po.branches)))) return null
  const configured = raw.configured ?? (projects.length > 0 && !raw.po ? ['dev'] : [])
  if (!Array.isArray(configured) || !configured.every(m => MODES.has(m))) return null
  return { version: 1, projects, links, mode, configured, ...(raw.po ? { po: raw.po } : {}) }
}

const inside = (dir: string, path: string) => dir === path || dir.startsWith(path + '/')

export function resolveProjects(cfg: Config, dir: string, home: string): Resolution {
  const own = cfg.projects.filter(p => inside(dir, p.path)).sort((a, b) => b.path.length - a.path.length)[0]
  if (own) return { kind: 'active', projects: [own] }
  if (dir === home) return { kind: 'home' }
  const below = cfg.projects.filter(p => p.path.startsWith(dir.replace(/\/+$/, '') + '/'))
  return below.length ? { kind: 'active', projects: below } : { kind: 'none' }
}

export function linkedOf(cfg: Config, active: Project[]): { project: Project; link: Link }[] {
  const on = new Set(active.map(p => p.name))
  const out: { project: Project; link: Link }[] = []
  for (const link of cfg.links) {
    const other = on.has(link.from) ? link.to : on.has(link.to) ? link.from : null
    const project = other && !on.has(other) ? cfg.projects.find(p => p.name === other) : undefined
    if (project && !out.some(o => o.project.name === project.name)) out.push({ project, link })
  }
  return out
}

export const guideIndex = (home: string, name: string) => `${home}/system-design/${name}/docs/README.md`

export function contextBlock(res: Resolution, cfg: Config | null, home: string, hasGuide: (name: string) => boolean): string {
  if (res.kind === 'none' || !cfg) return 'devflow: projeto não registrado; se quiser guias, rode /devflow:setup.'
  if (res.kind === 'home') {
    return [
      'devflow: sessão aberta na home. Projetos registrados: ' + cfg.projects.map(p => p.name).join(', ') + '.',
      'Antes do brainstorm, pergunte ao usuário em quais projetos vai mexer e leia o README.md dos guias deles em ~/system-design/<projeto>/docs/.',
    ].join('\n')
  }
  const guide = (p: Project) => (hasGuide(p.name) ? `guias: ${guideIndex(home, p.name)}` : 'sem guias')
  const line = (p: Project) => `- ${p.name} — ${p.path}${p.stack ? ` (${p.stack})` : ''} — ${guide(p)}`
  const linked = linkedOf(cfg, res.projects)
  return [
    'devflow: projetos ativos',
    ...res.projects.map(line),
    ...(linked.length
      ? ['Projetos ligados:', ...linked.map(({ project, link }) => `${line(project)} — ${link.from} → ${link.to} via ${link.via}: ${link.detail}`)]
      : []),
    'Leia o README.md dos guias dos projetos ativos antes do brainstorm. Nos briefs de subagentes de plano e build, passe os caminhos dos guias relevantes. Use o nome do projeto como <projeto> nos nomes de spec, plano e sdd.',
  ].join('\n')
}

export function paneLabel(res: Resolution): string {
  if (res.kind === 'active') return `Projetos: ${res.projects.map(p => p.name).join(', ')}`
  return res.kind === 'home' ? 'Projetos: a escolher' : 'Projeto: não registrado'
}
