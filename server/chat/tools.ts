import { AREAS } from '../../src/data/fixtures.js'
import { NOISE_LIMITS } from '../../src/lib/scales.js'
import { demoProvider } from '../../src/services/demoProvider.js'
import { AQI_METHOD, type LiveStation } from '../air.js'

/** The feed publishes no unit, so values are never labelled µg/m³ here. */
export const FEED_UNIT = 'feed value, unit unverified'
import { getDb, type Db } from '../db.js'
import { airLatest, type Env } from '../handlers.js'
import { forecastReadiness } from '../readiness.js'
import { countHours, getHistory } from '../store.js'
import type { ChatModule, Freshness, ToolResult } from './types.js'

export interface Ctx {
  env: Env
  /** Injected in tests; production uses the real network. */
  fetchImpl?: typeof fetch
  now?: () => number
}
const nowMs = (c: Ctx) => (c.now ? c.now() : Date.now())
const IST_MS = 5.5 * 3600_000

/** Defence in depth: chat code can only ever run SELECT statements, whatever it is asked. */
export function readOnly(db: Db): Db {
  return {
    query: (sql, params) => {
      if (!/^\s*select\b/i.test(sql) || /;\s*\S/.test(sql)) throw new Error('Chat database access is read-only.')
      return db.query(sql, params)
    },
  }
}

/** CPCB publishes hourly averages and is typically about an hour behind, so up to 2 h is "fresh", up to 6 h "delayed". */
export function freshnessOf(observedIso: string | null, now: number): Freshness {
  if (!observedIso) return 'unknown'
  const ageH = (now - Date.parse(observedIso)) / 3600_000
  return ageH <= 2 ? 'fresh' : ageH <= 6 ? 'delayed' : 'stale'
}

/* ------------------------------ locations ------------------------------ */
const ZONE_ALIASES: [string, RegExp][] = [
  ['sector-v', /sector ?v\b|sector 5|it hub/],
  ['nalban', /nalban|wetland/],
  ['amri', /\bamri\b/],
  ['salt-lake', /salt ?lake/],
  ['esplanade', /esplanade|park street|chowringhee/],
  ['ballygunge', /ballygunge|\bbally\b|gariahat/],
  ['jadavpur', /jadavpur/],
  ['howrah', /howrah/],
  ['dum-dum', /dum ?dum/],
  ['new-town', /new ?town|rajarhat/],
]
export const findZone = (q: string) => {
  const id = ZONE_ALIASES.find(([, re]) => re.test(q.toLowerCase()))?.[0]
  return id ? AREAS.find((a) => a.id === id) ?? null : null
}
const km = (a: [number, number], b: [number, number]) => {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b[0] - a[0])
  const dLng = rad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export type AirResolution =
  | { kind: 'station'; station: LiveStation }
  | { kind: 'ambiguous'; options: LiveStation[] }
  | { kind: 'no-station'; zoneName: string; nearest: { station: LiveStation; km: number } | null }
  | { kind: 'none' }

/** Resolves a place name to a verified CPCB station by name only. A nearby station is offered, never substituted. */
export function resolveAirLocation(query: string, stations: LiveStation[]): AirResolution {
  const q = query.toLowerCase()
  const hit = stations.filter((s) => {
    const full = s.name.toLowerCase()
    const two = full.split(' ').slice(0, 2).join(' ')
    return q.includes(full) || q.includes(two)
  })
  if (hit.length === 1) return { kind: 'station', station: hit[0] }
  if (hit.length > 1) return { kind: 'ambiguous', options: hit }
  if (/rabindra/.test(q)) return { kind: 'ambiguous', options: stations.filter((s) => /rabindra/i.test(s.name)) }
  const zone = findZone(q)
  if (zone) {
    const named = stations.find((s) => q.includes(s.name.toLowerCase()) || s.name.toLowerCase().includes(zone.name.toLowerCase().split(' ')[0]))
    if (named) return { kind: 'station', station: named }
    const withCoords = stations.filter((s) => s.lat !== null && s.lng !== null)
    const nearest = withCoords.map((s) => ({ station: s, km: km([zone.lat, zone.lng], [s.lat as number, s.lng as number]) })).sort((a, b) => a.km - b.km)[0] ?? null
    return { kind: 'no-station', zoneName: zone.name, nearest }
  }
  return { kind: 'none' }
}

/* ------------------------------- air data ------------------------------- */
interface AirLoad {
  ok: boolean
  stations: LiveStation[]
  fromStore: boolean
  feedError?: string
  source: string
  error?: string
  retrievedAt: string
}
let airCache: { at: number; value: AirLoad } | null = null

/** Same code path as GET /api/air (live CPCB feed, falling back to the latest stored readings), cached for 60 s. */
export async function loadAir(c: Ctx): Promise<AirLoad> {
  const t = nowMs(c)
  if (!c.fetchImpl && airCache && t - airCache.at < 60_000) return airCache.value
  const out = await airLatest(c.env, c.fetchImpl)
  const b = out.body as { ok: boolean; stations?: LiveStation[]; fromStore?: boolean; feedError?: string; source?: string; error?: string }
  const value: AirLoad = b.ok
    ? { ok: true, stations: b.stations ?? [], fromStore: !!b.fromStore, feedError: b.feedError, source: b.source ?? 'CPCB via data.gov.in', retrievedAt: new Date(t).toISOString() }
    : { ok: false, stations: [], fromStore: false, source: 'CPCB via data.gov.in', error: b.error ?? 'Air data is unavailable.', retrievedAt: new Date(t).toISOString() }
  if (!c.fetchImpl) airCache = { at: t, value }
  return value
}
export const clearAirCache = () => {
  airCache = null
}

const airBase = (c: Ctx, tool: string): Omit<ToolResult, 'location' | 'station' | 'readings'> => ({
  tool,
  ok: true,
  module: 'air',
  source: 'CPCB via data.gov.in (rolling-window averages, updated hourly)',
  observedAt: null,
  retrievedAt: new Date(nowMs(c)).toISOString(),
  freshness: 'unknown',
  availability: 'unavailable',
  dataKind: 'observed',
  verified: true,
  notes: [],
})

const stationResult = (c: Ctx, a: AirLoad, s: LiveStation, query: string | null, tool: string): ToolResult => {
  const base = airBase(c, tool)
  const observedAt = s.ts
  const have = [s.pm25, s.pm10].filter((v) => v !== null).length
  const q = s.aqi
  const notes = [
    q.withheld ?? (q.aqi !== null ? AQI_METHOD : `Not enough valid pollutants to calculate the CPCB AQI (${q.missing.filter((m) => /Needs/.test(m)).join('; ') || 'insufficient valid pollutants'}).`),
    'Pollutant values are source observations exactly as the CPCB/data.gov.in feed publishes them; the feed does not document their unit or averaging period.',
  ]
  if (a.fromStore) notes.push('The live CPCB feed could not be reached, so this is the latest stored observation, not a live reading.')
  const others = (['NO2', 'SO2', 'NH3', 'O3', 'CO'] as const).flatMap((k) => (s.pollutants[k] ? [{ metric: k, value: s.pollutants[k]!.value, unit: s.pollutants[k]!.unit === 'unverified' ? FEED_UNIT : s.pollutants[k]!.unit }] : []))
  return {
    ...base,
    source: a.fromStore ? 'CPCB via data.gov.in, stored copy' : base.source,
    location: { query, resolved: s.name, matched: true },
    station: s.rawName,
    readings: [
      { metric: 'PM2.5', value: s.pm25, unit: FEED_UNIT },
      { metric: 'PM10', value: s.pm10, unit: FEED_UNIT },
      ...others,
      { metric: 'Overall AQI', value: q.aqi, unit: q.category ?? '' },
      { metric: 'Dominant pollutant', value: q.dominantPollutant, unit: '' },
    ],
    observedAt,
    freshness: freshnessOf(observedAt, nowMs(c)),
    availability: have === 2 ? 'available' : have === 1 ? 'partial' : 'unavailable',
    notes,
    extra: { lat: s.lat, lng: s.lng, pm25Ts: s.pm25Ts, pm10Ts: s.pm10Ts, aqi: q, aqiOfficial: false },
  }
}

const airDown = (c: Ctx, tool: string, query: string | null, error: string): ToolResult => ({
  ...airBase(c, tool),
  ok: false,
  location: { query, resolved: null, matched: false },
  station: null,
  readings: [],
  availability: 'unavailable',
  error,
  notes: [error],
})

/** get_air_quality(location): latest verified PM readings for one station, or every station when location is null. */
export async function getAirQuality(c: Ctx, location: string | null): Promise<ToolResult[]> {
  const a = await loadAir(c)
  if (!a.ok) return [airDown(c, 'get_air_quality', location, a.error ?? 'Air data is unavailable.')]
  if (!location) return a.stations.map((s) => stationResult(c, a, s, null, 'get_air_quality'))
  const r = resolveAirLocation(location, a.stations)
  if (r.kind === 'station') return [stationResult(c, a, r.station, location, 'get_air_quality')]
  const base = airBase(c, 'get_air_quality')
  if (r.kind === 'ambiguous')
    return [{ ...base, ok: false, location: { query: location, resolved: null, matched: false }, station: null, readings: [], availability: 'unavailable', notes: ['Location is ambiguous.'], extra: { options: r.options.map((s) => s.name) } }]
  if (r.kind === 'no-station')
    return [
      {
        ...base,
        ok: false,
        location: { query: location, resolved: r.zoneName, matched: false },
        station: null,
        readings: [],
        availability: 'unavailable',
        notes: [`No verified CPCB monitoring station is named for ${r.zoneName}.`],
        extra: { nearest: r.nearest ? { name: r.nearest.station.name, km: Math.round(r.nearest.km * 10) / 10 } : null, stations: a.stations.map((s) => s.name) },
      },
    ]
  return [{ ...base, ok: false, location: { query: location, resolved: null, matched: false }, station: null, readings: [], availability: 'unavailable', notes: ['Unknown location.'], extra: { stations: a.stations.map((s) => s.name) } }]
}

/** Parses a time range such as "12h", "24 hours", "2 days", "7d" into hours (max 30 days). */
export function parseRange(text: string): number | null {
  const m = /(\d{1,3})\s*(h|hr|hrs|hour|hours|d|day|days|week|weeks)\b/i.exec(text)
  if (!m) return null
  const n = Number(m[1])
  const unit = m[2].toLowerCase()
  const h = unit.startsWith('h') ? n : unit.startsWith('d') ? n * 24 : n * 168
  return Math.min(720, Math.max(1, h))
}

const stat = (xs: number[]) => (xs.length ? { min: Math.min(...xs), max: Math.max(...xs), avg: Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 } : null)
function trendOf(xs: number[]): 'rising' | 'falling' | 'stable' | 'insufficient' {
  if (xs.length < 4) return 'insufficient'
  const h = Math.floor(xs.length / 2)
  const a = xs.slice(0, h).reduce((s, v) => s + v, 0) / h
  const b = xs.slice(xs.length - h).reduce((s, v) => s + v, 0) / h
  const d = (b - a) / Math.max(1, a)
  return d > 0.1 ? 'rising' : d < -0.1 ? 'falling' : 'stable'
}

/* ----------------------------- demo-backed modules ----------------------------- */
const SIM_SOURCE = 'UrbanMind console values (illustrative model, no live sensor connected)'
const NEEDS: Record<Exclude<ChatModule, 'air'>, string> = {
  traffic: 'a live road-traffic data provider (for example a traffic API with congestion, speed and travel time per corridor)',
  noise: 'a verified noise-monitoring network (calibrated dB(A) sensors with timestamps)',
  green: 'a satellite vegetation feed (for example Sentinel-2 NDVI with observation dates)',
}
const istHour = (c: Ctx) => new Date(nowMs(c) + IST_MS).getUTCHours()

const simBase = (c: Ctx, tool: string, module: Exclude<ChatModule, 'air'>, query: string | null, zoneName: string | null, matched: boolean): ToolResult => ({
  tool,
  ok: true,
  module,
  location: { query, resolved: zoneName, matched },
  station: null,
  readings: [],
  source: SIM_SOURCE,
  observedAt: null,
  retrievedAt: new Date(nowMs(c)).toISOString(),
  freshness: 'unknown',
  availability: 'simulated_only',
  dataKind: 'simulated',
  verified: false,
  notes: [`Live ${module === 'green' ? 'green-space' : module} data is not connected. Required integration: ${NEEDS[module]}.`],
})
const noZone = (c: Ctx, tool: string, module: Exclude<ChatModule, 'air'>, q: string | null): ToolResult => ({
  ...simBase(c, tool, module, q, null, false),
  ok: false,
  availability: 'unavailable',
  notes: ['Unknown or missing Kolkata area.'],
  extra: { areas: AREAS.map((a) => a.name) },
})

const lastObserved = (rs: { ts: string; kind: string; values: Record<string, number | null> }[], key: string) => {
  for (let i = rs.length - 1; i >= 0; i--) if (rs[i].kind === 'observed' && rs[i].values[key] != null) return { ts: rs[i].ts, v: rs[i].values[key] as number, i }
  return null
}

export async function getTrafficConditions(c: Ctx, location: string | null): Promise<ToolResult> {
  const z = location ? findZone(location) : null
  if (!z) return noZone(c, 'get_traffic_conditions', 'traffic', location)
  const d = await demoProvider.getTraffic(z.id, 12)
  const lo = lastObserved(d.readings, 'congestion')
  const prev = d.readings[(lo?.i ?? 0) - 3]?.values.congestion ?? null
  return {
    ...simBase(c, 'get_traffic_conditions', 'traffic', location, z.name, true),
    station: d.selected.name,
    readings: [
      { metric: 'Congestion index', value: d.selected.congestion, unit: '/100' },
      { metric: 'Average speed', value: d.selected.speedKph, unit: 'km/h' },
      { metric: 'Travel delay', value: null, unit: '' },
    ],
    observedAt: lo?.ts ?? null,
    extra: { corridor: d.selected.name, trendVsThreeHoursAgo: prev !== null && lo ? (lo.v > prev + 5 ? 'rising' : lo.v < prev - 5 ? 'falling' : 'steady') : null },
  }
}

export async function getNoiseLevels(c: Ctx, location: string | null): Promise<ToolResult> {
  const z = location ? findZone(location) : null
  if (!z) return noZone(c, 'get_noise_levels', 'noise', location)
  const d = await demoProvider.getNoise(z.id, 12)
  const lo = lastObserved(d.readings, 'db')
  const h = istHour(c)
  const day = h >= 6 && h < 22
  const lim = NOISE_LIMITS[z.noiseClass]
  return {
    ...simBase(c, 'get_noise_levels', 'noise', location, z.name, true),
    station: d.selected.name,
    readings: [
      { metric: 'Latest sound level', value: lo?.v ?? null, unit: 'dB(A)' },
      { metric: `Applicable limit (${day ? 'day, 06:00-22:00' : 'night, 22:00-06:00'}, ${z.noiseClass} zone)`, value: day ? lim.day : lim.night, unit: 'dB(A)' },
    ],
    observedAt: lo?.ts ?? null,
    extra: { zoneClass: z.noiseClass, dayLeq: d.selected.dayDb, eveningLeq: d.selected.eveningDb },
  }
}

export async function getGreenSpaceData(c: Ctx, location: string | null): Promise<ToolResult> {
  const z = location ? findZone(location) : null
  if (!z) return noZone(c, 'get_green_space_data', 'green', location)
  const d = await demoProvider.getGreen(z.id, 12)
  const first = d.readings.find((r) => r.values.ndvi != null)
  const last = lastObserved(d.readings, 'ndvi')
  return {
    ...simBase(c, 'get_green_space_data', 'green', location, z.name, true),
    station: d.selected.name,
    readings: [
      { metric: 'Vegetation coverage', value: d.selected.coveragePct, unit: '%' },
      { metric: 'NDVI', value: d.selected.ndvi, unit: '' },
    ],
    observedAt: last?.ts ?? null,
    extra: { imageryDate: d.selected.imageryDate, ndviChange12m: first && last ? Math.round((last.v - (first.values.ndvi as number)) * 100) / 100 : null },
  }
}

/** Ranked simulated overview (used only when someone asks "which area has the most ..." for traffic, noise or green). */
export async function rankModule(c: Ctx, module: Exclude<ChatModule, 'air'>, highest: boolean): Promise<ToolResult> {
  const ov = await demoProvider.getOverview()
  const key = module === 'traffic' ? 'traffic' : module === 'noise' ? 'noiseDb' : 'coveragePct'
  const ranked = ov.rows.filter((r) => r[key] !== null).sort((a, b) => ((b[key] as number) - (a[key] as number)) * (highest ? 1 : -1))
  const unit = module === 'traffic' ? '/100' : module === 'noise' ? 'dB(A)' : '%'
  return {
    ...simBase(c, 'get_historical_data', module, null, null, true),
    readings: ranked.slice(0, 3).map((r) => ({ metric: r.area.name, value: r[key] as number, unit })),
    observedAt: new Date(Math.floor((nowMs(c) + IST_MS) / 3600_000) * 3600_000 - IST_MS).toISOString(),
    extra: { rankedBy: highest ? 'highest' : 'lowest' },
  }
}

/* ------------------------------- history ------------------------------- */
export async function getHistoricalData(c: Ctx, module: ChatModule, location: string | null, hours: number): Promise<ToolResult> {
  const hrs = Math.min(720, Math.max(1, Math.round(hours)))
  if (module !== 'air') {
    const z = location ? findZone(location) : null
    if (!z) return noZone(c, 'get_historical_data', module, location)
    const win = Math.min(48, hrs)
    const key = module === 'traffic' ? 'congestion' : module === 'noise' ? 'db' : 'ndvi'
    const d = module === 'traffic' ? await demoProvider.getTraffic(z.id, win) : module === 'noise' ? await demoProvider.getNoise(z.id, win) : await demoProvider.getGreen(z.id, 12)
    const xs = d.readings.filter((r) => r.kind === 'observed' && r.values[key] != null).map((r) => r.values[key] as number)
    const s = stat(xs)
    return {
      ...simBase(c, 'get_historical_data', module, location, z.name, true),
      readings: s ? [{ metric: 'Minimum', value: s.min, unit: '' }, { metric: 'Maximum', value: s.max, unit: '' }, { metric: 'Average', value: s.avg, unit: '' }] : [],
      observedAt: d.readings.filter((r) => r.kind === 'observed').slice(-1)[0]?.ts ?? null,
      extra: { points: xs.length, trend: trendOf(xs), windowHours: module === 'green' ? null : win, cappedAtHours: hrs > 48 && module !== 'green' ? 48 : null },
    }
  }
  const a = await loadAir(c)
  if (!a.ok) return airDown(c, 'get_historical_data', location, a.error ?? 'Air data is unavailable.')
  const r = location ? resolveAirLocation(location, a.stations) : ({ kind: 'none' } as AirResolution)
  const base = airBase(c, 'get_historical_data')
  if (r.kind !== 'station')
    return { ...base, ok: false, location: { query: location, resolved: r.kind === 'no-station' ? r.zoneName : null, matched: false }, station: null, readings: [], availability: 'unavailable', notes: [r.kind === 'ambiguous' ? 'Location is ambiguous.' : 'A verified monitoring station is needed for history.'], extra: { options: a.stations.map((s) => s.name), nearest: r.kind === 'no-station' && r.nearest ? { name: r.nearest.station.name, km: Math.round(r.nearest.km * 10) / 10 } : null } }
  let db: Db | null = null
  try {
    const raw = await getDb(c.env)
    db = raw ? readOnly(raw) : null
  } catch {
    db = null
  }
  if (!db) return { ...base, ok: false, location: { query: location, resolved: r.station.name, matched: true }, station: r.station.rawName, readings: [], availability: 'unavailable', error: 'The observation database is not reachable right now.', notes: ['The observation database is not reachable right now.'] }
  try {
    const hist = await getHistory(db, r.station.stationId, hrs, new Date(nowMs(c)))
    const total = await countHours(db, r.station.stationId)
    const pm25 = hist.map((p) => p.pm25).filter((v): v is number => v !== null)
    const pm10 = hist.map((p) => p.pm10).filter((v): v is number => v !== null)
    const s25 = stat(pm25)
    const s10 = stat(pm10)
    const last = hist[hist.length - 1] ?? null
    const readings = [
      ...(s25 ? [{ metric: 'PM2.5 minimum', value: s25.min, unit: FEED_UNIT }, { metric: 'PM2.5 maximum', value: s25.max, unit: FEED_UNIT }, { metric: 'PM2.5 average', value: s25.avg, unit: FEED_UNIT }] : []),
      ...(s10 ? [{ metric: 'PM10 minimum', value: s10.min, unit: FEED_UNIT }, { metric: 'PM10 maximum', value: s10.max, unit: FEED_UNIT }, { metric: 'PM10 average', value: s10.avg, unit: FEED_UNIT }] : []),
    ]
    const notes: string[] = []
    if (hist.length === 0) notes.push('No stored observations in this window yet; collection is in progress.')
    else if (hist.length < Math.min(hrs, 4)) notes.push('Only a few stored readings exist, so no trend can be shown.')
    return {
      ...base,
      location: { query: location, resolved: r.station.name, matched: true },
      station: r.station.rawName,
      readings,
      observedAt: last?.ts ?? null,
      freshness: freshnessOf(last?.ts ?? null, nowMs(c)),
      availability: hist.length === 0 ? 'unavailable' : hist.length < Math.min(hrs, 4) ? 'partial' : 'available',
      dataKind: 'observed',
      notes,
      source: 'CPCB observations stored in the UrbanMind database',
      extra: { windowHours: hrs, points: hist.length, storedHoursTotal: total, trendPm25: trendOf(pm25), trendPm10: trendOf(pm10), forecast: forecastReadiness(total) },
    }
  } catch {
    return { ...base, ok: false, location: { query: location, resolved: r.station.name, matched: true }, station: r.station.rawName, readings: [], availability: 'unavailable', error: 'Stored observations could not be read.', notes: ['Stored observations could not be read.'] }
  }
}

/* ------------------------------- locations ------------------------------- */
export async function getAvailableLocations(c: Ctx, module: ChatModule): Promise<ToolResult> {
  if (module === 'air') {
    const a = await loadAir(c)
    const base = airBase(c, 'get_available_locations')
    if (!a.ok) return airDown(c, 'get_available_locations', null, a.error ?? 'Air data is unavailable.')
    return { ...base, location: { query: null, resolved: null, matched: true }, station: null, readings: [], availability: 'available', observedAt: a.stations.map((s) => s.ts).filter(Boolean).sort().pop() ?? null, freshness: 'unknown', extra: { locations: a.stations.map((s) => s.name) } }
  }
  return { ...simBase(c, 'get_available_locations', module, null, null, true), extra: { locations: AREAS.map((a) => a.name) } }
}
