/**
 * Generates db/migrations/002_auth.sql from the Better Auth configuration.
 * Needs an EMPTY scratch Postgres (e.g. the PGlite socket from scripts/test-auth.ts), never production.
 * Usage: SCRATCH_DATABASE_URL=postgres://... tsx scripts/gen-auth-sql.ts
 */
import { writeFileSync } from 'node:fs'
import { getMigrations } from 'better-auth/db/migration'
import { authOptions } from '../server/auth.js'

const url = process.env.SCRATCH_DATABASE_URL
if (!url) throw new Error('Set SCRATCH_DATABASE_URL to an empty scratch database.')
const { compileMigrations } = await getMigrations(authOptions({ DATABASE_URL: url, BETTER_AUTH_SECRET: 'x'.repeat(32) }) as never)
const sql = await compileMigrations()
writeFileSync('db/migrations/002_auth.sql', `-- Generated from server/auth.ts by scripts/gen-auth-sql.ts (Better Auth tables).\n${sql}\n`)
console.log('Wrote db/migrations/002_auth.sql')
process.exit(0)
