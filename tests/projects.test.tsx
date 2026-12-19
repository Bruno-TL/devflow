import { expect, test } from 'claude-code/testing'

import { contextBlock, linkedOf, paneLabel, parseConfig, qaTargets, resolveProjects, type Resolution } from '../hooks/projects'
import { CFG } from './fixture'

const c = parseConfig(JSON.stringify(CFG))!
const byName = (n: string) => c.projects.find(p => p.name === n)!
const names = (r: Resolution) => (r.kind === 'active' ? r.projects.map(p => p.name) : r.kind)

test('parseConfig', async () => {
  expect(c.projects.length).toBe(4)
  expect(byName('loja-backend').path).toBe('/h/loja/back')
  for (const bad of ['{', '{"version":1}', '{"version":2,"projects":[]}',
    '{"version":1,"projects":[{"name":"x","path":"rel/x"}]}',
    '{"version":1,"projects":[{"name":"x","path":"/x","localDocs":"sim"}]}',
    '{"version":1,"projects":[{"name":"x","path":"/x"},{"name":"x","path":"/y"}]}',
    '{"version":1,"projects":[{"name":"x","path":"/x"}],"links":[{"from":"x","to":"y","via":"ftp","detail":""}]}'])
    expect(parseConfig(bad)).toBeNull()
  expect(parseConfig('{"version":1,"projects":[{"name":"x","path":"/x"}]}')?.links).toEqual([])
})

test('resolveProjects', async () => {
  expect(names(resolveProjects(c, '/h/loja/front/src/components', '/h'))).toEqual(['loja-frontend'])
  expect(names(resolveProjects(c, '/h/loja/back', '/h'))).toEqual(['loja-backend'])
  expect(names(resolveProjects(c, '/h/loja', '/h'))).toEqual(['loja-frontend', 'loja-backend'])
  expect(names(resolveProjects(c, '/h', '/h'))).toBe('home')
  expect(names(resolveProjects(c, '/tmp/x', '/h'))).toBe('none')
  expect(names(resolveProjects(c, '/h/ecommerce/src-old', '/h'))).toBe('none')
})

test('linkedOf nas duas direções, ignora projeto não registrado', async () => {
  expect(linkedOf(c, [byName('loja-frontend')]).map(l => l.project.name)).toEqual(['loja-backend'])
  expect(linkedOf(c, [byName('loja-backend')]).map(l => l.project.name).sort()).toEqual(['ecommerce', 'loja-frontend'])
  expect(linkedOf(c, [byName('loja-frontend'), byName('loja-backend')]).map(l => l.project.name)).toEqual(['ecommerce'])
})

test('contextBlock', async () => {
  const b = contextBlock(resolveProjects(c, '/h/loja/front', '/h'), c, '/h', n => n === 'loja-frontend')
  expect(b).toContain('devflow: projetos ativos')
  expect(b).toContain('/h/system-design/loja-frontend/docs/README.md')
  expect(b).toContain('loja-backend')
  expect(b).toContain('VITE_API_URL=http://localhost:8000/api')
  expect(b).toContain('sem guias')
  const home = contextBlock({ kind: 'home' }, c, '/h', () => true)
  expect(home).toContain('pergunte ao usuário em quais projetos')
  expect(home).toContain('calculadora')
  expect(contextBlock({ kind: 'none' }, null, '/h', () => true)).toContain('/devflow:setup')
})

test('paneLabel', async () => {
  expect(paneLabel({ kind: 'active', projects: [byName('loja-frontend'), byName('loja-backend')] }))
    .toBe('Projetos: loja-frontend, loja-backend')
  expect(paneLabel({ kind: 'home' })).toBe('Projetos: a escolher')
  expect(paneLabel({ kind: 'none' })).toBe('Projeto: não registrado')
})

test('parseConfig modo e po', async () => {
  const base = { version: 1, projects: [{ name: 'x', path: '/x' }] }
  expect(parseConfig(JSON.stringify(base))!.mode).toBe('dev')
  expect(parseConfig(JSON.stringify(base))!.configured).toEqual(['dev'])
  expect(parseConfig('{"version":1,"projects":[]}')!.configured).toEqual([])
  const po = { ...base, mode: 'po', configured: ['dev', 'po'], po: { systemDesignRepo: 'git@github.com:e/sd.git', branches: { x: { production: 'main' } } } }
  const p = parseConfig(JSON.stringify(po))!
  expect(p.mode).toBe('po'); expect(p.configured).toEqual(['dev', 'po']); expect(p.po?.branches?.x?.production).toBe('main')
  expect(parseConfig(JSON.stringify({ ...base, po: {} }))!.configured).toEqual([])
  for (const bad of [{ ...base, mode: 'pm' }, { ...base, configured: ['xx'] }, { ...base, configured: 'dev' }, { ...base, po: 'x' }, { ...base, po: { systemDesignRepo: 1 } }])
    expect(parseConfig(JSON.stringify(bad))).toBeNull()
})

test('parseConfig qa', async () => {
  const base = { version: 1, projects: [{ name: 'x', path: '/x' }] }
  const qa = { ...base, mode: 'qa', configured: ['qa'], qa: {
    envs: { x: { staging: 'https://staging.loja.com', homolog: 'http://homolog.loja.com:8080', production: 'https://LOJA.com/' } },
    cypress: { x: '/h/x/cypress/' }, postman: { x: '/h/pm' } } }
  expect(parseConfig(JSON.stringify(qa))!.qa?.cypress?.x).toBe('/h/x/cypress/')
  expect(parseConfig(JSON.stringify({ ...base, qa: {} }))!.configured).toEqual([])
  for (const bad of [{ ...base, qa: 'x' }, { ...base, qa: { envs: { x: { production: 'loja.com' } } } },
    { ...base, qa: { cypress: { x: 'rel/path' } } }, { ...base, qa: { envs: { x: { prod: 'https://a' } } } }])
    expect(parseConfig(JSON.stringify(bad))).toBeNull()
})

test('qaTargets', async () => {
  const cfg = parseConfig(JSON.stringify({ version: 1, projects: [], qa: {
    envs: { x: { staging: 'https://staging.loja.com', homolog: 'http://homolog.loja.com:8080', production: 'https://LOJA.com/' } },
    cypress: { x: '/h/x/cypress/' }, postman: { x: '/h/pm' } } }))
  expect(qaTargets(cfg)).toEqual({ prodHosts: ['loja.com'], safeHosts: ['staging.loja.com', 'homolog.loja.com'], testRoots: ['/h/x/cypress', '/h/pm'] })
  expect(qaTargets(null)).toEqual({ prodHosts: [], safeHosts: [], testRoots: [] })
  const withConn = parseConfig(JSON.stringify({ version: 1, projects: [], qa: { envs: { x: { production: 'https://loja.com' } } },
    connectors: { gmail: { account: 'a@empresa.com' }, slack: { workspace: 'empresa' } },
    destinations: { x: { slack: { channel: '#x' }, gmail: { to: ['qa@empresa.com'] } } },
    contacts: [{ name: 'Ana', email: 'ana@empresa.com' }] }))
  expect(withConn).not.toBeNull()
  expect(qaTargets(withConn).prodHosts).toEqual(['loja.com'])
  const www = parseConfig(JSON.stringify({ version: 1, projects: [], qa: { envs: { x: { production: 'https://WWW.loja.com.br', staging: 'https://www.staging.loja.com.br' } } } }))
  expect(qaTargets(www)).toEqual({ prodHosts: ['loja.com.br'], safeHosts: ['www.staging.loja.com.br'], testRoots: [] })
})
