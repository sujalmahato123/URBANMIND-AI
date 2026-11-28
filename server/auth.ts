import { betterAuth, type BetterAuthOptions } from 'better-auth'
import { emailOTP } from 'better-auth/plugins'
import { Pool } from 'pg'
import { mailEnabled, otpMail, sendMail } from './mail.js'

export type Env = Record<string, string | undefined>

/** Options are exported so migrations can be generated from the exact same configuration. */
export function authOptions(env: Env, pool?: Pool) {
  const google = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } } : {}
  const mail = mailEnabled(env)
  const OTP_MINUTES = 10
  return {
    database: pool ?? new Pool({ connectionString: env.DATABASE_URL, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 }),
    secret: env.BETTER_AUTH_SECRET,
    // Optional: when unset Better Auth derives the base URL from the incoming request.
    baseURL: env.BETTER_AUTH_URL || undefined,
    // With mail configured, new accounts must confirm their address with a 6-digit code before signing in.
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: !mail, requireEmailVerification: mail },
    emailVerification: { autoSignInAfterVerification: true },
    plugins: mail
      ? [
          emailOTP({
            otpLength: 6,
            expiresIn: OTP_MINUTES * 60,
            allowedAttempts: 5,
            storeOTP: 'hashed' as const,
            sendVerificationOnSignUp: true,
            overrideDefaultEmailVerification: true,
            // Awaited on purpose: serverless functions may stop right after responding, which would drop an unsent email.
            sendVerificationOTP: async ({ email, otp, type }) => {
              await sendMail(env, otpMail(email, otp, type, OTP_MINUTES))
            },
          }),
        ]
      : [],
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
  const key = `${env.DATABASE_URL}|${env.BETTER_AUTH_SECRET}|${env.GOOGLE_CLIENT_ID}|${env.BETTER_AUTH_URL}|${mailEnabled(env)}`
  if (cached?.key === key) return cached.auth
  const auth = betterAuth(authOptions(env) as BetterAuthOptions)
  cached = { key, auth }
  return auth
}

export const googleEnabled = (env: Env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
