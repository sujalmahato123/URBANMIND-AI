import { ingest } from '../server/handlers.js'

declare const process: { env: Record<string, string | undefined> }

/** Vercel Function: GET /api/ingest. Guarded by CRON_SECRET (Vercel Cron and GitHub Actions both send it as a Bearer token). */
export async function GET(request: Request) {
  const o = await ingest(process.env, request.headers.get('authorization') ?? undefined)
  return Response.json(o.body, { status: o.status, headers: { 'cache-control': 'no-store' } })
}
