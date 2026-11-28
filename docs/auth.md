# Login (email + Google)

Profile button in the landing header opens a centred dialog with Sign in / Sign up tabs, "Continue with Google" (only shown when configured), show/hide password, "Forgot password?" and 6-digit email codes. When signed in it shows a small menu with the user's name, "Open console" and "Sign out".

Built with [Better Auth](https://www.better-auth.com) on the existing Neon Postgres. Users, sessions and OAuth accounts live in tables `user`, `session`, `account`, `verification`, `rateLimit` (`db/migrations/002_auth.sql`, generated from `server/auth.ts` with `scripts/gen-auth-sql.ts`). Passwords are hashed (scrypt), sessions are HttpOnly cookies, failed sign-ins are rate limited in the database.

## Endpoints
`/api/auth/*` is one function (`api/auth/[...all].ts`, dev: Vite middleware): `sign-up/email`, `sign-in/email`, `sign-in/social`, `get-session`, `sign-out`, `callback/google`, plus `GET /api/auth/config` (tells the UI whether Google is enabled; exposes no secrets).

## Environment variables (Vercel, Production; names only)
`BETTER_AUTH_SECRET` (required), `DATABASE_URL` (shared with the air data), `BETTER_AUTH_URL` (optional; defaults to the request's own origin), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SMTP_USER`, `SMTP_PASS` (+ optional `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`).

## Google setup (your Google account)
1. console.cloud.google.com → create/select a project → **APIs & Services → OAuth consent screen** (External, app name, your email).
2. **Credentials → Create credentials → OAuth client ID → Web application**.
3. Authorized redirect URIs:
   - `https://urbanmind-ai-kdkj.vercel.app/api/auth/callback/google`
   - `http://localhost:5173/api/auth/callback/google` (local testing)
4. Copy the client ID and secret into Vercel (and `.env.local` for local use). Redeploy.

## Email codes (verify address + forgot password)
Sign-up sends a 6-digit code (valid 10 minutes, 5 attempts, stored hashed) and the account can sign in only after verifying it. "Forgot password" emails a code, then the user sets a new password. Unknown addresses get the same response and no email (no account probing). Codes are single-use. Google users are verified by Google.

Email needs SMTP credentials; **without them the app behaves as before (no verification, no reset)** and the UI hides "Forgot password?". Free option: a Gmail account with 2-step verification on, then Google Account → Security → App passwords → create one, and set `SMTP_USER` (the Gmail address) and `SMTP_PASS` (the 16-character app password) in Vercel. Gmail allows roughly 500 emails/day; for a public launch use a transactional provider (Resend, Brevo) with your own domain and set `SMTP_HOST`/`SMTP_PORT`/`MAIL_FROM` accordingly.

Local development: set `MAIL_DEV_LOG=1` and the codes are printed in the dev-server console instead of being sent.

## Not included
Dashboard routes are not login-protected yet. Changing email/password from a profile page is not built.

## Tests
`npm run test:auth` (scratch in-memory Postgres, ~30 s because of rate-limit pauses): migrations, sign-up, session, hashed password, duplicate/short/wrong password, sign-in/out, rate limiting, email verification, forgot-password, single-use codes, no account enumeration.
