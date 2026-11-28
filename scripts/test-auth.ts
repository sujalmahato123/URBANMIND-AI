/** Auth checks against a scratch Postgres. Run: npm run test:auth */
import { getDb } from '../server/db.js'
import { authHandler } from '../server/auth-handler.js'
import { migrate } from './migrate.js'
import { startScratchPg } from './pg-scratch.js'

let failed = 0
const check = (name: string, ok: boolean, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
  if (!ok) failed++
}

const pg = await startScratchPg(54331)
const env = { DATABASE_URL: pg.url, BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-123', BETTER_AUTH_URL: 'http://localhost:5173' }
const db = (await getDb(env))!
const applied = await migrate(db)
check('migrations 001+002 apply', applied.length === 2, applied.join(','))

const call = (path: string, init: { method?: string; body?: unknown; cookie?: string } = {}, e = env) =>
  authHandler(
    new Request(`http://localhost:5173${path}`, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: { 'content-type': 'application/json', origin: 'http://localhost:5173', ...(init.cookie ? { cookie: init.cookie } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
    }),
    e,
  )
const cookieOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')

check('config endpoint (no Google)', ((await (await call('/api/auth/config')).json()) as { configured: boolean; google: boolean }).google === false)
check('config with Google keys', ((await (await call('/api/auth/config', {}, { ...env, GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b' })).json()) as { google: boolean }).google === true)
check('unconfigured server -> 503', (await call('/api/auth/get-session', {}, {})).status === 503)

const email = `user${Date.now()}@example.com`
const up = await call('/api/auth/sign-up/email', { body: { name: 'Test User', email, password: 'correct-horse-battery' } })
check('sign-up works', up.status === 200, `status=${up.status}`)
const upCookie = cookieOf(up)
check('sign-up sets a session cookie', upCookie.length > 0)
check('cookie is HttpOnly', up.headers.getSetCookie().every((c) => /httponly/i.test(c)))

const sess = (await (await call('/api/auth/get-session', { cookie: upCookie })).json()) as { user?: { email: string; name: string } } | null
check('session returns the user', sess?.user?.email === email && sess?.user?.name === 'Test User')

const hash = (await db.query<{ password: string }>(`SELECT password FROM account WHERE "providerId" = 'credential' LIMIT 1`)).rows[0]?.password
check('password stored hashed, not plain', !!hash && hash !== 'correct-horse-battery' && !hash.includes('correct-horse'))

check('short password rejected', (await call('/api/auth/sign-up/email', { body: { name: 'X', email: `s${Date.now()}@example.com`, password: 'short' } })).status >= 400)
check('duplicate email rejected', (await call('/api/auth/sign-up/email', { body: { name: 'Test User', email, password: 'correct-horse-battery' } })).status >= 400)
check('wrong password rejected', (await call('/api/auth/sign-in/email', { body: { email, password: 'not-the-password' } })).status === 401)

const inn = await call('/api/auth/sign-in/email', { body: { email, password: 'correct-horse-battery' } })
check('sign-in works', inn.status === 200)
const inCookie = cookieOf(inn)
const out = await call('/api/auth/sign-out', { body: {}, cookie: inCookie })
check('sign-out works', out.status === 200)
const after = (await (await call('/api/auth/get-session', { cookie: inCookie })).json()) as unknown
check('session invalid after sign-out', after === null || !(after as { user?: unknown }).user)
check('no session without cookie', (((await (await call('/api/auth/get-session')).json()) as unknown) ?? null) === null)

// brute force: repeated failed sign-ins get rate limited
let limited = false
for (let i = 0; i < 12 && !limited; i++) limited = (await call('/api/auth/sign-in/email', { body: { email, password: `wrong-${i}-wrong` } })).status === 429
check('repeated failed sign-ins are rate limited (429)', limited)

await pg.stop()
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
