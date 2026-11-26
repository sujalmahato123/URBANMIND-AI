/** Shared contract between pages and any data provider (demo fixtures today, HTTP backend later). */

export type Status = 'optimal' | 'watch' | 'critical'
export type Layer = 'traffic' | 'air' | 'noise' | 'green'
export type NoiseClass = 'residential' | 'commercial' | 'silence'

/** Attached to every response so the UI can label provenance. */
export interface DemoMeta {
  demo: true
  label: 'Demo data · Simulated'
  /** Identifies the provider implementation. A future HTTP provider returns its own value and demo=false. */
  provider: string
  source: string
  timezone: 'Asia/Kolkata'
  /** ISO-8601 with +05:30 offset: the latest observed timestamp. Everything after it is forecast. */
  asOf: string
}

/** A Kolkata area. Traffic corridor, AQ station, noise site and green site each reference one by `id`. */
export interface Zone {
  id: string
  name: string
  code: string
  kind: string
  lat: number
  lng: number
  noiseClass: NoiseClass
}

export interface Kpi {
  id: string
  label: string
  value: string
  unit?: string
  delta?: string
  status: Status
}

/** A single timestamp. A `null` value means the reading is missing, never zero. */
export interface Reading {
  ts: string
  kind: 'observed' | 'forecast'
  values: Record<string, number | null>
}

export interface MapPoint {
  id: string
  label: string
  lat: number
  lng: number
  /** null = no reading */
  value: number | null
  status: Status | 'missing'
  /** Optional polyline (lat/lng pairs) for linear features such as corridors. */
  path?: [number, number][]
  /** Optional circle radius in metres for area features. */
  radius?: number
}

/* ---------- Overview ---------- */
export interface AreaSnapshot {
  area: Zone
  traffic: number | null
  aqi: number | null
  noiseDb: number | null
  coveragePct: number | null
}
export interface OverviewData {
  meta: DemoMeta
  rows: AreaSnapshot[]
}

/* ---------- Traffic ---------- */
export interface Corridor {
  id: string
  areaId: string
  name: string
  path: [number, number][]
  /** Congestion index 0-100 at asOf, or null if the detector is offline. */
  congestion: number | null
  speedKph: number | null
  status: Status | 'missing'
}
export interface TrafficData {
  meta: DemoMeta
  intervalMinutes: number
  windowHours: number
  forecastHours: number
  selected: Corridor
  corridors: Corridor[]
  readings: Reading[] // values: congestion, speed
}

/* ---------- Air quality ---------- */
export interface AirStation {
  id: string
  areaId: string
  name: string
  lat: number
  lng: number
  /** Latest AQI, null when the station has no current reading. */
  latestAqi: number | null
  status: Status | 'missing'
}
export interface AirLatest {
  stationId: string
  ts: string | null
  aqi: number | null
  category: string | null
  pm25: number | null
  pm10: number | null
}
export interface AirHistory {
  meta: DemoMeta
  stationId: string
  windowHours: number
  forecastHours: number
  readings: Reading[] // values: pm25, pm10, aqi
}

/* ---------- Noise ---------- */
export interface NoiseSite {
  id: string
  areaId: string
  name: string
  lat: number
  lng: number
  noiseClass: NoiseClass
  limitDay: number
  limitNight: number
  dayDb: number | null
  eveningDb: number | null
  status: Status | 'missing'
}
export interface NoiseData {
  meta: DemoMeta
  windowHours: number
  forecastHours: number
  selected: NoiseSite
  sites: NoiseSite[]
  readings: Reading[] // values: db
}

/* ---------- Green ---------- */
export interface GreenArea {
  id: string
  areaId: string
  name: string
  lat: number
  lng: number
  coveragePct: number | null
  ndvi: number | null
  imageryDate: string
  status: Status | 'missing'
}
export interface GreenPatch extends MapPoint {
  radius: number
}
export interface GreenData {
  meta: DemoMeta
  windowMonths: number
  selected: GreenArea
  areas: GreenArea[]
  patches: GreenPatch[]
  readings: Reading[] // values: ndvi (monthly, kind always "observed" sample)
}

export interface UrbanMindApi {
  getAreas(): Promise<Zone[]>
  getOverview(): Promise<OverviewData>
  getTraffic(areaId: string, windowHours: number): Promise<TrafficData>
  /** Air quality: station list -> latest readings -> historical series. */
  listAirStations(): Promise<{ meta: DemoMeta; stations: AirStation[] }>
  getAirLatest(stationId: string): Promise<AirLatest>
  getAirHistory(stationId: string, windowHours: number): Promise<AirHistory>
  getNoise(areaId: string, windowHours: number): Promise<NoiseData>
  getGreen(areaId: string, windowMonths: number): Promise<GreenData>
}
