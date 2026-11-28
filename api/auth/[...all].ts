import { authHandler } from '../../server/auth-handler.js'

declare const process: { env: Record<string, string | undefined> }

/** Vercel Function: every /api/auth/* route (sign-up, sign-in, session, sign-out, Google OAuth callback). */
const handle = (request: Request) => authHandler(request, process.env)
export { handle as GET, handle as POST }
