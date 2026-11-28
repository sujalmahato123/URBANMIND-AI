/** In-memory Postgres (PGlite) exposed on a TCP port so `pg` / Better Auth can connect. For tests and SQL generation only. */
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

export async function startScratchPg(port: number) {
  const db = await PGlite.create()
  const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 5 })
  await server.start()
  return { url: `postgres://postgres:postgres@127.0.0.1:${port}/postgres`, stop: async () => { await server.stop(); await db.close() } }
}

if (process.argv[1]?.endsWith('pg-scratch.ts')) {
  const s = await startScratchPg(Number(process.env.PORT ?? 54329))
  console.log(`scratch postgres on ${s.url}`)
}
