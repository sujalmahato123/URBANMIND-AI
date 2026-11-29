import type { Db } from './db.js'
import { finishStation, isPollutant, type LiveStation, type Observation, type Pollutant } from './air.js'

/** Inserts observations; duplicates (station, pollutant, observed_at) are ignored. Returns how many rows were new. */
export async function insertObservations(db: Db, obs: Observation[]): Promise<number> {
  let inserted = 0
  const CHUNK = 100
  for (let i = 0; i < obs.length; i += CHUNK) {
    const part = obs.slice(i, i + CHUNK)
    const params: unknown[] = []
    const tuples = part.map((o) => {
      const base = params.length
      params.push(o.stationId, o.stationName, o.city, o.latitude, o.longitude, o.pollutant, o.value, o.minValue, o.maxValue, o.unit, o.source, o.observedAt, o.averagingBasis)
      return `(${Array.from({ length: 13 }, (_, k) => `$${base + k + 1}`).join(',')})`
    })
    const r = await db.query(
      `INSERT INTO air_observations (station_id, station_name, city, latitude, longitude, pollutant, value, min_value, max_value, unit, source, observed_at, averaging_basis)
       VALUES ${tuples.join(',')}
       ON CONFLICT (station_id, pollutant, observed_at) DO NOTHING
       RETURNING id`,
      params,
    )
    inserted += r.rows.length
  }
  return inserted
}

export interface HistoryPoint {
  ts: string
  pm25: number | null
  pm10: number | null
}

/** Stored PM2.5/PM10 observations for one station in the last `hours` hours, merged per timestamp. Missing values stay null. */
export async function getHistory(db: Db, stationId: string, hours: number, now = new Date()): Promise<HistoryPoint[]> {
  const from = new Date(now.getTime() - hours * 3600_000).toISOString()
  const r = await db.query<{ observed_at: Date | string; pollutant: string; value: number }>(
    `SELECT observed_at, pollutant, value FROM air_observations
     WHERE station_id = $1 AND observed_at >= $2 AND observed_at <= $3 AND pollutant = ANY($4)
     ORDER BY observed_at ASC`,
    [stationId, from, now.toISOString(), ['PM2.5', 'PM10']],
  )
  const byTs = new Map<string, HistoryPoint>()
  for (const row of r.rows) {
    const ts = new Date(row.observed_at).toISOString()
    const p = byTs.get(ts) ?? { ts, pm25: null, pm10: null }
    if (row.pollutant === 'PM2.5') p.pm25 = Number(row.value)
    else if (row.pollutant === 'PM10') p.pm10 = Number(row.value)
    byTs.set(ts, p)
  }
  return [...byTs.values()]
}

export async function stats(db: Db): Promise<{ total: number; stations: number; first: string | null; last: string | null }> {
  const r = await db.query<{ total: string; stations: string; first: Date | null; last: Date | null }>(
    `SELECT count(*) AS total, count(DISTINCT station_id) AS stations, min(observed_at) AS first, max(observed_at) AS last FROM air_observations`,
  )
  const x = r.rows[0]
  return { total: Number(x.total), stations: Number(x.stations), first: x.first ? new Date(x.first).toISOString() : null, last: x.last ? new Date(x.last).toISOString() : null }
}

/** Number of distinct hourly timestamps stored for a station (any pollutant). */
export async function countHours(db: Db, stationId: string): Promise<number> {
  const r = await db.query<{ n: string }>(`SELECT count(DISTINCT observed_at) AS n FROM air_observations WHERE station_id = $1`, [stationId])
  return Number(r.rows[0]?.n ?? 0)
}

/** Latest stored reading of every pollutant per station, shaped like the live feed result (used when the feed is unreachable). */
export async function latestStations(db: Db): Promise<LiveStation[]> {
  const r = await db.query<{ station_id: string; station_name: string; latitude: number | null; longitude: number | null; pollutant: string; value: number; unit: string; min_value: number | null; max_value: number | null; observed_at: Date | string }>(
    `SELECT DISTINCT ON (station_id, pollutant) station_id, station_name, latitude, longitude, pollutant, value, unit, min_value, max_value, observed_at
     FROM air_observations ORDER BY station_id, pollutant, observed_at DESC`,
  )
  const m = new Map<string, Omit<LiveStation, 'pm25' | 'pm10' | 'pm25Ts' | 'pm10Ts' | 'ts' | 'aqi'>>()
  for (const x of r.rows) {
    if (!isPollutant(x.pollutant)) continue
    const st = m.get(x.station_id) ?? { stationId: x.station_id, name: x.station_name.split(',')[0].trim(), rawName: x.station_name, lat: x.latitude, lng: x.longitude, pollutants: {} }
    st.pollutants[x.pollutant as Pollutant] = { value: Number(x.value), unit: 'unverified', ts: new Date(x.observed_at).toISOString(), min: x.min_value === null ? null : Number(x.min_value), max: x.max_value === null ? null : Number(x.max_value) }
    m.set(x.station_id, st)
  }
  return [...m.values()].map(finishStation).sort((a, b) => a.name.localeCompare(b.name))
}
