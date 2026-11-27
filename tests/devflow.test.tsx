import { expect, mock, test } from 'claude-code/testing'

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
  expect((await check($, 'Bash', { command: 'npm run format' })).decision).toBe('allow')
})

test('specs e planos só em ~/docs/superpowers', async ($, on) => {
  mock.clock(on)
  on('tool.check', () => ({ decision: 'allow' }))
  expect((await check($, 'Write', { file_path: '/repo/docs/superpowers/specs/2026-11-05-x.md' })).decision).toBe('deny')
  expect((await check($, 'Write', { file_path: '/repo/plans/2026-11-05-x.md' })).decision).toBe('deny')
  expect((await check($, 'Write', { file_path: '/home/u/docs/superpowers/plans/2026-11-05-x.md' })).decision).toBe('allow')
  expect((await check($, 'Write', { file_path: '/repo/src/app.ts' })).decision).toBe('allow')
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
  await bash('git push -u origin feat && gh pr create --base homolog')
  expect(await stage()).toContain('7')
})
