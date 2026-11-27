import { getAirReading } from '../server/air.js'

declare const process: { env: Record<string, string | undefined> }

/** Vercel Function: GET /api/air. The key comes from the project's server-side environment variables only. */
export async function GET() {
  const out = await getAirReading(process.env.DATA_GOV_IN_API_KEY || process.env.DATA_GOV_IN_API)
  return Response.json(out, {
    status: out.ok ? 200 : out.status,
    headers: out.ok ? { 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } : {},
  })
}
