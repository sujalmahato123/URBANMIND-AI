/** Applies db/migrations/*.sql in order. Usage: DATABASE_URL=... npm run db:migrate */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getDb, type Db } from '../server/db.js'

export async function migrate(db: Db, dir = join(process.cwd(), 'db', 'migrations')): Promise<string[]> {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`)
  const done = new Set((await db.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map((r) => r.name))
  const applied: string[] = []
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    if (done.has(f)) continue
    const sql = readFileSync(join(dir, f), 'utf8')
    await (db.exec ? db.exec(sql) : db.query(sql))
    await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f])
    applied.push(f)
  }
  return applied
}

if (process.argv[1]?.endsWith('migrate.ts')) {
  const db = await getDb(process.env)
  if (!db) {
    console.error('No database configured. Set DATABASE_URL (or PGLITE_DIR for local dev).')
    process.exit(1)
  }
  const applied = await migrate(db)
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.')
  process.exit(0)
}
