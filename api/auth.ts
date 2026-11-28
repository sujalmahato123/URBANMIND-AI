import { authHandler } from '../server/auth-handler.js'

declare const process: { env: Record<string, string | undefined> }

/**
 * Vercel Function behind every /api/auth/* route (sign-up, sign-in, session, sign-out, email codes, Google callback).
 * vercel.json rewrites /api/auth/:path* to this file; the original URL is preserved, so Better Auth routes on it.
 */
const handle = (request: Request) => authHandler(request, process.env)
export { handle as GET, handle as POST }
