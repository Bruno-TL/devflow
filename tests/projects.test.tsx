import { expect, test } from 'claude-code/testing'

import { contextBlock, linkedOf, paneLabel, parseConfig, resolveProjects, type Resolution } from '../hooks/projects'
import { CFG } from './fixture'

const c = parseConfig(JSON.stringify(CFG))!
const byName = (n: string) => c.projects.find(p => p.name === n)!
const names = (r: Resolution) => (r.kind === 'active' ? r.projects.map(p => p.name) : r.kind)

test('parseConfig', async () => {
  expect(c.projects.length).toBe(4)
  expect(byName('loja-backend').path).toBe('/h/loja/back')
  for (const bad of ['{', '{"version":1}', '{"version":2,"projects":[]}',
    '{"version":1,"projects":[{"name":"x","path":"rel/x"}]}',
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
