import { betterAuth, type BetterAuthOptions } from 'better-auth'
import { Pool } from 'pg'

export type Env = Record<string, string | undefined>

/** Options are exported so migrations can be generated from the exact same configuration. */
export function authOptions(env: Env, pool?: Pool) {
  const google = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } } : {}
  return {
    database: pool ?? new Pool({ connectionString: env.DATABASE_URL, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 }),
    secret: env.BETTER_AUTH_SECRET,
    // Optional: when unset Better Auth derives the base URL from the incoming request.
    baseURL: env.BETTER_AUTH_URL || undefined,
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true },
    socialProviders: google,
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    // Serverless instances do not share memory, so rate limits live in the database.
    rateLimit: { enabled: true, storage: 'database' as const, window: 60, max: 60 },
    // On Vercel the platform sets these headers itself, so clients cannot spoof the address used for rate limiting.
    advanced: { ipAddress: { ipAddressHeaders: ['x-vercel-forwarded-for', 'x-forwarded-for'] } },
  }
}

type Auth = ReturnType<typeof betterAuth>
let cached: { key: string; auth: Auth } | null = null

export function getAuth(env: Env): Auth {
  const key = `${env.DATABASE_URL}|${env.BETTER_AUTH_SECRET}|${env.GOOGLE_CLIENT_ID}|${env.BETTER_AUTH_URL}`
  if (cached?.key === key) return cached.auth
  const auth = betterAuth(authOptions(env) as BetterAuthOptions)
  cached = { key, auth }
  return auth
}

export const googleEnabled = (env: Env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
