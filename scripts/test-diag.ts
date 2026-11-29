/** /api/diag protection tests. Run: npm run test:diag */
import { GET } from '../api/diag.js'
import { authorizeDiag, diagnose } from '../server/diag.js'

let failed = 0
const check = (name: string, ok: boolean, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
  if (!ok) failed++
}
const SECRET = 'test-secret-0123456789abcdef'
check('correct bearer token is accepted', authorizeDiag(`Bearer ${SECRET}`, SECRET) === 'ok')
check('missing header is denied', authorizeDiag(null, SECRET) === 'denied')
check('wrong token is denied', authorizeDiag('Bearer nope', SECRET) === 'denied')
check('same length wrong token is denied', authorizeDiag(`Bearer ${SECRET.replace('t', 'x')}`, SECRET) === 'denied')
check('no secret configured: fails closed', authorizeDiag(`Bearer ${SECRET}`, undefined) === 'unconfigured' && authorizeDiag('Bearer ', '') === 'unconfigured')
check('a short secret is refused (weak configuration)', authorizeDiag('Bearer abc', 'abc') === 'unconfigured')

const proc = process as unknown as { env: Record<string, string | undefined> }
proc.env.CRON_SECRET = SECRET
proc.env.DATABASE_URL = 'postgres://user:DBPASSWORD123@host/db'
proc.env.DATA_GOV_IN_API_KEY = 'APIKEY-should-never-appear'
const r401 = await GET(new Request('http://x/api/diag'))
check('route: no token -> 401', r401.status === 401 && r401.headers.get('cache-control') === 'no-store')
const rBad = await GET(new Request('http://x/api/diag', { headers: { authorization: 'Bearer wrong' } }))
check('route: wrong token -> 401', rBad.status === 401)
const text401 = await r401.text()
check('route: 401 body leaks nothing', !text401.includes(SECRET) && !text401.includes('DBPASSWORD123') && !text401.includes('APIKEY'))
delete proc.env.CRON_SECRET
check('route: secret unset -> 503 (disabled)', (await GET(new Request('http://x/api/diag', { headers: { authorization: 'Bearer anything-long-enough-1234' } }))).status === 503)

const d = JSON.stringify(await diagnose())
check('diagnosis output contains no secret or environment value', !d.includes(SECRET) && !d.includes('DBPASSWORD123') && !d.includes('APIKEY') && !/postgres(ql)?:\/\//.test(d))
check('diagnosis output has only the expected fields', Object.keys(JSON.parse(d)).every((k) => ['host', 'at', 'region', 'egressIp', 'dns', 'tcp443', 'httpGet'].includes(k)), Object.keys(JSON.parse(d)).join(','))

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
