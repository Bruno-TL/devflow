import { expect, test } from 'claude-code/testing'

import { isSecretFile, readsSecret, secretLiteral, tokenIn } from '../hooks/secrets'

const T36 = 'a'.repeat(36)

test('isSecretFile', async () => {
  for (const p of ['/p/.env', '/p/.env.local', '/p/.env.production', '/m/app/etc/env.php', '/p/auth.json',
    '/p/credentials.json', '/p/.npmrc', '/h/.pgpass', '/h/.my.cnf', '/p/server.key', '/p/c.p12', '/p/c.pfx',
    'C:\\p\\.env'])
    expect(isSecretFile(p)).toBe(true)
  for (const p of ['/p/.env.example', '/p/.env.sample', '/p/.env.dist', '/p/.env.template', '/p/src/env.ts',
    '/p/config/app.php'])
    expect(isSecretFile(p)).toBe(false)
})

test('readsSecret pede só com verbo de leitura', async () => {
  for (const c of ['cat .env', 'grep APP_KEY .env', 'source .env', '. ./.env.local',
    'docker exec php cat app/etc/env.php', 'head -5 /x/auth.json', 'Get-Content .env', 'type .env',
    'sed -n 1,5p .env', 'cd x && cat ".env"'])
    expect(readsSecret(c)).not.toBeNull()
  for (const c of ['cp .env.example .env', 'ls -la .env', 'docker compose --env-file .env up -d',
    'git check-ignore .env', 'bin/magento setup:config:set --db-host=db', 'cat .env.example',
    'php artisan key:generate', 'cat README.md; ls .env'])
    expect(readsSecret(c)).toBeNull()
})

test('secretLiteral barra senha e token', async () => {
  expect(secretLiteral('$k = "sk_live_51HabcDEF123456";', '/p/app/Services/Pay.php')).not.toBeNull()
  expect(secretLiteral("const password = 'Sup3rS3cret!'", '/p/src/config.js')).toBe('password')
  expect(secretLiteral("'password' => 'Mysql#2024pw',", '/p/config/database.php')).not.toBeNull()
  expect(secretLiteral('MYSQL_PASSWORD: lojaPass123', '/p/docker-compose.yml')).not.toBeNull()
  expect(secretLiteral('DB_PASSWORD=RealPass9876', '/p/.env.example')).not.toBeNull()
  expect(secretLiteral('-----BEGIN RSA PRIVATE KEY-----', '/p/tests/fixtures/k.txt')).not.toBeNull()
  expect(secretLiteral(`$t = 'ghp_${T36}';`, '/p/tests/Feature/X.php')).toBe('GitHub')
})

test('secretLiteral deixa passar placeholder, env e testes', async () => {
  for (const [c, p] of [
    ["'password' => env('DB_PASSWORD', ''),", '/p/config/database.php'],
    ["'password' => 'required|string|min:8|confirmed',", '/p/app/Http/Requests/RegisterRequest.php'],
    ["password_confirmation: 'password_confirmation'", '/p/src/forms.ts'],
    ["'password' => 'password',", '/p/src/x.php'],
    ['apiKey: import.meta.env.VITE_API_KEY,', '/p/src/api.ts'],
    ['token: response.data.token,', '/p/src/auth.ts'],
    ["password: 'Senha obrigatória',", '/p/src/i18n.ts'],
    ['token = "${API_TOKEN}"', '/p/x.toml'],
    ["password: 'changeme'", '/p/x.yml'],
    ['"password": "{{password}}"', '/home/u/docs/dev/p/x-code-review-dev.md'],
    ["'password' => '<sua-senha>'", '/p/x.php'],
    ["'password' => 'Senha@12345',", '/p/tests/Feature/LoginTest.php'],
    ["'password' => 'Senha@12345',", '/p/database/factories/UserFactory.php'],
    ["'password' => 'Senha@12345',", '/m/app/code/V/M/Test/Unit/AuthTest.php'],
    ["password: 'Senha@12345'", '/f/src/login.spec.ts'],
    ['DB_PASSWORD=RealPass9876', '/p/.env'],
  ] as const) expect(secretLiteral(c, p)).toBeNull()
})

test('secretLiteral sem falso positivo em código comum', async () => {
  for (const c of [
    "'password' => 'required',", "'token' => 'required',", "'password' => 'nullable',",
    "'secret' => 'encrypted',", "'api_token_expires_at' => 'datetime',",
    "const XML_PATH_API_KEY = 'payment/x/api_key';", "const XML_PATH_TOKEN = 'loja/general/token';",
    "tokenUrl: '/oauth/token',", "resetPassword: '/auth/reset-password',", "const TOKEN_KEY = 'loja:token'",
    "const API_KEY_HEADER = 'X-Api-Key'", "rules: { password: 'required' }",
    "'reset_password' => 'Redefinir',", "passwordLabel: 'Password:'",
    "tokenUrl: 'https://auth.exemplo.com/oauth2/token'",
    'state.token = response', 'token: jwtValue',
  ]) expect(secretLiteral(c, '/p/src/x.ts')).toBeNull()
  for (const p of ['/f/cypress/e2e/login.cy.ts', '/f/src/__mocks__/api.ts', '/p/stubs/user.php', '/p/database/seeds/UserSeeder.php'])
    expect(secretLiteral("password: 'Senha@12345'", p)).toBeNull()
})

test('secretLiteral rápido em texto longo', async () => {
  const t0 = Date.now()
  secretLiteral('a'.repeat(200_000), '/p/x.ts')
  secretLiteral(`password: ${'a'.repeat(200_000)}`, '/p/x.yml')
  expect(Date.now() - t0).toBeLessThan(1000)
})

test('secretLiteral em Edit só barra literal novo', async () => {
  const old = "'password' => 'Legacy#Pass1',"
  expect(secretLiteral(`${old}\n'host' => 'db',`, '/p/app/Config.php', old)).toBeNull()
  expect(secretLiteral(`${old}\n'secret' => 'NewSecret#99',`, '/p/app/Config.php', old)).toBe('secret')
})

test('tokenIn só formatos conhecidos', async () => {
  expect(tokenIn(`curl -H "Authorization: token ghp_${T36}" x`)).toBe('GitHub')
  expect(tokenIn(`k = "AKIA${'A'.repeat(16)}"`)).toBe('AWS')
  expect(tokenIn('mysql -pRealPass9876 db')).toBeNull()
})
