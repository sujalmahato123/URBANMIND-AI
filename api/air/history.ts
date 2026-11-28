import { airHistory } from '../../server/handlers.js'

declare const process: { env: Record<string, string | undefined> }

/** Vercel Function: GET /api/air/history?station=<id>&hours=12|24|48 */
export async function GET(request: Request) {
  const o = await airHistory(process.env, new URL(request.url).searchParams)
  return Response.json(o.body, { status: o.status, headers: o.headers })
}
