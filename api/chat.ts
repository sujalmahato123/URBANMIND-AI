import { chat } from '../server/chat/handler.js'

declare const process: { env: Record<string, string | undefined> }

/** Vercel Function: POST /api/chat. Answers data questions from the same backend services the dashboard uses. */
export async function POST(request: Request) {
  const ip = (request.headers.get('x-vercel-forwarded-for') ?? request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()
  const o = await chat(process.env, await request.text(), ip)
  return Response.json(o.body, { status: o.status, headers: { 'cache-control': 'no-store', ...(o.headers ?? {}) } })
}
