/** Auth checks against a scratch Postgres. Run: npm run test:auth */
import { getDb } from '../server/db.js'
import { authHandler } from '../server/auth-handler.js'
import { migrate } from './migrate.js'
import { startScratchPg } from './pg-scratch.js'
import { setMailer, type Mail } from '../server/mail.js'

let failed = 0
const check = (name: string, ok: boolean, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
  if (!ok) failed++
}

const pg = await startScratchPg(54331)
// BETTER_AUTH_URL deliberately unset: the handler must derive it from the request origin
const env: Record<string, string | undefined> = { DATABASE_URL: pg.url, BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-123' }
const db = (await getDb(env))!
const applied = await migrate(db)
check('migrations 001-003 apply', applied.length === 3, applied.join(','))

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
check('unconfigured server -> 503 for sign-in', (await call('/api/auth/sign-in/email', { body: { email: 'a@b.co', password: 'x'.repeat(10) } }, {})).status === 503)
check('unconfigured get-session -> 200 null (no console spam)', await (async () => { const r = await call('/api/auth/get-session', {}, {}); return r.status === 200 && (await r.json()) === null })())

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

// ---------- email codes: verification + forgot password ----------
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
await sleep(11000) // Better Auth throttles sign-up/sign-in to 3 per 10 s; let the window reset
const mailEnv = { ...env, MAIL_DEV_LOG: '1' }
const sent: Mail[] = []
setMailer(async (m) => void sent.push(m))
const lastOtp = () => /: (\d{6})\n/.exec(sent[sent.length - 1]?.text ?? '')?.[1] ?? ''
const cfg = (await (await call('/api/auth/config', {}, mailEnv)).json()) as { mail: boolean }
check('config reports mail enabled', cfg.mail === true)

const mEmail = `mail${Date.now()}@example.com`
const mUp = await call('/api/auth/sign-up/email', { body: { name: 'Mail User', email: mEmail, password: 'first-password-1' } }, mailEnv)
check('sign-up with mail: no session until verified', mUp.status === 200 && cookieOf(mUp) === '', `status=${mUp.status} cookie="${cookieOf(mUp)}"`)
check('verification code emailed (6 digits)', sent.length === 1 && /^\d{6}$/.test(lastOtp()) && sent[0].to === mEmail, `mails=${sent.length}`)
check('email contains the code in text and html', sent[0].html.includes(lastOtp()))
const preSignIn = await call('/api/auth/sign-in/email', { body: { email: mEmail, password: 'first-password-1' } }, mailEnv)
check('sign-in blocked before verification (403)', preSignIn.status === 403, `status=${preSignIn.status}`)
const bad = await call('/api/auth/email-otp/verify-email', { body: { email: mEmail, otp: '000000' } }, mailEnv)
check('wrong verification code rejected', bad.status >= 400)
const good = await call('/api/auth/email-otp/verify-email', { body: { email: mEmail, otp: lastOtp() } }, mailEnv)
check('correct code verifies and signs in', good.status === 200 && cookieOf(good).length > 0, `status=${good.status}`)
const vs = (await (await call('/api/auth/get-session', { cookie: cookieOf(good) }, mailEnv)).json()) as { user?: { emailVerified: boolean } } | null
check('user is marked verified', vs?.user?.emailVerified === true)
const reuse = await call('/api/auth/email-otp/verify-email', { body: { email: mEmail, otp: '123456' } }, mailEnv)
check('used/unknown code cannot verify again', reuse.status >= 400)

// forgot password
sent.length = 0
const fp = await call('/api/auth/email-otp/send-verification-otp', { body: { email: mEmail, type: 'forget-password' } }, mailEnv)
check('forgot-password sends a code', fp.status === 200 && sent.length === 1 && /reset/i.test(sent[0].subject), `status=${fp.status} mails=${sent.length}`)
const resetCode = lastOtp()
const badReset = await call('/api/auth/email-otp/reset-password', { body: { email: mEmail, otp: '111111', password: 'second-password-2' } }, mailEnv)
check('reset with wrong code fails', badReset.status >= 400)
const shortReset = await call('/api/auth/email-otp/reset-password', { body: { email: mEmail, otp: resetCode, password: 'short' } }, mailEnv)
check('reset with too-short password fails', shortReset.status >= 400)
const okReset = await call('/api/auth/email-otp/reset-password', { body: { email: mEmail, otp: resetCode, password: 'second-password-2' } }, mailEnv)
check('reset with correct code works', okReset.status === 200, `status=${okReset.status}`)
await sleep(11000)
check('old password no longer works', (await call('/api/auth/sign-in/email', { body: { email: mEmail, password: 'first-password-1' } }, mailEnv)).status === 401)
check('new password works', (await call('/api/auth/sign-in/email', { body: { email: mEmail, password: 'second-password-2' } }, mailEnv)).status === 200)
const again = await call('/api/auth/email-otp/reset-password', { body: { email: mEmail, otp: resetCode, password: 'third-password-3' } }, mailEnv)
check('reset code is single-use', again.status >= 400)

// no account enumeration: unknown email behaves the same and sends nothing
sent.length = 0
const unknown = await call('/api/auth/email-otp/send-verification-otp', { body: { email: `nobody${Date.now()}@example.com`, type: 'forget-password' } }, mailEnv)
check('unknown email gets the same 200 response', unknown.status === 200, `status=${unknown.status}`)
check('...but no email is sent to it', sent.length === 0, `mails=${sent.length}`)

setMailer(null)
await pg.stop()
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
