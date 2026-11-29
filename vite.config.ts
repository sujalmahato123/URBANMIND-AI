import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { airHistory, airLatest, ingest, type Out } from './server/handlers.js'
import { authHandler } from './server/auth-handler.js'
import { chat } from './server/chat/handler.js'

/**
 * Serves /api/air, /api/air/history and /api/ingest in dev/preview with the same handlers the Vercel functions use.
 * Secrets come from .env.local on the server side only (no VITE_ prefix, never bundled).
 */
function airApi(env: Record<string, string | undefined>): Plugin {
  type Req = AsyncIterable<Uint8Array> & { url?: string; method?: string; headers: Record<string, string | string[] | undefined> }
  type Res = { statusCode: number; setHeader(k: string, v: string | string[]): void; end(b: string | Uint8Array): void }
  const handler = (async (req: Req, res: Res, next: () => void) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname.startsWith('/api/auth')) {
      // Convert the Node request into a Web Request for Better Auth, then stream the Response back.
      const headers = new Headers()
      for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v)
      const method = req.method ?? 'GET'
      let body: Uint8Array | undefined
      if (method !== 'GET' && method !== 'HEAD') {
        const chunks: Uint8Array[] = []
        for await (const c of req) chunks.push(c)
        body = Uint8Array.from(chunks.flatMap((c) => [...c]))
      }
      const origin = `http://${headers.get('host') ?? 'localhost:5173'}`
      const resp = await authHandler(new Request(origin + (req.url ?? '/'), { method, headers, body }), env)
      res.statusCode = resp.status
      resp.headers.forEach((v, k) => k !== 'set-cookie' && res.setHeader(k, v))
      const cookies = resp.headers.getSetCookie()
      if (cookies.length) res.setHeader('set-cookie', cookies)
      return res.end(new Uint8Array(await resp.arrayBuffer()))
    }
    if (url.pathname === '/api/chat') {
      if ((req.method ?? 'GET') !== 'POST') {
        res.statusCode = 405
        res.setHeader('content-type', 'application/json')
        return res.end(JSON.stringify({ ok: false, error: 'Use POST.' }))
      }
      const chunks: Uint8Array[] = []
      for await (const c of req) chunks.push(c)
      const o = await chat(env, Buffer.concat(chunks).toString('utf8'), String(req.headers['x-forwarded-for'] ?? 'dev').split(',')[0])
      res.statusCode = o.status
      res.setHeader('content-type', 'application/json')
      for (const [k, v] of Object.entries(o.headers ?? {})) res.setHeader(k, v)
      return res.end(JSON.stringify(o.body))
    }
    let out: Out
    if (url.pathname === '/api/air') out = await airLatest(env)
    else if (url.pathname === '/api/air/history') out = await airHistory(env, url.searchParams)
    else if (url.pathname === '/api/ingest') out = await ingest(env, req.headers.authorization as string | undefined)
    else return next()
    res.statusCode = out.status
    res.setHeader('content-type', 'application/json')
    for (const [k, v] of Object.entries(out.headers ?? {})) res.setHeader(k, v)
    res.end(JSON.stringify(out.body))
  }) as unknown as Connect.NextHandleFunction
  return {
    name: 'urbanmind-air-api',
    configureServer: (s) => void s.middlewares.use(handler),
    configurePreviewServer: (s) => void s.middlewares.use(handler),
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, new URL('.', import.meta.url).pathname, '')
  return {
    plugins: [react(), airApi(env)],
    resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
    build: { chunkSizeWarningLimit: 900 },
  }
})
