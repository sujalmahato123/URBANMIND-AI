# Login (email + Google)

Profile button in the landing header opens a small panel: sign in, create account, "Continue with Google" (only shown when configured), and, when signed in, the user's name, "Open console" and "Sign out".

Built with [Better Auth](https://www.better-auth.com) on the existing Neon Postgres. Users, sessions and OAuth accounts live in tables `user`, `session`, `account`, `verification`, `rateLimit` (`db/migrations/002_auth.sql`, generated from `server/auth.ts` with `scripts/gen-auth-sql.ts`). Passwords are hashed (scrypt), sessions are HttpOnly cookies, failed sign-ins are rate limited in the database.

## Endpoints
`/api/auth/*` is one function (`api/auth/[...all].ts`, dev: Vite middleware): `sign-up/email`, `sign-in/email`, `sign-in/social`, `get-session`, `sign-out`, `callback/google`, plus `GET /api/auth/config` (tells the UI whether Google is enabled; exposes no secrets).

## Environment variables (Vercel, Production; names only)
`BETTER_AUTH_SECRET` (required), `DATABASE_URL` (shared with the air data), `BETTER_AUTH_URL` (optional), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

## Google setup (your Google account)
1. console.cloud.google.com → create/select a project → **APIs & Services → OAuth consent screen** (External, app name, your email).
2. **Credentials → Create credentials → OAuth client ID → Web application**.
3. Authorized redirect URIs:
   - `https://urbanmind-ai-kdkj.vercel.app/api/auth/callback/google`
   - `http://localhost:5173/api/auth/callback/google` (local testing)
4. Copy the client ID and secret into Vercel (and `.env.local` for local use). Redeploy.

## Not included
Email verification and password reset need an email service (none configured). Dashboard routes are not login-protected yet.

## Tests
`npm run test:auth` (scratch in-memory Postgres): migrations, sign-up, session, hashed password, duplicate/short/wrong password, sign-in/out, rate limiting.
