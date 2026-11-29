import type { Env, Out } from '../handlers.js'
import { runChat } from './engine.js'
import { MAX_MESSAGE_CHARS } from './policy.js'
import type { Ctx } from './tools.js'

/** Per-instance sliding-window limit. Serverless instances do not share memory, so also enable a Vercel WAF rate-limit rule. */
const hits = new Map<string, number[]>()
const LIMIT = 20
const WINDOW_MS = 60_000
function limited(ip: string, now: number): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k)
  return recent.length > LIMIT
}
export const resetChatLimits = () => hits.clear()

const err = (status: number, error: string): Out => ({ status, body: { ok: false, status, error } })

/** POST /api/chat  { message: string }  ->  { ok, handled, reply?: { text, links? }, tools? } */
export async function chat(env: Env, bodyText: string, ip: string, extra: Partial<Ctx> = {}): Promise<Out> {
  if (bodyText.length > 4000) return err(413, 'Request too large.')
  let message: unknown
  try {
    message = (JSON.parse(bodyText) as { message?: unknown }).message
  } catch {
    return err(400, 'Invalid JSON.')
  }
  if (typeof message !== 'string' || !message.trim()) return err(400, 'message must be a non-empty string.')
  if (message.length > MAX_MESSAGE_CHARS) return err(400, `message must be at most ${MAX_MESSAGE_CHARS} characters.`)
  const now = extra.now ? extra.now() : Date.now()
  if (limited(ip || 'unknown', now)) return { status: 429, body: { ok: false, status: 429, error: 'Too many requests. Please wait a minute.' }, headers: { 'retry-after': '60' } }
  try {
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 25_000))
    const out = await Promise.race([runChat(message, { env, ...extra }), timeout])
    return { status: 200, body: { ok: true, handled: out.handled, reply: out.reply, tools: out.tools ?? [] }, headers: { 'cache-control': 'no-store' } }
  } catch {
    return err(504, 'The data service took too long or failed. Please try again.')
  }
}
