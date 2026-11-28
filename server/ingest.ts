import { fetchKolkata } from './air.js'
import type { Db } from './db.js'
import { insertObservations, stats } from './store.js'

export interface IngestOk {
  ok: true
  fetched: number
  inserted: number
  duplicates: number
  skippedInvalid: number
  stations: number
  totals: Awaited<ReturnType<typeof stats>>
}
export interface IngestErr {
  ok: false
  error: string
  upstreamStatus?: number
}

/** Fetch the CPCB feed and store new observations. Shared by /api/ingest and the GitHub Actions script. */
export async function runIngest(db: Db, apiKey: string | undefined, fetchImpl?: typeof fetch): Promise<IngestOk | IngestErr> {
  const feed = await fetchKolkata(apiKey, fetchImpl)
  if (!feed.ok) return { ok: false, error: feed.error, upstreamStatus: feed.status }
  try {
    const inserted = await insertObservations(db, feed.observations)
    return { ok: true, fetched: feed.observations.length, inserted, duplicates: feed.observations.length - inserted, skippedInvalid: feed.skipped, stations: feed.stations.length, totals: await stats(db) }
  } catch {
    return { ok: false, error: 'Could not store observations.' }
  }
}
