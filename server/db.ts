/** Minimal Postgres access. Production uses `pg` with DATABASE_URL (Neon, Supabase, any Postgres). */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>
  /** Multi-statement scripts (PGlite only; `pg` runs these through query). */
  exec?(sql: string): Promise<unknown>
}
type Env = Record<string, string | undefined>

let pool: Db | null = null
let poolKey = ''

/** Returns null when no database is configured, so callers can answer with a clear 503. */
export async function getDb(env: Env): Promise<Db | null> {
  const key = env.DATABASE_URL ?? (env.PGLITE_DIR && !env.VERCEL ? env.PGLITE_DIR : '')
  if (!key) return null
  if (pool && poolKey === key) return pool
  poolKey = key
  if (env.DATABASE_URL) {
    const { Pool } = await import('pg')
    // Small pool: serverless instances are short lived. Use the provider's pooled connection string.
    pool = new Pool({ connectionString: env.DATABASE_URL, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 }) as unknown as Db
    return pool
  }
  // Local development only: an on-disk PGlite (WASM Postgres). Never used on Vercel.
  if (env.PGLITE_DIR && !env.VERCEL) {
    const { mkdirSync } = await import('node:fs')
    mkdirSync(env.PGLITE_DIR, { recursive: true })
    const name = '@electric-sql/pglite'
    const { PGlite } = await import(/* @vite-ignore */ name)
    pool = (await PGlite.create(env.PGLITE_DIR)) as unknown as Db
    return pool
  }
  return null
}
