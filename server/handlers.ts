import { timingSafeEqual } from 'node:crypto'
import { fetchKolkata, getAirLatest, SOURCE } from './air.js'
import { getDb } from './db.js'
import { countHours, getHistory, insertObservations, stats } from './store.js'
import { forecastReadiness, NAQI_UNAVAILABLE } from './readiness.js'

export type Env = Record<string, string | undefined>
export interface Out {
  status: number
  body: unknown
  headers?: Record<string, string>
}
const apiKey = (env: Env) => env.DATA_GOV_IN_API_KEY || env.DATA_GOV_IN_API
const err = (status: number, error: string): Out => ({ status, body: { ok: false, status, error } })

/** GET /api/air — latest real reading per Kolkata station, straight from the CPCB feed. */
export async function airLatest(env: Env, fetchImpl?: typeof fetch): Promise<Out> {
  const out = await getAirLatest(apiKey(env), fetchImpl)
  if (!out.ok) return { status: out.status, body: out }
  return { status: 200, body: out, headers: { 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } }
}

const STATION_RE = /^cpcb-[a-z0-9-]{1,100}$/
const WINDOWS = [12, 24, 48]

/** GET /api/air/history?station=<id>&hours=12|24|48 — stored real observations only. */
export async function airHistory(env: Env, query: URLSearchParams): Promise<Out> {
  const station = query.get('station') ?? ''
  const hours = Number(query.get('hours') ?? '24')
  if (!STATION_RE.test(station)) return err(400, 'Invalid station id.')
  if (!WINDOWS.includes(hours)) return err(400, 'hours must be 12, 24 or 48.')
  let db
  try {
    db = await getDb(env)
  } catch {
    return err(503, 'Database connection failed.')
  }
  if (!db) return err(503, 'Database is not configured.')
  try {
    const readings = await getHistory(db, station, hours)
    const observedHours = await countHours(db, station)
    return {
      status: 200,
      body: { ok: true, stationId: station, windowHours: hours, timezone: 'Asia/Kolkata', source: SOURCE, unit: 'µg/m³', count: readings.length, readings, naqi: NAQI_UNAVAILABLE, forecast: forecastReadiness(observedHours) },
      headers: { 'cache-control': 'public, s-maxage=120, stale-while-revalidate=300' },
    }
  } catch {
    return err(500, 'Could not read stored observations.')
  }
}

function authorised(env: Env, header: string | undefined): boolean {
  const secret = env.CRON_SECRET
  if (!secret || !header) return false // never open when the secret is unset
  const a = Buffer.from(header)
  const b = Buffer.from(`Bearer ${secret}`)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** GET /api/ingest — fetch the feed and store new observations. Requires `Authorization: Bearer $CRON_SECRET`. */
export async function ingest(env: Env, authHeader: string | undefined, fetchImpl?: typeof fetch): Promise<Out> {
  if (!env.CRON_SECRET) return err(503, 'Ingestion is disabled: CRON_SECRET is not configured.')
  if (!authorised(env, authHeader)) return err(401, 'Unauthorized.')
  let db
  try {
    db = await getDb(env)
  } catch {
    return err(503, 'Database connection failed.')
  }
  if (!db) return err(503, 'Database is not configured.')
  const feed = await fetchKolkata(apiKey(env), fetchImpl)
  if (!feed.ok) return { status: feed.status === 500 ? 500 : 502, body: { ok: false, error: feed.error, upstreamStatus: feed.status } }
  try {
    const inserted = await insertObservations(db, feed.observations)
    return { status: 200, body: { ok: true, fetched: feed.observations.length, inserted, duplicates: feed.observations.length - inserted, skippedInvalid: feed.skipped, stations: feed.stations.length, totals: await stats(db) } }
  } catch {
    return err(500, 'Could not store observations.')
  }
}
