import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { getAirReading } from './server/air'

/** Serves GET /api/air in dev/preview. The key is read from .env.local server-side only (no VITE_ prefix, never bundled). */
function airApi(key: string | undefined): Plugin {
  type Res = { statusCode: number; setHeader(k: string, v: string): void; end(b: string): void }
  const handler = (async (req: { url?: string }, res: Res, next: () => void) => {
    if (!req.url?.startsWith('/api/air')) return next()
    const out = await getAirReading(key)
    res.statusCode = out.ok ? 200 : out.status
    res.setHeader('content-type', 'application/json')
    if (out.ok) res.setHeader('cache-control', 'public, max-age=300')
    res.end(JSON.stringify(out))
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
    plugins: [react(), airApi(env.DATA_GOV_IN_API_KEY || env.DATA_GOV_IN_API)],
    resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
    build: { chunkSizeWarningLimit: 900 },
  }
})
