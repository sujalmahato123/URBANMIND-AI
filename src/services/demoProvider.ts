import { AIR_STATIONS, AREAS, CORRIDORS, DEMO_SOURCE, FORECAST_HOURS, GREEN_SITES, NOISE_SITES } from '../data/fixtures.js'
import { NOISE_LIMITS, aqiCategory, aqiStatus, coverageStatus, ndviStatus, noiseStatus, pm25ToAqi, trafficStatus } from '../lib/scales.js'
import type {
  AirHistory,
  AirLatest,
  AirStation,
  Corridor,
  DemoMeta,
  GreenArea,
  GreenData,
  GreenPatch,
  NoiseData,
  NoiseSite,
  OverviewData,
  Reading,
  TrafficData,
  UrbanMindApi,
  Zone,
} from './types'

/**
 * Demo implementation of UrbanMindApi. All values are generated deterministically from fixture ids, so
 * they are identical on every load and overlapping time windows agree. Replace this with an HTTP provider
 * in `api.ts` when a backend exists (see README).
 */

const IST_MS = 5.5 * 3600_000
const HOUR_MS = 3600_000
/** Hours since the epoch in the IST frame; its value mod 24 is the IST clock hour. "Now" = the current IST hour. */
const nowHour = () => Math.floor((Date.now() + IST_MS) / HOUR_MS)
/** UTC ms of the start of the current IST hour: the latest reading time (k = 0). */
const asOfMs = () => nowHour() * HOUR_MS - IST_MS

const meta = (): DemoMeta => ({ demo: true, label: 'Demo data · Simulated', provider: 'demo-fixtures', source: DEMO_SOURCE, timezone: 'Asia/Kolkata', asOf: isoIST(asOfMs()) })
const wait = <T,>(v: T, ms = 120): Promise<T> => new Promise((r) => setTimeout(() => r(v), ms))
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** ISO-8601 string with +05:30 offset for the given epoch ms. */
function isoIST(ms: number): string {
  return new Date(ms + IST_MS).toISOString().replace('Z', '+05:30')
}
/** Hour offset relative to asOf -> timestamp / IST clock hour. */
const tsAt = (k: number) => isoIST(asOfMs() + k * HOUR_MS)
const hourAt = (k: number) => (((nowHour() + k) % 24) + 24) % 24
const dayAt = (k: number) => Math.floor((nowHour() + k) / 24)

function hash01(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 15
  h = Math.imul(h, 2246822507)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}
const jitter = (seed: string, k: number) => hash01(`${seed}:${k}`) - 0.5
/** Same, but tied to the absolute hour so a reading keeps its value while the window slides forward with time. */
const jitterH = (seed: string, k: number) => jitter(seed, nowHour() + k)

const area = (id: string): Zone => AREAS.find((a) => a.id === id) ?? AREAS[0]
const gauss = (h: number, mu: number, v: number) => Math.exp(-((h - mu) ** 2) / v)

/** Builds observed readings for the window plus the fixed forecast horizon. */
function build(windowHours: number, fn: (k: number, kind: 'observed' | 'forecast') => Record<string, number | null>): Reading[] {
  const out: Reading[] = []
  for (let k = -(windowHours - 1); k <= FORECAST_HOURS; k++) {
    const kind = k <= 0 ? 'observed' : 'forecast'
    out.push({ ts: tsAt(k), kind, values: fn(k, kind) })
  }
  return out
}

/* ---------------- Traffic ---------------- */
const rush = (h: number) => 0.3 + 0.5 * gauss(h, 9, 6) + 0.55 * gauss(h, 18, 7) + 0.18 * gauss(h, 22, 5)

function congestionAt(base: number, id: string, k: number, kind: 'observed' | 'forecast'): number {
  const noise = kind === 'forecast' ? 0 : jitterH(`tr:${id}`, k) * 9
  return round(clamp(base * rush(hourAt(k)) * 100 * 0.95 + noise, 3, 98), 0)
}

function corridorOf(i: number): Corridor {
  const f = CORRIDORS[i]
  const a = area(f.areaId)
  const id = `${a.id}-corridor`
  const c = f.detectorOffline ? null : congestionAt(f.baseLoad, id, 0, 'observed')
  return {
    id,
    areaId: a.id,
    name: f.name,
    path: [
      [a.lat + f.seg[0], a.lng + f.seg[1]],
      [a.lat + f.seg[2], a.lng + f.seg[3]],
    ],
    congestion: c,
    speedKph: c === null ? null : round(clamp(52 - c * 0.42, 6, 52), 0),
    status: trafficStatus(c),
  }
}
const allCorridors = () => CORRIDORS.map((_, i) => corridorOf(i))

async function getTraffic(areaId: string, windowHours: number): Promise<TrafficData> {
  const corridors = allCorridors()
  const selected = corridors.find((c) => c.areaId === areaId) ?? corridors[0]
  const fx = CORRIDORS.find((c) => `${c.areaId}-corridor` === selected.id)!
  const readings = build(windowHours, (k, kind) => {
    if (fx.detectorOffline) return { congestion: null, speed: null }
    const c = congestionAt(fx.baseLoad, selected.id, k, kind)
    return { congestion: c, speed: round(clamp(52 - c * 0.42, 6, 52), 0) }
  })
  return wait({ meta: meta(), intervalMinutes: 60, windowHours, forecastHours: FORECAST_HOURS, selected, corridors, readings })
}

/* ---------------- Air quality ---------------- */
function pm25At(fx: (typeof AIR_STATIONS)[number], k: number, kind: 'observed' | 'forecast'): number | null {
  if (fx.offline) return null
  if (kind === 'observed' && fx.gap && k >= fx.gap[0] && k <= fx.gap[1]) return null
  const h = hourAt(k)
  const s = 0.74 + 0.4 * gauss(h, 9, 8) + 0.38 * gauss(h, 21, 9) + 0.12 * gauss(h, 2, 12)
  const daily = 0.92 + 0.16 * hash01(`aqd:${fx.areaId}:${dayAt(k)}`)
  const noise = kind === 'forecast' ? 0 : jitterH(`aq:${fx.areaId}`, k) * 8
  return round(clamp(fx.basePm25 * 0.8 * s * daily + noise, 5, 400), 1)
}
const stationId = (areaId: string) => `${areaId}-aq`
const stationFx = (id: string) => AIR_STATIONS.find((s) => stationId(s.areaId) === id) ?? AIR_STATIONS[0]
const pm10Of = (pm: number, areaId: string, k: number, kind: 'observed' | 'forecast') => round(pm * 1.6 + (kind === 'forecast' ? 0 : jitterH(`pm10:${areaId}`, k) * 10), 1)

async function listAirStations(): Promise<{ meta: DemoMeta; stations: AirStation[] }> {
  const stations = AIR_STATIONS.map<AirStation>((fx) => {
    const a = area(fx.areaId)
    const pm = pm25At(fx, 0, 'observed')
    const aqi = pm === null ? null : pm25ToAqi(pm)
    return { id: stationId(fx.areaId), areaId: fx.areaId, name: fx.name, lat: a.lat + fx.dLat, lng: a.lng + fx.dLng, latestAqi: aqi, status: aqiStatus(aqi) }
  })
  return wait({ meta: meta(), stations }, 60)
}

async function getAirLatest(id: string): Promise<AirLatest> {
  const fx = stationFx(id)
  // Latest *available* observed reading in the last 3 hours; null if the station has none.
  for (let k = 0; k >= -2; k--) {
    const pm = pm25At(fx, k, 'observed')
    if (pm !== null) {
      const aqi = pm25ToAqi(pm)
      return wait({ stationId: id, ts: tsAt(k), aqi, category: aqiCategory(aqi), pm25: pm, pm10: pm10Of(pm, fx.areaId, k, 'observed') }, 80)
    }
  }
  return wait({ stationId: id, ts: null, aqi: null, category: null, pm25: null, pm10: null }, 80)
}

async function getAirHistory(id: string, windowHours: number): Promise<AirHistory> {
  const fx = stationFx(id)
  const readings = build(windowHours, (k, kind) => {
    const pm = pm25At(fx, k, kind)
    if (pm === null) return { pm25: null, pm10: null, aqi: null }
    return { pm25: pm, pm10: pm10Of(pm, fx.areaId, k, kind), aqi: pm25ToAqi(pm) }
  })
  return wait({ meta: meta(), stationId: id, windowHours, forecastHours: FORECAST_HOURS, readings })
}

/* ---------------- Noise ---------------- */
const noiseOffset = (h: number) => (h >= 22 || h < 6 ? -9 : h >= 18 ? -1.5 : 3 * gauss(h, 9, 8) + 2.5 * gauss(h, 17, 6) - 0.5)
function dbAt(fx: (typeof NOISE_SITES)[number], k: number, kind: 'observed' | 'forecast'): number | null {
  if (fx.offline) return null
  const noise = kind === 'forecast' ? 0 : jitterH(`nz:${fx.areaId}`, k) * 2.4
  return round(fx.baseDb + noiseOffset(hourAt(k)) + noise, 1)
}
/** Energy-average level over a set of hour offsets. */
function leq(fx: (typeof NOISE_SITES)[number], from: number, to: number): number | null {
  if (fx.offline) return null
  let sum = 0
  let n = 0
  for (let k = from; k <= to; k++) {
    sum += 10 ** ((dbAt(fx, k, 'observed') as number) / 10)
    n++
  }
  return round(10 * Math.log10(sum / n), 1)
}
const noiseSiteOf = (fx: (typeof NOISE_SITES)[number]): NoiseSite => {
  const a = area(fx.areaId)
  const lim = NOISE_LIMITS[a.noiseClass]
  // Most recent evening block (18:00-21:00 IST) and the 12 daytime hours (06:00-17:00) before it, found from the real clock.
  const evStart = -((((hourAt(0) - 18) % 24) + 24) % 24)
  const evEnd = Math.min(evStart + 3, 0)
  const dayDb = leq(fx, evStart - 12, evStart - 1)
  const eveningDb = leq(fx, evStart, evEnd)
  return {
    id: `${a.id}-noise`,
    areaId: a.id,
    name: fx.name,
    lat: a.lat + fx.dLat,
    lng: a.lng + fx.dLng,
    noiseClass: a.noiseClass,
    limitDay: lim.day,
    limitNight: lim.night,
    dayDb,
    eveningDb,
    status: noiseStatus(dayDb, lim.day),
  }
}

async function getNoise(areaId: string, windowHours: number): Promise<NoiseData> {
  const sites = NOISE_SITES.map(noiseSiteOf)
  const selected = sites.find((s) => s.areaId === areaId) ?? sites[0]
  const fx = NOISE_SITES.find((s) => `${s.areaId}-noise` === selected.id)!
  const readings = build(windowHours, (k, kind) => ({ db: dbAt(fx, k, kind) }))
  return wait({ meta: meta(), windowHours, forecastHours: FORECAST_HOURS, selected, sites, readings })
}

/* ---------------- Green ---------------- */
const MONTHS = 24
/** Mid-month anchors, `back` = 0 is the month of asOf. */
function monthAnchor(back: number): { ts: string; month: number } {
  const d = new Date(asOfMs() + IST_MS)
  const dt = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 15, 11, 0, 0))
  return { ts: isoIST(dt.getTime() - IST_MS), month: dt.getUTCMonth() }
}
function ndviAt(fx: (typeof GREEN_SITES)[number], back: number): number {
  const { month } = monthAnchor(back)
  const season = 0.09 * Math.cos(((month - 8) / 12) * Math.PI * 2) // peak around September (monsoon)
  return round(clamp(fx.baseNdvi + season + jitter(`nd:${fx.areaId}`, back) * 0.03, 0.05, 0.9), 2)
}
const greenAreaOf = (fx: (typeof GREEN_SITES)[number]): GreenArea => {
  const a = area(fx.areaId)
  return { id: `${a.id}-green`, areaId: a.id, name: fx.name, lat: a.lat, lng: a.lng, coveragePct: fx.coveragePct, ndvi: ndviAt(fx, 0), imageryDate: fx.imageryDate, status: coverageStatus(fx.coveragePct) }
}

async function getGreen(areaId: string, windowMonths: number): Promise<GreenData> {
  const areas = GREEN_SITES.map(greenAreaOf)
  const selected = areas.find((g) => g.areaId === areaId) ?? areas[0]
  const fx = GREEN_SITES.find((g) => `${g.areaId}-green` === selected.id)!
  const n = Math.min(windowMonths, MONTHS)
  const readings: Reading[] = Array.from({ length: n }, (_, i) => {
    const back = n - 1 - i
    return { ts: monthAnchor(back).ts, kind: 'observed' as const, values: { ndvi: ndviAt(fx, back) } }
  })
  const patches: GreenPatch[] = Array.from({ length: 9 }, (_, i) => {
    const ndvi = round(clamp(fx.baseNdvi + (hash01(`gp:${fx.areaId}:${i}`) - 0.5) * 0.4, 0.08, 0.85), 2)
    return {
      id: `${selected.id}-patch-${i}`,
      label: `Patch ${String(i + 1).padStart(2, '0')}`,
      lat: selected.lat + (hash01(`gpa:${fx.areaId}:${i}`) - 0.5) * 0.018,
      lng: selected.lng + (hash01(`gpb:${fx.areaId}:${i}`) - 0.5) * 0.024,
      value: ndvi,
      status: ndviStatus(ndvi),
      radius: 80 + Math.round(hash01(`gpr:${fx.areaId}:${i}`) * 150),
    }
  })
  return wait({ meta: meta(), windowMonths: n, selected, areas, patches, readings })
}

/* ---------------- Overview ---------------- */
async function getOverview(): Promise<OverviewData> {
  const noise = NOISE_SITES.map(noiseSiteOf)
  const corridors = allCorridors()
  const rows = AREAS.map((a) => {
    const fx = AIR_STATIONS.find((s) => s.areaId === a.id)
    const pm = fx ? pm25At(fx, 0, 'observed') : null
    return {
      area: a,
      traffic: corridors.find((c) => c.areaId === a.id)?.congestion ?? null,
      aqi: pm === null ? null : pm25ToAqi(pm),
      noiseDb: noise.find((n) => n.areaId === a.id)?.dayDb ?? null,
      coveragePct: GREEN_SITES.find((g) => g.areaId === a.id)?.coveragePct ?? null,
    }
  })
  return wait({ meta: meta(), rows })
}

export const demoProvider: UrbanMindApi = {
  getAreas: () => wait(AREAS, 40),
  getOverview,
  getTraffic,
  listAirStations,
  getAirLatest,
  getAirHistory,
  getNoise,
  getGreen,
}
