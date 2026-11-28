import { airLatest } from '../server/handlers.js'

declare const process: { env: Record<string, string | undefined> }

/** Vercel Function: GET /api/air */
export async function GET() {
  const o = await airLatest(process.env)
  return Response.json(o.body, { status: o.status, headers: o.headers })
}
