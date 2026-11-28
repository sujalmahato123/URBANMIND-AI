import { getAuth, googleEnabled, type Env } from './auth.js'
import { mailEnabled } from './mail.js'

const json = (body: unknown, status: number) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

/** Handles every /api/auth/* request (Vercel function and dev middleware share this). */
export async function authHandler(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url)
  const configured = !!env.DATABASE_URL && !!env.BETTER_AUTH_SECRET
  // Tells the UI which sign-in methods exist, without exposing any key.
  if (pathname === '/api/auth/config') return json({ configured, google: configured && googleEnabled(env), mail: configured && mailEnabled(env) }, 200)
  // Not configured: "nobody is signed in" is a valid answer for session checks (keeps the browser console quiet); everything else is unavailable.
  if (!configured && pathname === '/api/auth/get-session') return json(null, 200)
  if (!configured) return json({ message: 'Authentication is not configured on this server.' }, 503)
  try {
    // Without an explicit BETTER_AUTH_URL, trust the host the request actually arrived on (the platform sets it). A cross-site
    // page cannot forge this: its Origin header would differ from the host, and Better Auth rejects mismatched origins.
    const withBase = env.BETTER_AUTH_URL ? env : { ...env, BETTER_AUTH_URL: new URL(request.url).origin }
    return await getAuth(withBase).handler(request)
  } catch {
    return json({ message: 'Authentication request failed.' }, 500)
  }
}
