/**
 * Server-side CPCB air-quality reader (data.gov.in "Real time Air Quality Index from various locations").
 * Server only: the API key is passed in by the caller and is never returned, logged, or put in an error message.
 *
 * What the feed is: one record per station and pollutant with `last_update` (hourly) and min/max/avg values. Stored data shows
 * min/max stay constant for many hours and avg moves by small steps, so these are aggregates over a rolling window, not
 * instantaneous readings. The window length is not documented (observed to be at least ~19 h; CPCB practice is 24 h).
 */
import { AQI_WITHHELD_REASON, computeAqi, FEED_SEMANTICS_VERIFIED, type AqiInput, type AqiPollutant, type AqiResult } from './aqi.js'

const RESOURCE_ID = '3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69'
const ENDPOINT = `https://api.data.gov.in/resource/${RESOURCE_ID}`
export const SOURCE = 'CPCB via data.gov.in (Real time Air Quality Index from various locations)'
export const CITY = 'Kolkata'
export const AVERAGING_BASIS = 'feed-rolling-window'

export const POLLUTANTS = ['PM2.5', 'PM10', 'NO2', 'SO2', 'CO', 'O3', 'NH3', 'Pb'] as const
export type Pollutant = (typeof POLLUTANTS)[number]
export const isPollutant = (p: string): p is Pollutant => (POLLUTANTS as readonly string[]).includes(p)

interface Def {
  feedIds: string[]
  unit: string
  /** Values above this are treated as instrument errors and dropped. */
  max: number
}
/**
 * The feed states no units. 'µg/m³' is only the unit CPCB uses for these pollutants; it is NOT confirmed for this feed (the values
 * may be sub-indices), so the UI and chatbot present them as "feed value (unit unverified)". CO is recorded as 'unverified'.
 */
export const DEFS: Record<Pollutant, Def> = {
  'PM2.5': { feedIds: ['PM2.5'], unit: 'unverified', max: 1000 },
  PM10: { feedIds: ['PM10'], unit: 'unverified', max: 1000 },
  NO2: { feedIds: ['NO2'], unit: 'unverified', max: 2000 },
  SO2: { feedIds: ['SO2'], unit: 'unverified', max: 2000 },
  CO: { feedIds: ['CO'], unit: 'unverified', max: 100000 },
  O3: { feedIds: ['OZONE', 'O3'], unit: 'unverified', max: 1000 },
  NH3: { feedIds: ['NH3'], unit: 'unverified', max: 5000 },
  Pb: { feedIds: ['PB'], unit: 'unverified', max: 100 },
}
const feedIdToPollutant = (id: string | undefined): Pollutant | undefined => POLLUTANTS.find((p) => DEFS[p].feedIds.includes((id ?? '').toUpperCase()))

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
  averagingBasis: string
  /** ISO-8601 with +05:30 offset: the upstream observation time. */
  observedAt: string
}

export interface PollutantReading {
  value: number
  unit: string
  ts: string
  min: number | null
  max: number | null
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
  /** Latest of the PM timestamps. */
  ts: string | null
  /** Every pollutant the feed (or the stored copy) has for this station. */
  pollutants: Partial<Record<Pollutant, PollutantReading>>
  /** Overall AQI calculated with the CPCB methodology (never an officially published value). */
  aqi: AqiResult
}

export interface AirLatestOk {
  ok: true
  source: string
  fetchedAt: string
  stations: LiveStation[]
  /** Explains how the per-station AQI was produced. */
  aqiMethod: string
  /** True when the live feed was unreachable and these are the latest stored readings. */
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

export const AQI_METHOD = FEED_SEMANTICS_VERIFIED
  ? 'Calculated with the CPCB National AQI methodology from the feed\'s averages (PM2.5, PM10, NO2, SO2, NH3; O3 and CO are excluded because they need 8-hour averages). It is not an officially published CPCB AQI.'
  : AQI_WITHHELD_REASON + ' Pollutant values below are source observations shown exactly as published (unit unverified); no official AQI is published in this feed.'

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

/** Inputs for the AQI engine. Only 24-hour-style, unit-verified pollutants are usable; the others are listed with the reason. */
export function aqiInputs(p: Partial<Record<Pollutant, PollutantReading>>): AqiInput[] {
  const out: AqiInput[] = []
  const times = POLLUTANTS.map((k) => p[k]?.ts).filter((x): x is string => !!x).map((x) => Date.parse(x))
  const ref = times.length ? Math.max(...times) : 0
  for (const k of POLLUTANTS) {
    const r = p[k]
    if (!r) continue
    // Timestamp alignment: a pollutant reported more than 1 h before the station's latest update is not from the same period.
    if (ref - Date.parse(r.ts) > 3600_000) {
      out.push({ pollutant: k as AqiPollutant, value: r.value, usable: false, reason: 'timestamp is more than 1 hour older than the station\'s latest update' })
      continue
    }
    if (k === 'O3') out.push({ pollutant: 'O3', value: r.value, usable: false, reason: 'needs an 8-hour rolling maximum; the feed gives only its rolling-window average' })
    else if (k === 'CO') out.push({ pollutant: 'CO', value: r.value, usable: false, reason: 'needs an 8-hour average in mg/m³; the feed unit is unverified' })
    else out.push({ pollutant: k as AqiPollutant, value: r.value, usable: true })
  }
  return out
}

/** Fills the PM fields and the AQI from a station's pollutant map. */
export function finishStation(base: Omit<LiveStation, 'pm25' | 'pm10' | 'pm25Ts' | 'pm10Ts' | 'ts' | 'aqi'>): LiveStation {
  const p = base.pollutants
  const pm25 = p['PM2.5']
  const pm10 = p.PM10
  const ts = [pm25?.ts, pm10?.ts].filter((x): x is string => !!x).sort().pop() ?? null
  const inputs = aqiInputs(p)
  const missingPollutants = (['PM2.5', 'PM10', 'NO2', 'SO2', 'NH3'] as const).filter((k) => !p[k])
  const calc = computeAqi(inputs)
  for (const k of missingPollutants) calc.missing.push(`${k}: not reported by the station`)
  // Until the feed's semantics are verified the calculated value is never exposed (it stays internal to tests).
  const aqi: AqiResult = FEED_SEMANTICS_VERIFIED
    ? calc
    : { aqi: null, category: null, dominantPollutant: null, subIndices: [], eligible: false, missing: [AQI_WITHHELD_REASON], method: 'calculated-cpcb-methodology', official: false, withheld: AQI_WITHHELD_REASON }
  return { ...base, pm25: pm25?.value ?? null, pm10: pm10?.value ?? null, pm25Ts: pm25?.ts ?? null, pm10Ts: pm10?.ts ?? null, ts, aqi }
}

/** Only a short upper-case error code (e.g. ECONNREFUSED) is exposed, never the message, URL or key. */
function errorCode(e: unknown): string {
  const x = e as { code?: unknown; cause?: { code?: unknown }; name?: unknown }
  const raw = [x?.cause?.code, x?.code, x?.name].find((v) => typeof v === 'string') as string | undefined
  return raw && /^[A-Za-z_0-9]{3,40}$/.test(raw) ? `: ${raw}` : ''
}

export interface FetchOpts {
  /** Waits (ms) before retry 1, 2, ... Default [400, 1200]. */
  delays?: number[]
  /** Timeout per attempt (ms). Default 9000. */
  timeoutMs?: number
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Page = { ok: true; body: { status?: string; message?: string; total?: number | string; records?: FeedRecord[] } } | AirErr
/** One request with timeout and retries on network errors, HTTP 429 and 5xx. Other statuses (403, 404, ...) are final. */
async function fetchPage(url: URL, fetchImpl: typeof fetch, o: FetchOpts): Promise<Page> {
  const delays = o.delays ?? [400, 1200]
  let last: AirErr = { ok: false, status: 502, error: 'Could not reach the data.gov.in feed.' }
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    if (attempt > 0) await sleep(delays[attempt - 1])
    let res: Response
    try {
      res = await fetchImpl(url, { signal: AbortSignal.timeout(o.timeoutMs ?? 9000), headers: { accept: 'application/json' } })
    } catch (e) {
      last = { ok: false, status: 502, error: `Could not reach the data.gov.in feed (network error or timeout${errorCode(e)}).` }
      continue
    }
    if (res.status === 429 || res.status >= 500) {
      last = { ok: false, status: res.status, error: `data.gov.in responded with HTTP ${res.status}.` }
      continue
    }
    if (!res.ok) return { ok: false, status: res.status, error: `data.gov.in responded with HTTP ${res.status}.` }
    try {
      return { ok: true, body: await res.json() }
    } catch {
      return { ok: false, status: 502, error: 'data.gov.in returned a non-JSON response.' }
    }
  }
  return last
}

/** Fetches the feed (all pages) and normalises it. Never throws; errors are sanitised (no key, no URL). */
export async function fetchKolkata(apiKey: string | undefined, fetchImpl: typeof fetch = fetch, opts: FetchOpts = {}): Promise<FeedResult | AirErr> {
  if (!apiKey) return { ok: false, status: 500, error: 'Server is missing the data.gov.in API key.' }
  const records: FeedRecord[] = []
  for (let page = 0, offset = 0; page < 5; page++) {
    const url = new URL(ENDPOINT)
    url.searchParams.set('api-key', apiKey)
    url.searchParams.set('format', 'json')
    url.searchParams.set('limit', '500')
    url.searchParams.set('offset', String(offset))
    url.searchParams.set('filters[city]', CITY)
    const r = await fetchPage(url, fetchImpl, opts)
    if (!r.ok) return r
    if (r.body.status === 'error') return { ok: false, status: 502, error: `data.gov.in error: ${String(r.body.message ?? 'unknown').slice(0, 80)}` }
    const got = r.body.records ?? []
    records.push(...got)
    offset += got.length
    const total = Number(r.body.total ?? records.length)
    if (got.length === 0 || offset >= total) break
  }

  const observations: Observation[] = []
  const stations = new Map<string, Omit<LiveStation, 'pm25' | 'pm10' | 'pm25Ts' | 'pm10Ts' | 'ts' | 'aqi'>>()
  let skipped = 0
  for (const r of records) {
    const rawName = r.station?.trim()
    // Station names come from an external feed: accept only plain names, so feed text can never carry instructions or markup.
    if (rawName && !/^[A-Za-z0-9 ,.\-()&']{2,80}$/.test(rawName)) {
      skipped++
      continue
    }
    const pollutant = feedIdToPollutant(r.pollutant_id)
    if (!rawName || !pollutant || (r.city && r.city !== CITY)) continue
    const def = DEFS[pollutant]
    const value = num(r.avg_value)
    const observedAt = istToIso(r.last_update ?? '')
    if (value === null || value < 0 || value > def.max || !observedAt) {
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
      unit: def.unit,
      source: SOURCE,
      averagingBasis: AVERAGING_BASIS,
      observedAt,
    })
    const st = stations.get(stationId) ?? { stationId, name: rawName.split(',')[0].trim(), rawName, lat, lng, pollutants: {} }
    st.pollutants[pollutant] = { value, unit: def.unit, ts: observedAt, min: num(r.min_value), max: num(r.max_value) }
    stations.set(stationId, st)
  }
  const list = [...stations.values()].map(finishStation).sort((a, b) => a.name.localeCompare(b.name))
  return { ok: true, observations, stations: list, skipped }
}

export async function getAirLatest(apiKey: string | undefined, fetchImpl: typeof fetch = fetch, opts: FetchOpts = {}): Promise<AirLatestOk | AirErr> {
  const r = await fetchKolkata(apiKey, fetchImpl, opts)
  if (!r.ok) return r
  const usable = r.stations.filter((s) => s.pm25 !== null || s.pm10 !== null)
  if (usable.length === 0) return { ok: false, status: 502, error: 'No usable PM2.5/PM10 readings for Kolkata in the feed.' }
  return { ok: true, source: SOURCE, fetchedAt: new Date().toISOString(), stations: usable, aqiMethod: AQI_METHOD }
}
