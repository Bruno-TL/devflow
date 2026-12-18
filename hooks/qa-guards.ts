// Travas do modo QA (puro, sem engine nem I/O): QA nunca toca banco nem Production e só escreve em docs/qa e pastas de teste.
import { isTrackerCreate, sendReason } from './connectors'
import { normalize, poBash, poMcp, poWrite, type Verdict } from './po-guards'
import type { QaTargets } from './projects'

const deny = (what: string): Verdict => ({ decision: 'deny', reason: `devflow (QA): ${what} bloqueado no modo QA.` })
const ask = (what: string): Verdict => ({ decision: 'ask', reason: `devflow (QA): ${what}. Confirme.` })
const relabel = (v: Verdict): Verdict =>
  v && { ...v, reason: v.reason.replace('devflow (PO)', 'devflow (QA)').replace('modo PO', 'modo QA') }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const hasHosts = (hosts: string[]) => hosts.some(Boolean)

// Host como palavra (aceita www.): não precedido de [a-z0-9.-] nem seguido de caractere de host. Host vazio nunca casa.
export function hitsProd(text: string, prodHosts: string[]): boolean {
  return prodHosts.some(h => h && new RegExp(`(?<![a-z0-9.-])(www\\.)?${esc(h)}(?![a-z0-9-]|\\.[a-z0-9])`, 'i').test(text))
}

// Comando inteiro (pega docker exec, sh -c): cliente de banco em posição de comando/argumento, artisan e bin/magento de banco.
const DB = [
  /(^|[\s;&|(`'"/<>])(mysql|mysqldump|mysqladmin|mysqlimport|mariadb|mycli|psql|pgcli|pg_dump|pg_dumpall|pg_restore|mongo|mongosh|mongodump|mongorestore|mongoexport|mongoimport|redis-cli|sqlite3)(?=$|[\s;&|)`'"<>])/,
  /\bmagerun2?(\.phar)?\s+db:/,
  /\bartisan\s+(tinker|db|db:\S+|migrate\S*)(?=$|[\s;&|)`'"])/,
  /\bmagento\s+(db:\S+|setup:(db\S*|upgrade|install))(?=$|[\s;&|)`'"])/,
]

// npm test/t e afins também rodam Cypress/newman quando o script test aponta para eles.
const SCRIPT = /\b(npm|pnpm|yarn|bun)\s+((run(-script)?\s+)?\S*(cy|e2e|newman)|(run\s+)?(test|t)(?=$|[\s;&|)`'"]))/i
const isNewman = (cmd: string) => /\bnewman\s+run\b/.test(cmd) || (SCRIPT.test(cmd) && /newman/i.test(cmd))

// Execução de Cypress/newman (direta ou por script): mesma detecção da trava e do painel.
export const isTestRun = (cmd: string) => SCRIPT.test(cmd) || isNewman(cmd) || /\bcypress(@\S+)?\s+(run|open)\b/.test(cmd)

export function qaBash(cmd: string, cwd: string, home: string, paths: string[], t: QaTargets): Verdict {
  if (hitsProd(cmd, t.prodHosts)) return deny('comando contra host de Production')
  if (DB.some(r => r.test(cmd))) return deny('acesso a banco de dados')
  const newman = isNewman(cmd)
  if (isTestRun(cmd)) {
    // shortcut: lista de hosts global, não por projeto; upgrade se um projeto do QA ficar sem production
    const safe =
      hasHosts(t.prodHosts) &&
      (hitsProd(cmd, t.safeHosts) || (newman && /(^|\s)(-e|--environment)(\s+|=)\S*(staging|homolog)/i.test(cmd)))
    if (!safe) return ask('teste sem alvo explícito de staging/homolog (ou Production não configurado)')
  }
  return relabel(poBash(cmd, cwd, home, paths, t.testRoots))
}

// content: texto novo (content/new_string/new_source). URL de Production em pasta de teste faria o Cypress/Postman bater em Production;
// em ~/docs/qa é livre (o documento traz o roteiro de Production).
export function qaWrite(path: string, home: string, t: QaTargets, content = ''): Verdict {
  const v = relabel(poWrite(path, home, [`${home}/docs/qa`, ...t.testRoots]))
  if (v || !hitsProd(content, t.prodHosts)) return v
  const p = normalize(path, home)
  const test = t.testRoots.some(r => r && (p + '/').startsWith(normalize(r, home) + '/'))
  return test ? deny('URL de Production em arquivo de teste') : null
}

// Web (WebFetch/Chrome) e qualquer MCP com URL de Production no input; Atlassian/Jira/Confluence e envios (Slack, Gmail, Monday) só levam texto (roteiro de Production).
export function qaTool(tool: string, input: unknown, t: QaTargets): Verdict {
  const web = tool === 'WebFetch' || tool.startsWith('mcp__claude-in-chrome__')
  if (!web && (!tool.startsWith('mcp__') || /atlassian|jira|confluence/i.test(tool) || sendReason(tool) || isTrackerCreate(tool))) return null
  if (web && !hasHosts(t.prodHosts)) return ask('Production não configurado no devflow; confira se o alvo não é Production')
  return hitsProd(JSON.stringify(input ?? ''), t.prodHosts) ? deny('acessar host de Production') : null
}

const DB_NAME = /mysql|mariadb|postgres|pgsql|sqlite|mongo|redis|database|supabase|neon/i
const DB_ACTION = /(^|_)(db|sql)(_|$)|execute_?sql|run_?query|query$|_tables?$|migration/i

export function qaMcp(tool: string): Verdict {
  const [server = '', action = ''] = tool.replace(/^mcp__/, '').split('__')
  if (server === 'computer-use') return deny('computer-use')
  if (DB_NAME.test(server) || /sql/i.test(server) || DB_NAME.test(action) || DB_ACTION.test(action)) return deny(`${tool} (banco de dados)`)
  return relabel(poMcp(tool))
}
