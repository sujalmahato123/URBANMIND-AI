import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { airHistory, airLatest, ingest, type Out } from './server/handlers.js'

/**
 * Serves /api/air, /api/air/history and /api/ingest in dev/preview with the same handlers the Vercel functions use.
 * Secrets come from .env.local on the server side only (no VITE_ prefix, never bundled).
 */
function airApi(env: Record<string, string | undefined>): Plugin {
  type Req = { url?: string; headers: Record<string, string | string[] | undefined> }
  type Res = { statusCode: number; setHeader(k: string, v: string): void; end(b: string): void }
  const handler = (async (req: Req, res: Res, next: () => void) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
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
