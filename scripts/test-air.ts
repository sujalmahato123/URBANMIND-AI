/** Backend checks for the air pipeline. Run: npm run test:air  (uses a throwaway PGlite DB; real-feed part needs the key in .env.local) */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getDb } from '../server/db.js'
import { airHistory, airLatest, ingest } from '../server/handlers.js'
import { insertObservations } from '../server/store.js'
import { runIngest } from '../server/ingest.js'
import { migrate } from './migrate.js'
import { stationIdOf, type Observation } from '../server/air.js'

let failed = 0
const check = (name: string, ok: boolean, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
  if (!ok) failed++
}

const dir = mkdtempSync(join(tmpdir(), 'urbanmind-pg-'))
const env: Record<string, string | undefined> = { PGLITE_DIR: dir, CRON_SECRET: 'test-secret-value', DATA_GOV_IN_API_KEY: 'stub-key' }
const db = (await getDb(env))!
check('database opens', !!db)

// --- migrations
const first = await migrate(db)
const second = await migrate(db)
check('migrations apply once (air + auth tables)', first.length >= 1 && first[0] === '001_air_observations.sql' && second.length === 0, `first=${first} second=${second.length}`)

// --- stub feed
const rec = (station: string, pollutant: string, avg: string, last = '28-11-2026 01:00:00', lat = '22.5367507', lng = '88.3638022') => ({
  city: 'Kolkata', station, last_update: last, latitude: lat, longitude: lng, pollutant_id: pollutant, min_value: '1', max_value: '200', avg_value: avg,
})
const feed = (records: unknown[], status = 200): typeof fetch => (async () => new Response(JSON.stringify({ status: 'ok', records }), { status })) as unknown as typeof fetch
const good = [
  rec('Ballygunge, Kolkata - WBPCB', 'PM2.5', '114'),
  rec('Ballygunge, Kolkata - WBPCB', 'PM10', '126'),
  rec('Ballygunge, Kolkata - WBPCB', 'NO2', '83'), // stored since all pollutants are collected
  rec('Victoria, Kolkata - WBPCB', 'PM2.5', 'NA'), // missing value
  rec('Victoria, Kolkata - WBPCB', 'PM10', '-5'), // negative
  rec('Jadavpur, Kolkata - WBPCB', 'PM10', '99999'), // implausible
  rec('Jadavpur, Kolkata - WBPCB', 'PM2.5', '70', 'garbage'), // bad timestamp
  rec('Bidhannagar, Kolkata - WBPCB', 'PM2.5', '34', '28-11-2026 01:00:00', '0', '0'), // unverifiable coordinates
]
const bad = await ingest(env, undefined, feed(good))
check('ingest without token -> 401', bad.status === 401)
check('ingest wrong token -> 401', (await ingest(env, 'Bearer nope', feed(good))).status === 401)
check('ingest disabled when CRON_SECRET unset -> 503', (await ingest({ ...env, CRON_SECRET: undefined }, 'Bearer x', feed(good))).status === 503)

const auth = `Bearer ${env.CRON_SECRET}`
const r1 = (await ingest(env, auth, feed(good))).body as { inserted: number; fetched: number; skippedInvalid: number }
const r2 = (await ingest(env, auth, feed(good))).body as { inserted: number; duplicates: number }
check('first ingest stores every valid pollutant row (PM2.5, PM10, NO2, ...)', r1.inserted === 4 && r1.fetched === 4, JSON.stringify(r1))
check('invalid rows are skipped', r1.skippedInvalid === 4)
check('second ingest is idempotent (0 new rows)', r2.inserted === 0 && r2.duplicates === 4, JSON.stringify(r2))
const cnt = Number((await db.query<{ n: string }>('SELECT count(*) AS n FROM air_observations')).rows[0].n)
check('no duplicate rows in table', cnt === 4, `rows=${cnt}`)
const nullCoord = (await db.query<{ latitude: number | null }>(`SELECT latitude FROM air_observations WHERE station_id = $1`, [stationIdOf('Bidhannagar, Kolkata - WBPCB')])).rows[0]?.latitude
check('unverified coordinates stored as NULL', nullCoord === null)

// --- history windows (insert ages relative to now; observations are hourly with a gap)
const sid = 'cpcb-window-test'
const now = Date.now()
const mk = (hoursAgo: number, pollutant: 'PM2.5' | 'PM10', value: number): Observation => ({ stationId: sid, stationName: 'Ballygunge, Kolkata - WBPCB', city: 'Kolkata', latitude: 22.5, longitude: 88.3, pollutant, value, minValue: null, maxValue: null, unit: 'µg/m³', source: 's', averagingBasis: 'feed-rolling-window', observedAt: new Date(now - hoursAgo * 3600_000).toISOString() })
await insertObservations(db, [mk(2, 'PM2.5', 50), mk(2, 'PM10', 90), mk(5, 'PM2.5', 55), mk(11, 'PM2.5', 60), mk(20, 'PM2.5', 65), mk(40, 'PM2.5', 70), mk(60, 'PM2.5', 75)])
const h = async (hours: string) => (await airHistory(env, new URLSearchParams({ station: sid, hours }))).body as { count: number; readings: { ts: string; pm25: number | null; pm10: number | null }[]; forecast: { available: boolean }; naqi: { available: boolean } }
const [h12, h24, h48] = [await h('12'), await h('24'), await h('48')]
check('12h window excludes older rows', h12.count === 3, `count=${h12.count}`)
check('24h window', h24.count === 4, `count=${h24.count}`)
check('48h window', h48.count === 5, `count=${h48.count}`)
check('missing pollutant stays null (no interpolation)', h12.readings.some((x) => x.pm25 === 55 && x.pm10 === null))
check('readings sorted ascending', h48.readings.every((x, i, a) => i === 0 || a[i - 1].ts < x.ts))
check('NAQI and forecast reported unavailable', h12.naqi.available === false && h12.forecast.available === false)

// --- validation / injection
const status = async (q: Record<string, string>) => (await airHistory(env, new URLSearchParams(q))).status
check('rejects bad station', (await status({ station: "x'; DROP TABLE air_observations;--", hours: '12' })) === 400)
check('rejects bad hours', (await status({ station: sid, hours: '7' })) === 400)
check('table still exists after injection attempt', Number((await db.query<{ n: string }>('SELECT count(*) AS n FROM air_observations')).rows[0].n) > 0)
check('no database -> 503', (await airHistory({}, new URLSearchParams({ station: sid, hours: '12' }))).status === 503)

// --- upstream failures are sanitised
const key = 'SECRET-KEY-123'
const failFetch = (async () => { throw new Error(`boom https://x?api-key=${key}`) }) as unknown as typeof fetch
const e1 = await airLatest({ DATA_GOV_IN_API_KEY: key }, failFetch)
const e2 = await airLatest({ DATA_GOV_IN_API_KEY: key }, feed([], 403))
const e3 = await airLatest({})
check('network error is sanitised', e1.status === 502 && !JSON.stringify(e1.body).includes(key))
check('upstream 403 passes status, no key', e2.status === 403 && !JSON.stringify(e2.body).includes(key))
check('missing key reported', e3.status === 500)
check('empty feed -> clear error', (await airLatest({ DATA_GOV_IN_API_KEY: key }, feed([]))).status === 502)

// --- fallback to stored readings when the feed is unreachable
const fb = await airLatest({ ...env, DATA_GOV_IN_API_KEY: key }, failFetch)
const fbBody = fb.body as { ok: boolean; fromStore?: boolean; feedError?: string; stations: { name: string; pm25: number | null }[] }
check('feed down + stored data -> 200 from store', fb.status === 200 && fbBody.fromStore === true && fbBody.stations.length > 0, `stations=${fbBody.stations?.length}`)
check('fallback reports sanitised feed error, no key', !JSON.stringify(fb.body).includes(key) && !!fbBody.feedError)
check('feed down + no database -> 502', (await airLatest({ DATA_GOV_IN_API_KEY: key }, failFetch)).status === 502)
const viaScript = await runIngest(db, undefined)
check('runIngest without key fails cleanly', viaScript.ok === false)
const emptyDb = (await airLatest({ DATA_GOV_IN_API_KEY: key, PGLITE_DIR: join(dir, 'empty') }, failFetch)).status
check('feed down + empty database -> 502', emptyDb === 502)

// --- real feed (optional)
const realKey = process.env.DATA_GOV_IN_API_KEY || process.env.DATA_GOV_IN_API
if (realKey) {
  const real = { ...env, DATA_GOV_IN_API_KEY: realKey }
  const a = (await ingest(real, auth)).body as { ok: boolean; inserted: number; fetched: number; stations: number }
  const b = (await ingest(real, auth)).body as { inserted: number }
  check('real feed: ingest #1 stored rows', a.ok && a.inserted > 0, `fetched=${a.fetched} inserted=${a.inserted} stations=${a.stations}`)
  check('real feed: ingest #2 inserted 0 (idempotent)', b.inserted === 0)
  const live = (await airLatest(real)).body as { ok: boolean; stations: { name: string; pm25: number | null; pm10: number | null; lat: number | null; ts: string | null }[] }
  check('real feed: stations discovered', live.ok && live.stations.length > 0, live.stations.map((s) => `${s.name}[${s.pm25}/${s.pm10}]`).join(', '))
  check('real feed: all stations have verified coordinates', live.stations.every((s) => s.lat !== null))
} else console.log('SKIP  real feed (no key in env)')

rmSync(dir, { recursive: true, force: true })
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
