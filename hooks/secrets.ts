// Arquivos de segredo e senha/token literal no código. Funções puras, usadas pelo tool.check.

const base = (path: string) => path.split(/[\\/]/).pop() ?? path

const ENV_EXAMPLE = /^\.env\.(example|sample|dist|template)$/
const SECRET_NAMES = new Set(['auth.json', 'credentials.json', '.npmrc', '.pgpass', '.my.cnf'])

export function isSecretFile(path: string): boolean {
  const b = base(path).toLowerCase()
  if (/^\.env(\..+)?$/.test(b)) return !ENV_EXAMPLE.test(b)
  return SECRET_NAMES.has(b) || /\.(key|p12|pfx)$/.test(b) || /(^|[\\/])app[\\/]etc[\\/]env\.php$/i.test(path)
}

const READ_VERBS = new Set([
  'cat', 'less', 'more', 'head', 'tail', 'grep', 'rg', 'sed', 'awk', 'source', '.', 'vim', 'vi', 'nano',
  'bat', 'strings', 'xxd', 'get-content', 'gc', 'type',
])

// Só pede quando um verbo de leitura vem antes do arquivo, no mesmo segmento do comando.
export function readsSecret(cmd: string): string | null {
  for (const seg of cmd.split(/;|&&|\|\||\|/)) {
    let reading = false
    for (const raw of seg.trim().split(/\s+/)) {
      const w = raw.replace(/^['"]+|['"]+$/g, '')
      if (READ_VERBS.has(w.toLowerCase())) reading = true
      else if (reading && isSecretFile(w)) return w
    }
  }
  return null
}

const TOKENS: [string, RegExp][] = [
  ['chave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['AWS', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub', /\bgh[pousr]_[A-Za-z0-9]{36,}|\bgithub_pat_\w{22,}/],
  ['Slack', /\bxox[abprs]-[\w-]{10,}/],
  ['Stripe', /\bsk_live_\w{10,}/],
  ['Google', /\bAIza[\w-]{35}/],
  ['JWT', /\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/],
]

export function tokenIn(text: string): string | null {
  return TOKENS.find(([, r]) => r.test(text))?.[0] ?? null
}

const TEST_PATH = /[\\/](tests?|Test|__tests__|fixtures)[\\/]|[\\/]database[\\/](factories|seeders)[\\/]|\.(spec|test)\.|Test\.php$/
const KEY = /password|passwd|pwd|secret|token|api_?key|access_?key|private_?key|client_?secret/i
// 'chave' => 'valor' | chave: "valor" | chave = 'valor'
const QUOTED = /(["']?)([A-Za-z_][\w.-]*)\1\s*(?:=>|:|=)\s*(["'])([^"'\n]*)\3/g
// Estilo env/yaml, sem aspas: CHAVE=valor | chave: valor (linha inteira)
const BARE = /^\s*(?:export\s+)?([A-Za-z_][\w.-]*)\s*[:=]\s*([^\s"'#]+)\s*$/gm
const PLACEHOLDER = /^(password|secret|changeme|change_me|example|placeholder|null|none)$|^your[_-]|^x{3,}$|^\*+$/i

function isRealValue(v: string, bare: boolean): boolean {
  if (v.length < 8 || /\s/.test(v) || v.includes('|') || v.includes('${') || v.startsWith('<')) return false
  if ((/^[a-z_.-]+$/i.test(v) && KEY.test(v)) || PLACEHOLDER.test(v)) return false // ex.: 'password_confirmation'
  if (bare && (/[.($[]/.test(v) || /[,;)]$/.test(v))) return false // referência de código, não literal
  return true
}

function literals(text: string): { key: string; value: string }[] {
  const out: { key: string; value: string }[] = []
  for (const [, , key = '', , value = ''] of text.matchAll(QUOTED)) if (KEY.test(key) && isRealValue(value, false)) out.push({ key, value })
  for (const [, key = '', value = ''] of text.matchAll(BARE)) if (KEY.test(key) && isRealValue(value, true)) out.push({ key, value })
  return out
}

// Devolve o nome da chave ou do formato achado, nunca o valor.
export function secretLiteral(content: string, path: string, old?: string): string | null {
  if (isSecretFile(path)) return null
  const token = tokenIn(content)
  if (token) return token
  if (TEST_PATH.test(path)) return null
  const kept = new Set(old ? literals(old).map(l => l.value) : [])
  return literals(content).find(l => !kept.has(l.value))?.key ?? null
}
