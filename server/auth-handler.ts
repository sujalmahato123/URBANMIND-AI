import { getAuth, googleEnabled, type Env } from './auth.js'

const json = (body: unknown, status: number) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

/** Handles every /api/auth/* request (Vercel function and dev middleware share this). */
export async function authHandler(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url)
  const configured = !!env.DATABASE_URL && !!env.BETTER_AUTH_SECRET
  // Tells the UI which sign-in methods exist, without exposing any key.
  if (pathname === '/api/auth/config') return json({ configured, google: configured && googleEnabled(env) }, 200)
  if (!configured) return json({ message: 'Authentication is not configured on this server.' }, 503)
  try {
    return await getAuth(env).handler(request)
  } catch {
    return json({ message: 'Authentication request failed.' }, 500)
  }
}
