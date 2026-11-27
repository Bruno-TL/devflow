import { expect, test } from 'claude-code/testing'

import { contextBlock, linkedOf, paneLabel, parseConfig, resolveProjects, type Resolution } from '../hooks/projects'
import { CFG } from './fixture'

const c = parseConfig(JSON.stringify(CFG))!
const byName = (n: string) => c.projects.find(p => p.name === n)!
const names = (r: Resolution) => (r.kind === 'active' ? r.projects.map(p => p.name) : r.kind)

test('parseConfig', async () => {
  expect(c.projects.length).toBe(4)
  expect(byName('sousales-backend').path).toBe('/h/s/d/back/SouSales_backend')
  for (const bad of ['{', '{"version":1}', '{"version":2,"projects":[]}',
    '{"version":1,"projects":[{"name":"x","path":"rel/x"}]}',
    '{"version":1,"projects":[{"name":"x","path":"/x"},{"name":"x","path":"/y"}]}',
    '{"version":1,"projects":[{"name":"x","path":"/x"}],"links":[{"from":"x","to":"y","via":"ftp","detail":""}]}'])
    expect(parseConfig(bad)).toBeNull()
  expect(parseConfig('{"version":1,"projects":[{"name":"x","path":"/x"}]}')?.links).toEqual([])
})

test('resolveProjects', async () => {
  expect(names(resolveProjects(c, '/h/s/d/front/SouSales_frontend/src/components', '/h'))).toEqual(['sousales-frontend'])
  expect(names(resolveProjects(c, '/h/s/d/back/SouSales_backend', '/h'))).toEqual(['sousales-backend'])
  expect(names(resolveProjects(c, '/h/s/d', '/h'))).toEqual(['sousales-frontend', 'sousales-backend'])
  expect(names(resolveProjects(c, '/h', '/h'))).toBe('home')
  expect(names(resolveProjects(c, '/tmp/x', '/h'))).toBe('none')
  expect(names(resolveProjects(c, '/h/Sites/Docker/src-old', '/h'))).toBe('none')
})

test('linkedOf nas duas direções, ignora projeto não registrado', async () => {
  expect(linkedOf(c, [byName('sousales-frontend')]).map(l => l.project.name)).toEqual(['sousales-backend'])
  expect(linkedOf(c, [byName('sousales-backend')]).map(l => l.project.name).sort()).toEqual(['magento', 'sousales-frontend'])
  expect(linkedOf(c, [byName('sousales-frontend'), byName('sousales-backend')]).map(l => l.project.name)).toEqual(['magento'])
})

test('contextBlock', async () => {
  const b = contextBlock(resolveProjects(c, '/h/s/d/front/SouSales_frontend', '/h'), c, '/h', n => n === 'sousales-frontend')
  expect(b).toContain('devflow: projetos ativos')
  expect(b).toContain('/h/system-design/sousales-frontend/docs/README.md')
  expect(b).toContain('sousales-backend')
  expect(b).toContain('VITE_API_URL=http://localhost:8000/api')
  expect(b).toContain('sem guias')
  const home = contextBlock({ kind: 'home' }, c, '/h', () => true)
  expect(home).toContain('pergunte ao usuário em quais projetos')
  expect(home).toContain('calculadora')
  expect(contextBlock({ kind: 'none' }, null, '/h', () => true)).toContain('/devflow:setup')
})

test('paneLabel', async () => {
  expect(paneLabel({ kind: 'active', projects: [byName('sousales-frontend'), byName('sousales-backend')] }))
    .toBe('Projetos: sousales-frontend, sousales-backend')
  expect(paneLabel({ kind: 'home' })).toBe('Projetos: a escolher')
  expect(paneLabel({ kind: 'none' })).toBe('Projeto: não registrado')
})
