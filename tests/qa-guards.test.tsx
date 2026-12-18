import { expect, test } from 'claude-code/testing'
import { hitsProd, isTestRun, qaBash, qaMcp, qaTool, qaWrite } from '../hooks/qa-guards'
import { parseConfig, qaTargets } from '../hooks/projects'

const T = { prodHosts: ['loja.com'], safeHosts: ['staging.loja.com', 'homolog.loja.com'], testRoots: ['/h/loja/front/cypress'] }
const NONE = { prodHosts: [], safeHosts: [], testRoots: [] }
const D = (c: string, t = T, cwd = '/h') => qaBash(c, cwd, '/h', ['/h/loja/front'], t)?.decision

test('hitsProd', () => {
  for (const s of ['curl https://loja.com/x', 'HTTPS://LOJA.COM:443/x', 'open "loja.com"', 'x loja.com'])
    expect(hitsProd(s, T.prodHosts)).toBe(true)
  for (const s of ['https://staging.loja.com/x', 'https://loja.com.br', 'minhaloja.com', 'api-loja.com'])
    expect(hitsProd(s, T.prodHosts)).toBe(false)
  expect(hitsProd('curl https://x.com', [''])).toBe(false)
  for (const s of ['curl https://loja.com?x=1', 'baseUrl=https://loja.com,video=false', 'curl https://loja.com>o.html',
    'curl https://loja.com;echo', 'https://loja.com#/a', 'https://loja.com&x', JSON.stringify({ text: 'loja.com\n' }), 'https://www.loja.com/x'])
    expect(hitsProd(s, T.prodHosts)).toBe(true)
  for (const s of ['https://loja.com-x.io', 'https://www.staging.loja.com', 'https://loja.com.br?x'])
    expect(hitsProd(s, T.prodHosts)).toBe(false)
})

test('qaBash Production e banco', () => {
  for (const c of ['curl https://loja.com/api', 'npx cypress run --config baseUrl=https://loja.com']) expect(D(c)).toBe('deny')
  for (const c of ['mysql -h staging -e "select 1"', 'docker compose exec db mysql -uroot', "bash -c 'psql -c \"select 1\"'",
    'mongosh x', 'redis-cli get k', 'sqlite3 a.db', 'mysqldump x', 'php artisan tinker', 'php artisan db:seed',
    'php artisan migrate', 'bin/magento setup:upgrade', 'bin/magento db:status',
    'n98-magerun2 db:query "select 1"', 'magerun2 db:dump', 'mysqladmin status', 'mysqlimport x', 'mongodump', 'mongorestore x',
    'mongoexport x', 'mongoimport x', 'pg_restore x', 'pg_dumpall', 'mycli x', 'pgcli x', 'mysql<dump.sql', 'mysqldump x>a.sql',
    'npx cypress run --config baseUrl=https://loja.com,video=false', 'curl https://www.loja.com/x'])
    expect(D(c)).toBe('deny')
  expect(qaBash('mysql x', '/h', '/h', [], T)?.reason.startsWith('devflow (QA): ')).toBe(true)
})

test('qaBash Cypress/newman', () => {
  expect(D('npx cypress run --config baseUrl=https://staging.loja.com', T, '/h/loja/front/cypress')).toBeUndefined()
  expect(D('CYPRESS_BASE_URL=https://homolog.loja.com npx cypress run', T, '/h/loja/front/cypress')).toBeUndefined()
  expect(D('npx newman run c.json -e envs/staging.json')).toBeUndefined()
  expect(D('npx cypress run', T, '/h/loja/front/cypress')).toBe('ask')
  expect(D('npx newman run c.json')).toBe('ask')
  expect(D('npx cypress run --config baseUrl=https://staging.loja.com', NONE)).toBe('ask')
  for (const c of ['npm run cy:run', 'yarn test:e2e', 'pnpm run e2e', 'npx cypress@13 run', 'npm run newman:api'])
    expect(D(c, T, '/h/loja/front/cypress')).toBe('ask')
  expect(D('npm run cy:run -- --config baseUrl=https://staging.loja.com', T, '/h/loja/front/cypress')).toBeUndefined()
  expect(D('npx cypress@13 run --config baseUrl=https://homolog.loja.com', T, '/h/loja/front/cypress')).toBeUndefined()
  expect(D('npm run newman:api -- -e envs/homolog.json')).toBeUndefined()
  expect(D('npm run cy:run -- --config baseUrl=https://staging.loja.com', NONE, '/h/loja/front/cypress')).toBe('ask')
  expect(D('npm run build', T, '/h/loja/front/cypress')).toBeUndefined()
  for (const c of ['npm test', 'npm t', 'npm run test', 'yarn test', 'pnpm test', 'bun test', 'cd /h/loja/front && npm test'])
    expect(D(c, T, '/h/loja/front')).toBe('ask')
  expect(D('npm test -- --config baseUrl=https://staging.loja.com', T, '/h/loja/front')).toBeUndefined()
  expect(D('npm test -- --config baseUrl=https://staging.loja.com', NONE, '/h/loja/front')).toBe('ask')
  for (const c of ['npm run testing', 'npm run lint', 'npm tests']) expect(isTestRun(c)).toBe(false)
  for (const c of ['npx cypress run', 'npx newman run c.json', 'npm run cy:run', 'npm t']) expect(isTestRun(c)).toBe(true)
})

test('Production com www: host sem www pega as duas formas', () => {
  const t = qaTargets(parseConfig(JSON.stringify({ version: 1, projects: [], qa: { envs: { x: { production: 'https://www.loja.com.br' } } } })))
  expect(t.prodHosts).toEqual(['loja.com.br'])
  for (const s of ['https://loja.com.br/x', 'https://www.loja.com.br/x']) expect(hitsProd(s, t.prodHosts)).toBe(true)
  expect(qaBash('curl https://loja.com.br', '/h', '/h', [], t)?.decision).toBe('deny')
})

test('qaBash código e dependências', () => {
  expect(D('echo x > /h/loja/front/a.js')).toBe('deny')
  expect(D('echo x > /h/loja/front/cypress/e2e/a.cy.js')).toBeUndefined()
  expect(D('npm install', T, '/h/loja/front/cypress')).toBe('ask')
  expect(D('npm install', T, '/h/loja/front')).toBe('deny')
  expect(D('git commit -m x', T, '/h/loja/front/cypress')).toBe('deny')
  expect(D('git push')).toBe('deny')
  expect(D('echo x > /h/loja/front/a.js', { ...T, testRoots: [''] })).toBe('deny')
})

test('qaWrite', () => {
  for (const ok of ['/h/docs/qa/loja/2026-12-04-NFL-1-ciclo1.md', '/h/loja/front/cypress/e2e/a.cy.js', '/h/system-design/devflow.json', '/tmp/x'])
    expect(qaWrite(ok, '/h', T)).toBeNull()
  for (const no of ['/h/loja/front/src/a.js', '/h/system-design/loja/docs/README.md', '/h/loja/front/cypress/../src/a.js'])
    expect(qaWrite(no, '/h', T)?.decision).toBe('deny')
  expect(qaWrite('/h/loja/front/a.js', '/h', { ...T, testRoots: [''] })?.decision).toBe('deny')
  // URL de Production em arquivo de teste: deny; no documento do QA (roteiro de Production) é livre
  expect(qaWrite('/h/loja/front/cypress/e2e/a.cy.js', '/h', T, "cy.visit('https://loja.com/orcamento')")?.decision).toBe('deny')
  expect(qaWrite('/h/loja/front/cypress/e2e/a.cy.js', '/h', T, "cy.visit('https://www.loja.com')")?.reason.startsWith('devflow (QA): ')).toBe(true)
  expect(qaWrite('/h/loja/front/cypress/e2e/a.cy.js', '/h', T, "cy.visit('/orcamento')")).toBeNull()
  expect(qaWrite('/h/docs/qa/loja/x.md', '/h', T, 'Roteiro: https://loja.com')).toBeNull()
})

test('qaTool e qaMcp', () => {
  expect(qaTool('WebFetch', { url: 'https://loja.com/x' }, T)?.decision).toBe('deny')
  expect(qaTool('mcp__claude-in-chrome__navigate', { url: 'https://LOJA.com' }, T)?.decision).toBe('deny')
  expect(qaTool('mcp__claude-in-chrome__navigate', { url: 'https://staging.loja.com' }, T)).toBeNull()
  expect(qaTool('WebFetch', { url: 'https://staging.loja.com' }, NONE)?.decision).toBe('ask')
  expect(qaTool('Read', { file_path: '/h/docs/qa/a.md' }, T)).toBeNull()
  expect(qaTool('mcp__claude-in-chrome__navigate', { url: 'https://loja.com#/a' }, T)?.decision).toBe('deny')
  expect(qaTool('mcp__claude-in-chrome__navigate', { url: 'https://loja.com?x=1' }, T)?.decision).toBe('deny')
  expect(qaTool('mcp__claude-in-chrome__computer', { action: 'type', text: 'loja.com\n' }, T)?.decision).toBe('deny')
  expect(qaTool('mcp__MCP_DOCKER__fetch', { url: 'https://loja.com' }, T)?.decision).toBe('deny')
  expect(qaTool('mcp__abc__browser_navigate', { url: 'https://www.loja.com/x' }, T)?.decision).toBe('deny')
  expect(qaTool('mcp__atlassian__addCommentToJiraIssue', { body: 'roteiro https://loja.com' }, T)).toBeNull()
  expect(qaTool('mcp__abc__editJiraIssue', { body: 'https://loja.com' }, T)).toBeNull()
  for (const t of ['mcp__abc__slack_send_message', 'mcp__gmail__send_email', 'mcp__e9101751__create_update', 'mcp__e9101751__create_item'])
    expect(qaTool(t, { text: 'Validado em https://loja.com' }, T)).toBeNull()
  expect(qaTool('mcp__MCP_DOCKER__fetch', { url: 'https://loja.com' }, NONE)).toBeNull()
  for (const t of ['mcp__supabase__list_tables', 'mcp__neon__run_sql', 'mcp__abc123__apply_migration', 'mcp__x__describe_table'])
    expect(qaMcp(t)?.decision).toBe('deny')
  for (const t of ['mcp__computer-use__left_click', 'mcp__MCP_DOCKER__mysql_query', 'mcp__postgres__query', 'mcp__x__execute_sql', 'mcp__redis__get'])
    expect(qaMcp(t)?.decision).toBe('deny')
  for (const t of ['mcp__mssql__run', 'mcp__cloudsql__x', 'mcp__MySQL_prod__list']) expect(qaMcp(t)?.decision).toBe('deny')
  for (const t of ['mcp__1a59c906-04da-521d-bda7-7f71b9f9e01c__read', 'mcp__graphql__run', 'mcp__claude-in-chrome__navigate'])
    expect(qaMcp(t)).toBeNull()
  expect(qaMcp('mcp__atlassian__editJiraIssue')?.decision).toBe('ask')
  expect(qaMcp('mcp__atlassian__createJiraIssue')).toBeNull()
  expect(qaMcp('mcp__e9101751__update_items')?.decision).toBe('ask')
  expect(qaMcp('mcp__atlassian__searchJiraIssuesUsingJql')).toBeNull()
  expect(qaMcp('mcp__github__create_pull_request')?.decision).toBe('deny')
})
