import { expect, mock, test } from 'claude-code/testing'

import { CFG } from './fixture'
import { activityStage } from '../hooks/register'

const PANE = {
  plugin: 'devflow',
  component: 'Pane',
  requestId: 'devflow',
  props: { title: 'Devflow', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

test('skill move o diagrama e o medidor aparece', async ($, on) => {
  mock.clock(on)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('session.measure', () => ({ changed: [] }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.skill.prompt({ skill: 'superpowers:brainstorming', text: 'x' })
  await $.skill.prompt({ skill: 'superpowers:writing-plans', text: 'x' })
  await $.skill.prompt({ skill: 'caveman:caveman', text: 'x' })
  await $.session.measure({
    context: { tokens: 120000, window: 200000, percent: 60 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 23 }, { kind: 'seven_day', percentUsed: 91 }],
  })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /writing-plans/ }))?.text).toContain('writing-plans')
    expect((await ui.find({ type: 'Text', text: /✓ 1/ }))).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /caveman on/ }))).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /91%/ }))).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /120k\/200k/ }))).toBeTruthy()
    await ui.unmount()
  }
})

for (const phrase of ['use o o fluxo de desenvolvimento para criar X', 'Utilize o fluxo de desenvolvimento']) {
  test(`gatilho: ${phrase}`, async ($, on) => {
    mock.clock(on)
    on('ui.open', () => ({ value: { isPlaced: true } }))
    let seen: readonly string[] | undefined
    on('prompt.submit', (_, e) => {
      seen = e.context
      return { text: e.text }
    })
    await $.prompt.submit({ text: phrase })
    expect(seen?.some(c => c.includes('devflow:devflow'))).toBe(true)
  })
}

test('frase comum não dispara', async ($, on) => {
  mock.clock(on)
  let seen: readonly string[] | undefined
  on('prompt.submit', (_, e) => {
    seen = e.context
    return { text: e.text }
  })
  await $.prompt.submit({ text: 'explica o fluxo de pagamento' })
  expect(seen?.length ?? 0).toBe(0)
})

const check = ($: any, tool: string, input: object) => $.tool.check({ tool, input })

test('trava SSH e chaves', async ($, on) => {
  mock.clock(on)
  on('tool.check', () => ({ decision: 'allow' }))
  for (const command of [
    'ssh deploy@homolog.exemplo.com',
    'cd x && scp a.sql user@prod:/tmp',
    'rsync -avz -e ssh ./ host:/var/www',
    'cat ~/.ssh/id_rsa',
    'ssh-add ~/.ssh/staging.pem',
  ]) expect((await check($, 'Bash', { command })).decision).toBe('deny')
  expect((await check($, 'Read', { file_path: '/home/u/.ssh/id_ed25519' })).decision).toBe('deny')
  expect((await check($, 'Bash', { command: 'grep -n ssh hooks/register.tsx' })).decision).toBe('allow')
  expect((await check($, 'Bash', { command: 'git status' })).decision).toBe('allow')
})

test('trava de delete pergunta', async ($, on) => {
  mock.clock(on)
  on('tool.check', () => ({ decision: 'allow' }))
  for (const command of [
    'rm -rf build',
    'ls | xargs rm',
    'git branch -D feat',
    'docker volume rm db',
    'mysql -e "DELETE FROM orders"',
    'php artisan migrate:fresh',
  ]) expect((await check($, 'Bash', { command })).decision).toBe('ask')
  expect((await check($, 'mcp__MCP_DOCKER__delete', {})).decision).toBe('ask')
  expect((await check($, 'mcp__abc-123__slack_send_message', { text: 'oi' })).decision).toBe('ask')
  expect((await check($, 'mcp__gmail__send_email', { to: 'a@b.com' })).decision).toBe('ask')
  expect((await check($, 'mcp__gmail__create_draft', { to: 'a@b.com' })).decision).toBe('allow')
  expect((await check($, 'Bash', { command: 'npm run format' })).decision).toBe('allow')
})

test('envio barrado em projeto não liberado para conectores', async ($, on) => {
  const cfg = JSON.stringify({ ...CFG, connectors: { slack: { workspace: 'empresa' } }, destinations: { 'loja-frontend': { slack: { channel: '#loja' } } } })
  const env: any = { cwd: '/h/calculadora', text: cfg }
  machine(on, env)
  on('tool.check', () => ({ decision: 'allow' }))
  await $.skill.prompt({ skill: 'devflow:devflow', text: 'X' })
  const r = await check($, 'mcp__abc__slack_send_message', { text: 'oi' })
  expect(r.decision).toBe('deny')
  expect(r.reason).toContain('calculadora')
  expect((await check($, 'mcp__atlassian__createJiraIssue', {})).decision).toBe('deny')
  env.cwd = '/h/loja/front'
  expect((await check($, 'mcp__abc__slack_send_message', { text: 'oi' })).decision).toBe('ask')
  expect((await check($, 'mcp__atlassian__createJiraIssue', {})).decision).toBe('allow')
})

test('specs e planos só em ~/docs/superpowers', async ($, on) => {
  mock.clock(on)
  on('tool.check', () => ({ decision: 'allow' }))
  expect((await check($, 'Write', { file_path: '/repo/docs/superpowers/specs/2026-11-05-x.md' })).decision).toBe('deny')
  expect((await check($, 'Write', { file_path: '/repo/plans/2026-11-05-x.md' })).decision).toBe('deny')
  expect((await check($, 'Write', { file_path: '/home/u/docs/superpowers/plans/2026-11-05-x.md' })).decision).toBe('allow')
  expect((await check($, 'Write', { file_path: '/Users/u/docs/superpowers/specs/2026-11-05-x.md' })).decision).toBe('allow')
  expect((await check($, 'Write', { file_path: '/Users/u/repo/docs/superpowers/specs/2026-11-05-x.md' })).decision).toBe('deny')
  expect((await check($, 'Write', { file_path: '/repo/src/app.ts' })).decision).toBe('allow')
})

test('localDocs libera docs/superpowers só no projeto marcado', async ($, on) => {
  const cfg = JSON.stringify({ ...CFG, projects: CFG.projects.map(p => (p.name === 'loja-backend' ? { ...p, localDocs: true } : p)) })
  machine(on, { cwd: '/h/loja/back', text: cfg })
  on('tool.check', () => ({ decision: 'allow' }))
  await $.skill.prompt({ skill: 'devflow:devflow', text: 'X' })
  const write = async (file_path: string) => (await check($, 'Write', { file_path })).decision
  expect(await write('/h/loja/back/docs/superpowers/plans/2026-11-05-x.md')).toBe('allow')
  expect(await write('/h/loja/back/.worktrees/f/docs/superpowers/specs/2026-11-05-x.md')).toBe('allow')
  expect(await write('/h/loja/front/docs/superpowers/plans/2026-11-05-x.md')).toBe('deny')
  expect(await write('/h/loja/back/../front/docs/superpowers/plans/2026-11-05-x.md')).toBe('deny')
  expect(await write('/h/loja/back/plans/2026-11-05-x.md')).toBe('deny')
})

test('5h a 90% injeta sugestão de pausa', async ($, on) => {
  mock.clock(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('session.measure', () => ({ changed: [] }))
  on('skill.prompt', (_, e) => ({ text: e.text }))
  let seen: readonly string[] | undefined
  on('prompt.submit', (_, e) => {
    seen = e.context
    return { text: e.text }
  })
  await $.session.measure({ context: { window: 200000 }, rateLimits: [{ kind: 'five_hour', percentUsed: 92 }] })
  const r = await $.skill.prompt({ skill: 'superpowers:writing-plans', text: 'PLANO' })
  expect(r.text).toContain('pausar')
  await $.prompt.submit({ text: 'segue' })
  expect(seen?.some(c => c.includes('limite de 5h'))).toBe(true)
})

test('atividade avança a fase só para frente, com fluxo ativo', async ($, on) => {
  mock.clock(on)
  on('ui.status', () => ({ value: undefined }))
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  const stage = async () => {
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    const t = (await ui.find({ type: 'Text', text: /^▶/ }))?.text
    await ui.unmount()
    return t
  }
  const bash = (command: string) => $.tool.call({ tool: 'Bash', command } as any)

  await bash('npm run test:unit') // sem fluxo: nada
  expect(await stage()).toBeUndefined()

  await $.skill.prompt({ skill: 'superpowers:executing-plans', text: 'x' })
  await bash('docker exec f npm run test:unit -- x')
  expect(await stage()).toContain('4')
  await $.tool.call({ tool: 'Agent', description: 'Final whole-branch review', prompt: 'p' } as any)
  expect(await stage()).toContain('5')
  await bash('npm run test:unit') // não volta para TDD
  expect(await stage()).toContain('5')
  await $.skill.prompt({ skill: 'devflow:big-o', text: 'diff' })
  expect(await stage()).toContain('6')
  await $.tool.call({ tool: 'Write', file_path: '/home/u/docs/dev/p/2026-12-11-x-code-review-dev.md', content: 'c' } as any)
  expect(await stage()).toContain('7')
  await bash('git push -u origin feat && gh pr create --base homolog')
  expect(await stage()).toContain('9')
})

type Env = { cwd: string; exists?: boolean; text?: string | Error; git?: string; guides?: string[]; files?: Record<string, string> }

function machine(on: any, env: Env) {
  const calls = { toast: 0, argv: [] as string[][] }
  mock.clock(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', () => {
    calls.toast++
    return { value: undefined }
  })
  on('skill.prompt', (_: unknown, e: { text: string }) => ({ text: e.text }))
  on('env.get', () => ({ value: '/h' }))
  on('session.cwd', () => ({ value: env.cwd }))
  on('fs.exists', (_: unknown, e: { path: string }) => ({
    value: e.path === '/h/system-design/devflow.json' ? (env.exists ?? true) : (env.guides ?? []).some(g => e.path.includes(`/${g}/docs/README.md`)),
  }))
  on('fs.read', (_: unknown, e: { path: string }) => {
    if (env.files && e.path in env.files) return { value: env.files[e.path] }
    if (env.text instanceof Error) throw env.text
    return { value: env.text ?? JSON.stringify(CFG) }
  })
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    calls.argv.push([...e.argv])
    if (e.argv[0] === 'cat') return { value: { exitCode: 0, stdout: JSON.stringify(CFG), stderr: '' } }
    if (e.argv[0] === 'git' && env.git) return { value: { exitCode: 0, stdout: env.git + '\n', stderr: '' } }
    return { value: { exitCode: 128, stdout: '', stderr: 'not a git repo' } }
  })
  return calls
}

const paneText = async ($: any) => {
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const t = (await ui.find({ type: 'Text', text: /^Projet/ }))?.text
  await ui.unmount()
  return t
}

test('fluxo com projeto registrado', async ($, on) => {
  machine(on, { cwd: '/h/loja/front', guides: ['loja-frontend'] })
  const r = await $.skill.prompt({ skill: 'devflow:devflow', text: 'TAREFA' })
  expect(r.text).toContain('TAREFA')
  expect(r.text).toContain('devflow: projetos ativos')
  expect(r.text).toContain('/h/system-design/loja-frontend/docs/README.md')
  expect(await paneText($)).toBe('Projetos: loja-frontend')
})

test('sem config segue normal', async ($, on) => {
  machine(on, { cwd: '/h/loja/front', exists: false })
  const r = await $.skill.prompt({ skill: 'devflow:devflow', text: 'TAREFA' })
  expect(r.text).toContain('TAREFA')
  expect(r.text).toContain('projeto não registrado')
})

test('config inválida avisa uma vez', async ($, on) => {
  const calls = machine(on, { cwd: '/h/x', text: '{' })
  for (let i = 0; i < 2; i++) {
    const r = await $.skill.prompt({ skill: 'devflow:devflow', text: 'TAREFA' })
    expect(r.text).toContain('TAREFA')
    expect(r.text).toContain('devflow.json inválido')
  }
  expect(calls.toast).toBe(1)
})

test('fs.read recusado usa cat', async ($, on) => {
  const calls = machine(on, { cwd: '/h/loja/front', text: new Error('EACCES') })
  const r = await $.skill.prompt({ skill: 'devflow:devflow', text: 'TAREFA' })
  expect(r.text).toContain('projetos ativos')
  expect(calls.argv).toContainEqual(['cat', '/h/system-design/devflow.json'])
})

test('worktree resolve para o repo', async ($, on) => {
  machine(on, { cwd: '/h/.config/superpowers/worktrees/b/feat', git: '/h/loja/back/.git' })
  await $.skill.prompt({ skill: 'devflow:devflow', text: 'TAREFA' })
  expect(await paneText($)).toBe('Projetos: loja-backend')
})

test('travas de segredo', async ($, on) => {
  mock.clock(on)
  on('tool.check', () => ({ decision: 'allow' }))
  const A36 = 'a'.repeat(36)
  expect((await check($, 'Read', { file_path: '/p/.env' })).decision).toBe('ask')
  expect((await check($, 'Read', { file_path: '/p/.env.example' })).decision).toBe('allow')
  expect((await check($, 'Read', { file_path: '/m/app/etc/env.php' })).decision).toBe('ask')
  expect((await check($, 'Grep', { pattern: 'KEY', path: '/p/.env' })).decision).toBe('ask')
  expect((await check($, 'Grep', { pattern: 'KEY', path: '/p', glob: '.env*' })).decision).toBe('ask')
  expect((await check($, 'Edit', { file_path: '/p/.env', old_string: 'A=1', new_string: 'A=2' })).decision).toBe('ask')
  expect((await check($, 'Bash', { command: 'cat .env' })).decision).toBe('ask')
  expect((await check($, 'PowerShell', { command: 'Get-Content .env' })).decision).toBe('ask')
  expect((await check($, 'Bash', { command: 'cp .env.example .env' })).decision).toBe('allow')
  const w = await check($, 'Write', { file_path: '/p/src/config.js', content: "const password = 'Sup3rS3cret!'" })
  expect(w.decision).toBe('deny')
  expect(w.reason).toContain('parece senha/token literal em /p/src/config.js')
  expect((await check($, 'Write', { file_path: '/p/tests/Feature/LoginTest.php', content: "'password' => 'Senha@12345'" })).decision).toBe('allow')
  expect((await check($, 'Edit', { file_path: '/p/app/C.php', old_string: "'password' => 'Legacy#Pass1'", new_string: "'password' => 'Legacy#Pass1', 'x' => 1" })).decision).toBe('allow')
  expect((await check($, 'NotebookEdit', { notebook_path: '/p/n.ipynb', new_source: `k = "AKIA${'A'.repeat(16)}"` })).decision).toBe('deny')
  expect((await check($, 'Bash', { command: `curl -H "x: ghp_${A36}" u` })).decision).toBe('deny')
  expect((await check($, 'Read', { file_path: '/home/u/.ssh/id_ed25519' })).decision).toBe('deny')
})

// ---------- modos (dev/po/qa) ----------

const PO_CFG = JSON.stringify({ ...CFG, mode: 'po', configured: ['dev', 'po'] })
const stageLine = async ($: any) => {
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const t = (await ui.find({ type: 'Text', text: /^▶/ }))?.text
  await ui.unmount()
  return t
}

test('painel mostra modo e status', async ($, on) => {
  machine(on, { cwd: '/h', text: PO_CFG })
  await $.skill.prompt({ skill: 'devflow:po', text: 'X' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^Modo atual: PO$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /PO\s+▶ Ativo/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /Dev\s+Configurado/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /QA\s+Inativo$/ })).toBeTruthy()
  expect((await ui.find({ type: 'Text', text: /^▶/ }))?.text).toContain('1') // ▶ 1 = Contexto
  await ui.unmount()
})

test('config antiga = Dev ativo sem falta setup', async ($, on) => {
  machine(on, { cwd: '/h/loja/front' })
  await $.skill.prompt({ skill: 'devflow:devflow', text: 'X' })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^Dev\s/ }))?.text).toBe('Dev   ▶ Ativo')
  await ui.unmount()
})

test('modo PO redireciona devflow e skills PO movem o painel', async ($, on) => {
  machine(on, { cwd: '/h', text: PO_CFG })
  const r = await $.skill.prompt({ skill: 'devflow:devflow', text: 'TAREFA caveman' })
  expect(r.text).toContain('devflow:po')
  expect(r.text).not.toContain('caveman')
  await $.skill.prompt({ skill: 'devflow:po', text: 'X' })
  await $.skill.prompt({ skill: 'pm-execution:user-stories', text: 'x' })
  expect(await stageLine($)).toContain('3')
  await $.skill.prompt({ skill: 'superpowers:brainstorming', text: 'x' })
  expect(await stageLine($)).toContain('3')
})

test('atividade PO: pandoc → Aceite, criar issue → Jira', async ($, on) => {
  machine(on, { cwd: '/h', text: PO_CFG })
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  await $.skill.prompt({ skill: 'devflow:po', text: 'X' })
  await $.tool.call({ tool: 'Bash', command: 'npm run test' } as any)
  expect(await stageLine($)).toContain('1')
  await $.tool.call({ tool: 'Bash', command: 'pandoc a.md -o a.docx' } as any)
  expect(await stageLine($)).toContain('5')
  await $.tool.call({ tool: 'mcp__atlassian__createJiraIssue' } as any)
  expect(await stageLine($)).toContain('6')
})

test('atividade PO: createJiraIssue de conector UUID → Jira', async ($, on) => {
  machine(on, { cwd: '/h', text: PO_CFG })
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  await $.skill.prompt({ skill: 'devflow:po', text: 'X' })
  await $.tool.call({ tool: 'mcp__1a59c906-04da__createJiraIssue' } as any)
  expect(await stageLine($)).toContain('6')
})

test('atividade PO: criar item no Monday → Envio', async ($, on) => {
  machine(on, { cwd: '/h', text: PO_CFG })
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  await $.skill.prompt({ skill: 'devflow:po', text: 'X' })
  await $.tool.call({ tool: 'mcp__e9101751-f301__create_item' } as any)
  expect(await stageLine($)).toContain('6')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /Envio/ })).toBeTruthy()
  await ui.unmount()
})

test('gravar devflow.json relê o modo', async ($, on) => {
  const env: any = { cwd: '/h', text: JSON.stringify(CFG) }
  machine(on, env)
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  await $.skill.prompt({ skill: 'devflow:devflow', text: 'X' })
  env.text = PO_CFG
  await $.tool.call({ tool: 'Write', file_path: '/h/system-design/devflow.json' } as any)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^Modo atual: PO$/ })).toBeTruthy()
  await ui.unmount()
})

test('gravar devflow.json pelo Bash relê o modo', async ($, on) => {
  const env: any = { cwd: '/h', text: JSON.stringify(CFG) }
  machine(on, env)
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  await $.skill.prompt({ skill: 'devflow:devflow', text: 'X' })
  env.text = PO_CFG
  await $.tool.call({ tool: 'Bash', command: 'sed -i s/dev/po/ ~/system-design/devflow.json' } as any)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^Modo atual: PO$/ })).toBeTruthy()
  await ui.unmount()
})

test('frase do fluxo de documentação', async ($, on) => {
  mock.clock(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  let seen: readonly string[] | undefined
  on('prompt.submit', (_, e) => {
    seen = e.context
    return { text: e.text }
  })
  await $.prompt.submit({ text: 'use o fluxo de documentação para X' })
  expect(seen?.some(c => c.includes('devflow:po'))).toBe(true)
})

test('travas PO ligadas', async ($, on) => {
  machine(on, { cwd: '/h/loja/front', text: PO_CFG, files: { '/h/docs/po/loja/assinado.md': 'Status: assinado\n' } })
  on('tool.check', () => ({ decision: 'allow' }))
  await $.skill.prompt({ skill: 'devflow:po', text: 'X' })
  const d = async (tool: string, input: object) => (await check($, tool, input)).decision
  expect(await d('Write', { file_path: '/h/loja/front/src/a.js', content: 'x' })).toBe('deny')
  expect(await d('Write', { file_path: '/h/docs/po/loja/2026-12-04-x.md', content: 'x' })).toBe('allow')
  expect(await d('Bash', { command: 'git push' })).toBe('deny')
  expect(await d('Bash', { command: 'rm /h/docs/po/loja/a.md' })).toBe('ask')
  expect(await d('mcp__atlassian__editJiraIssue', {})).toBe('ask')
  expect(await d('mcp__atlassian__createJiraIssue', {})).toBe('allow')
  expect(await d('Edit', { file_path: '/h/docs/po/loja/assinado.md', old_string: 'a', new_string: 'b' })).toBe('ask')
  expect(await d('Write', { file_path: '/h/docs/po/loja/assinado.docx', content: 'x' })).toBe('ask')
  expect(await d('Write', { file_path: '/h/system-design/devflow.json', content: '{"version":1,"mode":"dev"}' })).toBe('ask')
})

test('modo dev não aplica travas PO', async ($, on) => {
  machine(on, { cwd: '/h/loja/front' })
  on('tool.check', () => ({ decision: 'allow' }))
  await $.skill.prompt({ skill: 'devflow:devflow', text: 'X' })
  expect((await check($, 'Write', { file_path: '/h/loja/front/src/a.js', content: 'x' })).decision).toBe('allow')
  expect((await check($, 'Bash', { command: 'git commit -m x' })).decision).toBe('allow')
})

test('travas PO: downgrade e assinado não passam por Edit, caminho torto nem Bash', async ($, on) => {
  const cfgPath = '/h/system-design/devflow.json'
  machine(on, { cwd: '/h/loja/front', text: PO_CFG, files: { '/h/docs/po/loja/assinado.md': 'Status: assinado\n', [cfgPath]: PO_CFG } })
  on('tool.check', () => ({ decision: 'allow' }))
  await $.skill.prompt({ skill: 'devflow:po', text: 'X' })
  const d = async (tool: string, input: object) => (await check($, tool, input)).decision
  const noMode = JSON.stringify({ version: 1, projects: [] })
  expect(await d('Write', { file_path: cfgPath, content: noMode })).toBe('ask')
  expect(await d('Write', { file_path: cfgPath, content: PO_CFG })).toBe('allow')
  expect(await d('Edit', { file_path: cfgPath, old_string: 'po"', new_string: 'dev"' })).toBe('ask')
  expect(await d('Edit', { file_path: cfgPath, old_string: '"mode":"po",', new_string: '' })).toBe('ask')
  expect(await d('Write', { file_path: '/h/system-design/./devflow.json', content: noMode })).toBe('ask')
  expect(await d('Write', { file_path: '/h/docs//po/loja/assinado.md', content: 'x' })).toBe('ask')
  expect(await d('Bash', { command: "sed -i s/po/dev/ ~/system-design/devflow.json" })).toBe('ask')
  expect(await d('Bash', { command: "echo '{}' > ~/system-design/devflow.json" })).toBe('ask')
  expect(await d('Bash', { command: 'sed -i s/a/b/ /h/docs/po/loja/assinado.md' })).toBe('ask')
  expect(await d('Bash', { command: 'pandoc /h/docs/po/loja/assinado.md -o /h/docs/po/loja/assinado.docx' })).toBe('ask')
  expect(await d('Bash', { command: 'pandoc /h/docs/po/loja/novo.md --output=/h/docs/po/loja/novo.docx' })).toBe('allow')
})

const QA_CFG = JSON.stringify({ ...CFG, mode: 'qa', configured: ['qa'], qa: {
  envs: { 'loja-frontend': { staging: 'https://staging.loja.com', production: 'https://loja.com' } }, cypress: { 'loja-frontend': '/h/loja/front/cypress' } } })

test('travas QA ligadas', async ($, on) => {
  machine(on, { cwd: '/h/loja/front', text: QA_CFG, files: { '/h/system-design/devflow.json': QA_CFG } })
  on('tool.check', () => ({ decision: 'allow' }))
  await $.skill.prompt({ skill: 'devflow:qa', text: 'Atividade: NFL-1' })
  const d = async (tool: string, input: object) => (await check($, tool, input)).decision
  expect(await d('Bash', { command: 'mysql -e "select 1"' })).toBe('deny')
  expect(await d('Bash', { command: 'curl https://loja.com' })).toBe('deny')
  expect(await d('Write', { file_path: '/h/loja/front/src/a.js', content: 'x' })).toBe('deny')
  expect(await d('Write', { file_path: '/h/docs/qa/loja/a.md', content: 'x' })).toBe('allow')
  expect(await d('mcp__claude-in-chrome__navigate', { url: 'https://loja.com' })).toBe('deny')
  expect(await d('mcp__computer-use__screenshot', {})).toBe('deny')
  expect(await d('Write', { file_path: '/h/system-design/devflow.json', content: '{"version":1,"projects":[],"mode":"dev"}' })).toBe('ask')
  expect(await d('Write', { file_path: '/h/system-design/devflow.json', content: QA_CFG })).toBe('allow')
  expect(await d('Bash', { command: "sed -i s/qa/dev/ ~/system-design/devflow.json" })).toBe('ask')
  expect(await d('Write', { file_path: '/h/loja/front/cypress/e2e/a.cy.js', content: "cy.visit('https://loja.com/x')" })).toBe('deny')
  expect(await d('Edit', { file_path: '/h/loja/front/cypress/e2e/a.cy.js', old_string: 'a', new_string: 'https://loja.com' })).toBe('deny')
  expect(await d('Write', { file_path: '/h/loja/front/cypress/e2e/a.cy.js', content: "cy.visit('/x')" })).toBe('allow')
  expect(await d('Write', { file_path: '/h/docs/qa/loja/a.md', content: 'Roteiro de Production: https://loja.com' })).toBe('allow')
  expect(await d('Bash', { command: 'pandoc /h/docs/qa/loja/a.md -o /h/docs/qa/loja/a.docx' })).toBe('allow')
  expect(await d('mcp__atlassian__addCommentToJiraIssue', { body: 'x' })).toBe('ask')
  expect(await d('mcp__atlassian__uploadAttachmentToJiraIssue', { file: '/h/docs/qa/loja/a.docx' })).toBe('allow')
  expect(await d('Bash', { command: 'npm test' })).toBe('ask')
})

test('QA sem setup: alvos desconhecidos pedem confirmação', async ($, on) => {
  machine(on, { cwd: '/h/loja/front', text: JSON.stringify({ ...CFG, mode: 'qa' }) })
  on('tool.check', () => ({ decision: 'allow' }))
  await $.skill.prompt({ skill: 'devflow:qa', text: 'Atividade: NFL-1' })
  expect((await check($, 'WebFetch', { url: 'https://x.com' })).decision).toBe('ask')
  expect((await check($, 'Bash', { command: 'npx cypress run' })).decision).toBe('ask')
  expect((await check($, 'Write', { file_path: '/h/loja/front/a.js', content: 'x' })).decision).toBe('deny')
})

test('aba do Chrome em Production trava ações até navegar para staging', async ($, on) => {
  machine(on, { cwd: '/h', text: QA_CFG })
  on('tool.check', () => ({ decision: 'allow' }))
  let page = 'Tab url: https://loja.com/orcamento'
  on('tool.call', () => ({ result: {}, text: page }))
  await $.skill.prompt({ skill: 'devflow:qa', text: 'Atividade: NFL-1' })
  const d = async (tool: string, input: object) => (await check($, tool, input)).decision
  // página de staging que só cita o domínio de Production não trava
  await $.tool.call({ tool: 'mcp__claude-in-chrome__get_page_text' } as any)
  await $.tool.call({ tool: 'mcp__claude-in-chrome__read_page' } as any)
  expect(await d('mcp__claude-in-chrome__computer', { action: 'left_click' })).toBe('allow')
  await $.tool.call({ tool: 'mcp__claude-in-chrome__tabs_context_mcp' } as any)
  expect(await d('mcp__claude-in-chrome__computer', { action: 'left_click' })).toBe('deny')
  expect(await d('mcp__claude-in-chrome__tabs_close_mcp', { tabId: 1 })).toBe('allow')
  expect(await d('mcp__claude-in-chrome__tabs_create_mcp', { url: 'https://loja.com' })).toBe('deny')
  page = 'ok'
  await $.tool.call({ tool: 'mcp__claude-in-chrome__navigate', url: 'https://staging.loja.com' } as any)
  expect(await d('mcp__claude-in-chrome__computer', { action: 'left_click' })).toBe('allow')
})

test('QA: devflow.json com alvos do QA alterados pede confirmação', async ($, on) => {
  const cfgPath = '/h/system-design/devflow.json'
  machine(on, { cwd: '/h/loja/front', text: QA_CFG, files: { [cfgPath]: QA_CFG } })
  on('tool.check', () => ({ decision: 'allow' }))
  await $.skill.prompt({ skill: 'devflow:qa', text: 'Atividade: NFL-1' })
  const d = async (tool: string, input: object) => (await check($, tool, input)).decision
  const semProd = JSON.stringify({ ...JSON.parse(QA_CFG), qa: { envs: { 'loja-frontend': { staging: 'https://staging.loja.com' } } } })
  expect(await d('Write', { file_path: cfgPath, content: QA_CFG })).toBe('allow')
  expect(await d('Write', { file_path: cfgPath, content: semProd })).toBe('ask')
  expect(await d('Edit', { file_path: cfgPath, old_string: '"production":"https://loja.com"', new_string: '"production":"https://www2.loja.com"' })).toBe('ask')
  expect(await d('mcp__MCP_DOCKER__fetch', { url: 'https://loja.com' })).toBe('deny')
})

test('modo QA redireciona devflow e atividade move o painel', async ($, on) => {
  machine(on, { cwd: '/h', text: QA_CFG })
  on('tool.check', () => ({ decision: 'allow' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  expect((await $.skill.prompt({ skill: 'devflow:devflow', text: 'X' })).text).toContain('devflow:qa')
  await $.skill.prompt({ skill: 'devflow:qa', text: 'Atividade: NFL-1' })
  expect(await stageLine($)).toContain('1')
  await $.tool.call({ tool: 'Bash', command: 'npx cypress run --config baseUrl=https://staging.loja.com' } as any)
  expect(await stageLine($)).toContain('3')
  await $.tool.call({ tool: 'mcp__atlassian__uploadAttachment' } as any)
  expect(await stageLine($)).toContain('6')
  await $.skill.prompt({ skill: 'devflow:qa', text: 'Atividade: producao NFL-1' })
  expect(await stageLine($)).toContain('7')
})

test('QA: atividade acende plano, execução, documento e entrega; leitura de anexo não entrega', async ($, on) => {
  machine(on, { cwd: '/h', text: QA_CFG })
  on('tool.check', () => ({ decision: 'allow' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  const doc = '/h/docs/qa/loja/2026-12-04-NFL-1-ciclo1.md'
  await $.skill.prompt({ skill: 'devflow:qa', text: 'Atividade: NFL-1' })
  await $.tool.call({ tool: 'mcp__atlassian__getJiraIssueAttachment' } as any)
  expect(await stageLine($)).toContain('1')
  await $.tool.call({ tool: 'Write', file_path: '/h/docs/qa/loja/notas.md', content: 'x' } as any)
  expect(await stageLine($)).toContain('1')
  await $.tool.call({ tool: 'Write', file_path: doc, content: '- Status: ciclo 1 em andamento' } as any)
  expect(await stageLine($)).toContain('2')
  await $.tool.call({ tool: 'mcp__claude-in-chrome__navigate', url: 'https://staging.loja.com' } as any)
  expect(await stageLine($)).toContain('3')
  await $.tool.call({ tool: 'Edit', file_path: doc, old_string: 'Status: ciclo 1 em andamento', new_string: 'Status: ciclo 1 aprovado' } as any)
  expect(await stageLine($)).toContain('5')
  await $.tool.call({ tool: 'mcp__atlassian__getJiraIssueAttachment' } as any)
  await $.tool.call({ tool: 'mcp__atlassian__downloadAttachment' } as any)
  expect(await stageLine($)).toContain('5')
  expect(await stageLine($)).toContain('5')
  await $.tool.call({ tool: 'mcp__atlassian__uploadAttachmentToJiraIssue' } as any)
  expect(await stageLine($)).toContain('6')
})

test('envio aprovado (Slack, Gmail, update do Monday) move PO para Envio e QA para Entrega', () => {
  for (const tool of ['mcp__abc-123__slack_send_message', 'mcp__gmail__send_email', 'mcp__e9101751__create_update']) {
    expect(activityStage('po', { tool })?.[0]).toBe('jira')
    expect(activityStage('qa', { tool }, 'documento')?.[0]).toBe('entrega')
    expect(activityStage('qa', { tool }, 'execucao')).toBeNull()
    expect(activityStage('dev', { tool })).toBeNull()
  }
  expect(activityStage('qa', { tool: 'mcp__gmail__create_draft' }, 'documento')).toBeNull()
})

test('QA: npm test acende execução', async ($, on) => {
  machine(on, { cwd: '/h', text: QA_CFG })
  on('tool.check', () => ({ decision: 'allow' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  await $.skill.prompt({ skill: 'devflow:qa', text: 'Atividade: NFL-1' })
  await $.tool.call({ tool: 'Bash', command: 'npm test -- --config baseUrl=https://staging.loja.com' } as any)
  expect(await stageLine($)).toContain('3')
})

test('frase do fluxo de testes', async ($, on) => {
  mock.clock(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  let seen: readonly string[] | undefined
  on('prompt.submit', (_, e) => { seen = e.context; return { text: e.text } })
  await $.prompt.submit({ text: 'use o fluxo de testes para NFL-1' })
  expect(seen?.some(c => c.includes('devflow:qa'))).toBe(true)
})
