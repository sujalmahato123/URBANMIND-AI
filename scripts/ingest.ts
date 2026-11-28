/** One-shot ingestion for GitHub Actions / cron. Needs DATA_GOV_IN_API_KEY and DATABASE_URL in the environment. */
import { getDb } from '../server/db.js'
import { runIngest } from '../server/ingest.js'

const db = await getDb(process.env)
if (!db) {
  console.error('DATABASE_URL is not set.')
  process.exit(1)
}
const r = await runIngest(db, process.env.DATA_GOV_IN_API_KEY || process.env.DATA_GOV_IN_API)
if (!r.ok) {
  console.error(`Ingestion failed: ${r.error}${r.upstreamStatus ? ` (upstream status ${r.upstreamStatus})` : ''}`)
  process.exit(1)
}
console.log(`Ingestion ok: fetched=${r.fetched} inserted=${r.inserted} duplicates=${r.duplicates} skipped=${r.skippedInvalid} stations=${r.stations} totalRows=${r.totals.total}`)
process.exit(0)
