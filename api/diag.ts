import { authorizeDiag, diagnose } from '../server/diag.js'

declare const process: { env: Record<string, string | undefined> }

const HEADERS = { 'cache-control': 'no-store' }

/** GET /api/diag: network diagnosis of the CPCB host from Vercel's servers. Requires `Authorization: Bearer $CRON_SECRET`. */
export async function GET(request: Request) {
  const auth = authorizeDiag(request.headers.get('authorization'), process.env.CRON_SECRET)
  if (auth === 'unconfigured') return Response.json({ ok: false, error: 'Diagnostics are disabled.' }, { status: 503, headers: HEADERS })
  if (auth !== 'ok') return Response.json({ ok: false, error: 'Unauthorized.' }, { status: 401, headers: HEADERS })
  return Response.json({ ok: true, ...(await diagnose()) }, { headers: HEADERS })
}
