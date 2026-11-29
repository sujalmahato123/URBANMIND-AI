/**
 * Server-side CPCB air-quality reader (data.gov.in "Real time Air Quality Index from various locations").
 * Server only: the API key is passed in by the caller and is never returned, logged, or put in an error message.
 */
const RESOURCE_ID = '3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69'
const ENDPOINT = `https://api.data.gov.in/resource/${RESOURCE_ID}`
export const SOURCE = 'CPCB via data.gov.in (Real time Air Quality Index from various locations)'
export const CITY = 'Kolkata'
/** Pollutants this backend stores and serves. Only these two are verified for the UI; extend deliberately. */
export const POLLUTANTS = ['PM2.5', 'PM10'] as const
export type Pollutant = (typeof POLLUTANTS)[number]
/** The feed does not state units; CPCB publishes particulate matter in µg/m³. */
export const UNIT: Record<Pollutant, string> = { 'PM2.5': 'µg/m³', PM10: 'µg/m³' }
/** Readings above this are treated as instrument errors and dropped (CPCB itself excludes absurd values). */
const MAX_PLAUSIBLE = 1000

export interface Observation {
  stationId: string
  stationName: string
  city: string
  latitude: number | null
  longitude: number | null
  pollutant: Pollutant
  value: number
  minValue: number | null
  maxValue: number | null
  unit: string
  source: string
  /** ISO-8601 with +05:30 offset: the upstream observation time. */
  observedAt: string
}

export interface LiveStation {
  stationId: string
  /** Short display name, e.g. "Ballygunge". */
  name: string
  /** Name exactly as published by CPCB. */
  rawName: string
  lat: number | null
  lng: number | null
  pm25: number | null
  pm10: number | null
  pm25Ts: string | null
  pm10Ts: string | null
  /** Latest of the two timestamps. */
  ts: string | null
}

export interface AirLatestOk {
  ok: true
  source: string
  fetchedAt: string
  stations: LiveStation[]
  /** Overall AQI is not published by this feed and is not derived here. */
  aqi: null
  /** True when the live feed was unreachable and these are the latest readings stored in the database. */
  fromStore?: boolean
  /** Sanitised reason the live feed was not used (only with fromStore). */
  feedError?: string
}
export interface AirErr {
  ok: false
  status: number
  error: string
}
export interface FeedResult {
  ok: true
  observations: Observation[]
  stations: LiveStation[]
  skipped: number
}

interface FeedRecord {
  station?: string
  city?: string
  last_update?: string
  latitude?: string
  longitude?: string
  pollutant_id?: string
  min_value?: string
  max_value?: string
  avg_value?: string
}

/** "28-11-2026 01:00:00" (IST) -> "2026-11-28T01:00:00+05:30" */
export function istToIso(s: string): string | null {
  const m = /^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(s)
  if (!m) return null
  const iso = `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:${m[6]}+05:30`
  return Number.isNaN(Date.parse(iso)) ? null : iso
}
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
export const stationIdOf = (rawName: string) => `cpcb-${slugify(rawName)}`
const num = (s: string | undefined): number | null => {
  if (s === undefined || s === null || s === '' || s === 'NA') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}
/** Only accept coordinates that fall inside the Kolkata region; otherwise treat them as unverified. */
const coord = (lat: number | null, lng: number | null): [number, number] | [null, null] =>
  lat !== null && lng !== null && lat > 22 && lat < 23.2 && lng > 87.9 && lng < 88.8 ? [lat, lng] : [null, null]

/** Only a short upper-case error code (e.g. ECONNRESET) is exposed, never the message, URL or key. */
function errorCode(e: unknown): string {
  const x = e as { code?: unknown; cause?: { code?: unknown }; name?: unknown }
  const raw = [x?.cause?.code, x?.code, x?.name].find((v) => typeof v === 'string') as string | undefined
  return raw && /^[A-Za-z_0-9]{3,40}$/.test(raw) ? `: ${raw}` : ''
}

/** Fetches the feed and normalises it. Never throws; errors are sanitised (no key, no URL). */
export async function fetchKolkata(apiKey: string | undefined, fetchImpl: typeof fetch = fetch): Promise<FeedResult | AirErr> {
  if (!apiKey) return { ok: false, status: 500, error: 'Server is missing the data.gov.in API key.' }
  const url = new URL(ENDPOINT)
  url.searchParams.set('api-key', apiKey)
  url.searchParams.set('format', 'json')
  url.searchParams.set('limit', '500')
  url.searchParams.set('filters[city]', CITY)
  let res: Response
  try {
    res = await fetchImpl(url, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json' } })
  } catch (e) {
    return { ok: false, status: 502, error: `Could not reach the data.gov.in feed (network error or timeout${errorCode(e)}).` }
  }
  if (!res.ok) return { ok: false, status: res.status, error: `data.gov.in responded with HTTP ${res.status}.` }
  let body: { status?: string; message?: string; records?: FeedRecord[] }
  try {
    body = await res.json()
  } catch {
    return { ok: false, status: 502, error: 'data.gov.in returned a non-JSON response.' }
  }
  if (body.status === 'error') return { ok: false, status: 502, error: `data.gov.in error: ${String(body.message ?? 'unknown').slice(0, 80)}` }

  const observations: Observation[] = []
  const stations = new Map<string, LiveStation>()
  let skipped = 0
  for (const r of body.records ?? []) {
    const rawName = r.station?.trim()
    // Station names come from an external feed: accept only plain names (letters, digits, spaces and , . - ( ) & '), so feed text can never carry instructions or markup.
    if (rawName && !/^[A-Za-z0-9 ,.\-()&']{2,80}$/.test(rawName)) {
      skipped++
      continue
    }
    const pollutant = POLLUTANTS.find((p) => p === r.pollutant_id)
    if (!rawName || !pollutant || (r.city && r.city !== CITY)) continue
    const value = num(r.avg_value)
    const observedAt = istToIso(r.last_update ?? '')
    if (value === null || value < 0 || value > MAX_PLAUSIBLE || !observedAt) {
      skipped++
      continue
    }
    const [lat, lng] = coord(num(r.latitude), num(r.longitude))
    const stationId = stationIdOf(rawName)
    observations.push({
      stationId,
      stationName: rawName,
      city: CITY,
      latitude: lat,
      longitude: lng,
      pollutant,
      value,
      minValue: num(r.min_value),
      maxValue: num(r.max_value),
      unit: UNIT[pollutant],
      source: SOURCE,
      observedAt,
    })
    const st = stations.get(stationId) ?? { stationId, name: rawName.split(',')[0].trim(), rawName, lat, lng, pm25: null, pm10: null, pm25Ts: null, pm10Ts: null, ts: null }
    if (pollutant === 'PM2.5') [st.pm25, st.pm25Ts] = [value, observedAt]
    else [st.pm10, st.pm10Ts] = [value, observedAt]
    st.ts = [st.pm25Ts, st.pm10Ts].filter((x): x is string => !!x).sort().pop() ?? null
    stations.set(stationId, st)
  }
  return { ok: true, observations, stations: [...stations.values()].sort((a, b) => a.name.localeCompare(b.name)), skipped }
}

export async function getAirLatest(apiKey: string | undefined, fetchImpl: typeof fetch = fetch): Promise<AirLatestOk | AirErr> {
  const r = await fetchKolkata(apiKey, fetchImpl)
  if (!r.ok) return r
  if (r.stations.length === 0) return { ok: false, status: 502, error: 'No usable PM2.5/PM10 readings for Kolkata in the feed.' }
  return { ok: true, source: SOURCE, fetchedAt: new Date().toISOString(), stations: r.stations, aqi: null }
}
