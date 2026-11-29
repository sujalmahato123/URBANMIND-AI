import dns from 'node:dns/promises'
import { timingSafeEqual } from 'node:crypto'
import net from 'node:net'

const HOST = 'api.data.gov.in'

const tcp = (host: string, port: number, ms: number) =>
  new Promise<string>((resolve) => {
    const s = net.connect({ host, port })
    const done = (r: string) => {
      s.destroy()
      resolve(r)
    }
    s.setTimeout(ms, () => done('timeout'))
    s.once('connect', () => done('connected'))
    s.once('error', (e: NodeJS.ErrnoException) => done(e.code ?? 'error'))
  })

const egress = async () => {
  try {
    const r = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(5000) })
    return ((await r.json()) as { ip?: string }).ip ?? null
  } catch {
    return null
  }
}

/** Constant-time check of `Authorization: Bearer <secret>`. Fails closed when no secret is configured. */
export function authorizeDiag(authHeader: string | null, secret: string | undefined): 'ok' | 'denied' | 'unconfigured' {
  if (!secret || secret.length < 16) return 'unconfigured'
  const want = Buffer.from(`Bearer ${secret}`)
  const given = Buffer.from(authHeader ?? '')
  return given.length === want.length && timingSafeEqual(given, want) ? 'ok' : 'denied'
}

/**
 * Network diagnosis of the CPCB feed host from wherever this code runs (Vercel function, laptop, CI). Uses no API key and
 * returns no secret and no environment values: egress IP, DNS answers, TCP connect result per address, and the HTTP status of an
 * unauthenticated GET. Only reachable through api/diag.ts, which requires the CRON_SECRET bearer token.
 */
export async function diagnose() {
  const out: Record<string, unknown> = { host: HOST, at: new Date().toISOString(), region: process.env.VERCEL_REGION ?? null }
  out.egressIp = await egress()
  try {
    const addrs = await dns.lookup(HOST, { all: true })
    out.dns = addrs.map((a) => `${a.address} (IPv${a.family})`)
    out.tcp443 = await Promise.all(addrs.map(async (a) => ({ address: a.address, result: await tcp(a.address, 443, 6000) })))
  } catch (e) {
    out.dns = `lookup failed: ${(e as NodeJS.ErrnoException).code ?? 'error'}`
  }
  const t0 = Date.now()
  try {
    const r = await fetch(`https://${HOST}/`, { signal: AbortSignal.timeout(8000) })
    out.httpGet = { status: r.status, ms: Date.now() - t0 }
  } catch (e) {
    const x = e as { cause?: { code?: string }; name?: string }
    out.httpGet = { error: x.cause?.code ?? x.name ?? 'error', ms: Date.now() - t0 }
  }
  return out
}
