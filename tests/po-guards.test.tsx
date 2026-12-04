import { expect, test } from 'claude-code/testing'

import { downgrade, isSigned, poBash, poMcp, poWrite } from '../hooks/po-guards'

const P = ['/h/loja/front', '/h/loja/back']
const D = (c: string, cwd = '/h/loja/front') => poBash(c, cwd, '/h', P)?.decision

test('poWrite', () => {
  for (const ok of ['/h/docs/po/loja/2026-12-04-x.md', '/h/system-design/devflow.json', '/h/system-design/.git/info/exclude', '/h/.claude/projects/-h/memory/a.md', '/tmp/claude-1000/x/s.md'])
    expect(poWrite(ok, '/h')).toBeNull()
  for (const no of ['/h/loja/front/src/a.js', '/h/system-design/loja/docs/README.md', '/h/outro/x.txt', '/h/docs/po/../../loja/a.md'])
    expect(poWrite(no, '/h')?.decision).toBe('deny')
  expect(poWrite('/h/outro/x.txt', '/h')?.reason.startsWith('devflow (PO): ')).toBe(true)
})

test('poBash altera código', () => {
  for (const c of ['echo x > src/a.js', 'echo x >> /h/loja/back/b.php', 'cat a | tee /h/loja/back/c', "sed -i 's/a/b/' src/a.js",
    "perl -pi -e 's/a/b/' x.php", 'cp /tmp/a.js src/a.js', 'mv a.js b.js', 'echo x > /h/system-design/loja/docs/README.md',
    'patch -p1 < /tmp/x.diff', 'git commit -m x', 'git apply x.diff', 'git stash', 'git checkout -- src/a.js',
    'git merge origin/main', 'git pull', 'npm install', 'npm i lodash', 'composer require x/y', 'pip install x'])
    expect(D(c)).toBe('deny')
  expect(D("cd /h/loja/back && sed -i 's/a/b/' x.php", '/h')).toBe('deny')
  for (const c of ['grep -rn desconto src > /tmp/out.txt', 'ls 2>/dev/null', 'git fetch --depth 1 origin main', 'git switch main',
    'git checkout main', 'git merge --ff-only origin/main', 'git pull --ff-only', 'git log --oneline -3',
    'git clone --depth 1 --no-single-branch git@github.com:e/x.git /h/projetos/x', 'pandoc /h/docs/po/x/a.md -o /h/docs/po/x/a.docx',
    'cp /h/docs/po/x/a.docx /tmp/'])
    expect(D(c)).toBeUndefined()
  expect(D("sed -i 's/a/b/' /tmp/x", '/h')).toBeUndefined()
})

test('poBash bordas do parser', () => {
  expect(D('grep -rn x src 2>&1 | head')).toBeUndefined()
  expect(D('echo "a > b" && ls >/dev/null')).toBeUndefined()
  expect(D("sed -i 's/a/b/' /tmp/x")).toBeUndefined()
  expect(D('echo x &> src/a.js')).toBe('deny')
  expect(D('echo x >"src/a.js"')).toBe('deny')
  expect(D("bash -c 'echo x > src/a.js'")).toBe('deny')
  expect(D('(cd /h/loja/back && touch x)', '/h')).toBe('deny')
  expect(D('git -C /h/loja/back commit -m x', '/h')).toBe('deny')
  expect(D('echo x > ~/loja/front/a', '/tmp')).toBe('deny')
})

test('poBash limite de diretório e barra final', () => {
  const T = ['/h/loja/front/', '/h/loja/back/']
  expect(poBash('echo x > /h/loja/front2/a', '/h', '/h', T)).toBeNull()
  expect(poBash('echo x > /h/loja/back/a', '/h', '/h', T)?.decision).toBe('deny')
  expect(poBash('echo x > $HOME/loja/back/a', '/tmp', '/h', T)?.decision).toBe('deny')
})

test('poBash github', () => {
  for (const c of ['git push origin main', 'git push', 'git remote set-url origin x', 'git remote add up x', 'gh pr create -t x', 'gh pr merge 1',
    'gh issue comment 1 -b x', 'gh api -X POST repos/a/b/issues', 'gh api repos/a/b/issues -f title=x', 'gh repo fork', 'gh release create v1'])
    expect(D(c, '/h')).toBe('deny')
  for (const c of ['gh pr review 12 --approve', 'gh pr review 12 --comment -b ok', 'gh workflow run deploy.yml', 'gh repo sync',
    'gh release upload v1 a.zip', 'gh label create x', 'gh api repos/a/b/issues --input /tmp/body.json', 'gh api --method=POST repos/a/b/issues'])
    expect(D(c, '/h')).toBe('deny')
  for (const c of ['gh pr list', 'gh pr diff 1', 'gh pr checks 1', 'gh auth status', 'gh search repos x']) expect(D(c, '/h')).toBeUndefined()
  for (const c of ['gh pr view 1', 'gh api repos/a/b', 'gh repo view', 'git remote -v']) expect(D(c, '/h')).toBeUndefined()
})

test('poMcp', () => {
  expect(poMcp('mcp__github__create_pull_request')?.decision).toBe('deny')
  expect(poMcp('mcp__github__push_files')?.decision).toBe('deny')
  expect(poMcp('mcp__github__get_file_contents')).toBeNull()
  for (const t of ['mcp__atlassian__editJiraIssue', 'mcp__atlassian__transitionJiraIssue', 'mcp__claude_ai_Atlassian__updateConfluencePage', 'mcp__atlassian__deleteIssue'])
    expect(poMcp(t)?.decision).toBe('ask')
  expect(poMcp('mcp__atlassian__createJiraIssue')).toBeNull()
  for (const t of ['mcp__MCP_DOCKER__create_pull_request', 'mcp__MCP_DOCKER__push_files', 'mcp__MCP_DOCKER__create_or_update_file', 'mcp__MCP_DOCKER__fork_repository'])
    expect(poMcp(t)?.decision).toBe('deny')
  for (const t of ['mcp__1a59c906-04da__editJiraIssue', 'mcp__MCP_DOCKER__jira_update_issue', 'mcp__MCP_DOCKER__jira_transition_issue', 'mcp__abc-123__updateConfluencePage'])
    expect(poMcp(t)?.decision).toBe('ask')
  for (const t of ['mcp__1a59c906-04da__createJiraIssue', 'mcp__MCP_DOCKER__jira_create_issue', 'mcp__MCP_DOCKER__jira_get_issue', 'mcp__MCP_DOCKER__jira_get_link_types', 'mcp__MCP_DOCKER__get_file_contents'])
    expect(poMcp(t)).toBeNull()
  expect(poMcp('mcp__atlassian__getVisibleJiraProjects')).toBeNull()
  for (const t of ['mcp__atlassian__executeWrite', 'mcp__atlassian__executeDestructive', 'mcp__abc-123__executeWrite', 'mcp__MCP_DOCKER__executeDestructive',
    'mcp__atlassian__deleteJiraIssue', 'mcp__atlassian__deleteJiraComment', 'mcp__atlassian__deleteJiraIssueAttachment', 'mcp__atlassian__addOrEditJiraIssueComment',
    'mcp__plugin_x_atlassian__editJiraIssue'])
    expect(poMcp(t)?.decision).toBe('ask')
  for (const t of ['mcp__atlassian__uploadAttachmentToJiraIssue', 'mcp__atlassian__createJiraIssue', 'mcp__atlassian__executeRead'])
    expect(poMcp(t)).toBeNull()
})

test('isSigned e downgrade', () => {
  expect(isSigned('# Doc\n\nStatus: assinado\n')).toBe(true)
  expect(isSigned('Status: rascunho')).toBe(false)
  expect(isSigned('- Status: assinado')).toBe(true)
  expect(isSigned('> * **Status:** assinado')).toBe(true)
  expect(isSigned('- **Status**: assinado')).toBe(true)
  expect(isSigned('- Status: rascunho')).toBe(false)
  expect(isSigned('Notas: será assinado depois')).toBe(false)
  expect(downgrade('{"version":1,"mode": "dev"}')).toBe(true)
  expect(downgrade('"mode":"qa"')).toBe(true)
  expect(downgrade('"mode": "po"')).toBe(false)
})
