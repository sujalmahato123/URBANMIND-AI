/**
 * Server-side CPCB air-quality reader (data.gov.in "Real time Air Quality Index from various locations").
 * Runs only on the server: the API key is passed in by the caller and is never returned,
 * logged, or placed in any error message.
 */
const RESOURCE_ID = '3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69'
const ENDPOINT = `https://api.data.gov.in/resource/${RESOURCE_ID}`
/** The one verified station wired to the UI (maps to the existing `ballygunge` area / `ballygunge-aq`). */
const STATION = { feedName: 'Ballygunge, Kolkata - WBPCB', stationId: 'ballygunge-aq', name: 'Ballygunge, Kolkata - WBPCB' }

export interface AirApiOk {
  ok: true
  source: string
  stationId: string
  station: string
  ts: string
  pm25: number
  pm10: number
  /** Overall AQI is not published by this feed. */
  aqi: null
  history: null
  note: string
}
export interface AirApiErr {
  ok: false
  status: number
  error: string
}

interface FeedRecord {
  station?: string
  last_update?: string
  pollutant_id?: string
  avg_value?: string
}

/** "28-11-2026 01:00:00" (IST) -> "2026-11-28T01:00:00+05:30" */
function istToIso(s: string): string | null {
  const m = /^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(s)
  return m ? `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:${m[6]}+05:30` : null
}

export async function getAirReading(apiKey: string | undefined): Promise<AirApiOk | AirApiErr> {
  if (!apiKey) return { ok: false, status: 500, error: 'Server is missing the data.gov.in API key.' }
  const url = new URL(ENDPOINT)
  url.searchParams.set('api-key', apiKey)
  url.searchParams.set('format', 'json')
  url.searchParams.set('limit', '500')
  url.searchParams.set('filters[city]', 'Kolkata')
  let res: Response
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json' } })
  } catch {
    return { ok: false, status: 502, error: 'Could not reach the data.gov.in feed (network error or timeout).' }
  }
  if (!res.ok) return { ok: false, status: res.status, error: `data.gov.in responded with HTTP ${res.status}.` }
  let body: { status?: string; message?: string; records?: FeedRecord[] }
  try {
    body = await res.json()
  } catch {
    return { ok: false, status: 502, error: 'data.gov.in returned a non-JSON response.' }
  }
  if (body.status === 'error') return { ok: false, status: 502, error: `data.gov.in error: ${String(body.message ?? 'unknown').slice(0, 80)}` }
  const rows = (body.records ?? []).filter((r) => r.station === STATION.feedName)
  const val = (p: string) => {
    const r = rows.find((x) => x.pollutant_id === p)
    const n = r?.avg_value === undefined ? NaN : Number(r.avg_value)
    return r && Number.isFinite(n) ? { n, ts: istToIso(r.last_update ?? '') } : null
  }
  const pm25 = val('PM2.5')
  const pm10 = val('PM10')
  if (!pm25 || !pm10 || !pm25.ts) return { ok: false, status: 502, error: `No usable PM2.5/PM10 readings for ${STATION.feedName} in the feed.` }
  return {
    ok: true,
    source: 'CPCB via data.gov.in (Real time Air Quality Index from various locations)',
    stationId: STATION.stationId,
    station: STATION.name,
    ts: pm25.ts,
    pm25: pm25.n,
    pm10: pm10.n,
    aqi: null,
    history: null,
    note: 'Hourly average. Overall AQI and historical readings are not provided by this feed.',
  }
}
