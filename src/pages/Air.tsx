import { useEffect, useRef, useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AirLatestOk, LiveStation } from '../../server/air'
import type { HistoryPoint } from '../../server/store'
import { PointMap } from '../components/dashboard/PointMap'
import { DataState, EmptyNote, KpiGrid, LocationList, PageHeader, Panel, Segmented, SeriesKey, Toggle, Unit, CHART, STATUS_COLOR, chartTooltipStyle } from '../components/dashboard/ui'
import { useCity } from '../context/CityContext'
import { useAsync } from '../hooks/useAsync'
import { useHourKey, useTick } from '../hooks/useNow'
import { LAYERS, aqiStatus } from '../lib/scales'
import { chartRows, hasData } from '../lib/series'
import { fmtIST } from '../lib/time'
import { api } from '../services/api'
import type { Kpi, Reading, Status } from '../services/types'

type Pol = 'pm25' | 'pm10'
const LABEL: Record<Pol, string> = { pm25: 'PM₂.₅', pm10: 'PM₁₀' }
/** 24-hour reference limits (CPCB NAAQS), µg/m³. */
const LIMIT: Record<Pol, number> = { pm25: 60, pm10: 100 }
const WINDOWS = [
  { value: '12', label: '12h' },
  { value: '24', label: '24h' },
  { value: '48', label: '48h' },
]
/** Existing demo zones that correspond to a real CPCB station (matched by station name). */
const ZONE_LIVE: Record<string, string> = { ballygunge: 'cpcb-ballygunge-kolkata-wbpcb' }

interface HistoryOk {
  ok: true
  count: number
  readings: HistoryPoint[]
  forecast: { available: boolean; observedHours: number; requiredHours: number }
}
type HistoryState = HistoryOk | { ok: false; error: string }

async function fetchHistory(station: string, hours: string): Promise<HistoryState> {
  try {
    const r = await fetch(`/api/air/history?station=${encodeURIComponent(station)}&hours=${hours}`)
    const j = (await r.json()) as HistoryState
    return j.ok ? j : { ok: false, error: j.error || `HTTP ${r.status}` }
  } catch {
    return { ok: false, error: 'network error' }
  }
}

/** Hourly slots (IST hour boundaries) ending now. Slots without a stored observation stay null: no interpolation. */
function liveReadings(points: HistoryPoint[], hours: number): Reading[] {
  const HOUR = 3600_000
  const OFFSET = 1800_000 // IST is UTC+5:30, so IST hour boundaries fall on :30 UTC
  const last = Math.floor((Date.now() - OFFSET) / HOUR) * HOUR + OFFSET
  const first = last - hours * HOUR
  const slots: Reading[] = Array.from({ length: hours + 1 }, (_, i) => ({ ts: new Date(first + i * HOUR).toISOString(), kind: 'observed', values: { pm25: null, pm10: null } }))
  for (const p of points) {
    const idx = Math.round((new Date(p.ts).getTime() - first) / HOUR)
    if (idx >= 0 && idx <= hours) slots[idx].values = { pm25: p.pm25, pm10: p.pm10 }
  }
  return slots
}

const pmStatus = (pol: Pol, v: number | null): Status | 'missing' =>
  v === null ? 'missing' : pol === 'pm25' ? (v > 90 ? 'critical' : v > 60 ? 'watch' : 'optimal') : v > 250 ? 'critical' : v > 100 ? 'watch' : 'optimal'
const fmt = (v: number | null) => (v === null ? '—' : String(v))

const LEFT_OUT = new Set(['PM2.5', 'PM10'])
/** One line under the map: calculated AQI with its method, the other pollutants, observation time and source. */
function liveFooter(st: LiveStation, data: AirLatestOk | null): string {
  const a = st.aqi
  const others = (Object.entries(st.pollutants) as [string, { value: number; unit: string }][])
    .filter(([k]) => !LEFT_OUT.has(k))
    .map(([k, v]) => `${k} ${v.value}${v.unit === 'unverified' ? ' (unit unverified)' : ` ${v.unit}`}`)
    .join(', ')
  const aqi = a.aqi !== null ? `AQI ${a.aqi} (${a.category}), dominant pollutant ${a.dominantPollutant}, calculated with the CPCB methodology, not an officially published value` : 'Official AQI: not published in this feed · calculated AQI: withheld because the feed does not document whether its values are concentrations or sub-indices, their unit, or their averaging period'
  return `${st.rawName} · PM₂.₅ ${st.pm25 ?? '—'} · PM₁₀ ${st.pm10 ?? '—'} (source observations as published, unit unverified)${others ? ` · ${others}` : ''} · observed ${st.ts ? fmtIST(st.ts) : 'time unavailable'} · ${aqi}. Source: ${data?.source}.${data?.fromStore ? ' The live feed is unreachable right now: this is the latest stored copy, not a live reading.' : ''}${st.ts && Date.now() - Date.parse(st.ts) > 3 * 3600_000 ? ' STALE: the latest observation is more than 3 hours old.' : ''}`
}

export default function Air() {
  const { zone, setZoneId } = useCity()
  const [hours, setHours] = useState('24')
  const [pol, setPol] = useState<Pol>('pm25')
  const [showLimit, setShowLimit] = useState(true)
  const [liveSel, setLiveSel] = useState<string | null>(null)
  const hourKey = useHourKey()
  const poll = useTick(300_000) // real CPCB data is re-read every 5 minutes
  const stations = useAsync(() => api.listAirStations(), [hourKey])
  const stationId = `${zone.id}-aq`
  // Flow a backend will mirror: station selection -> latest readings -> historical series.
  const detail = useAsync(() => Promise.all([api.getAirLatest(stationId), api.getAirHistory(stationId, Number(hours))]), [stationId, hours, hourKey])

  // Real CPCB readings (server-side /api/air). Any failure resolves to null and the page keeps its simulated stations.
  const liveRes = useAsync(() => fetch('/api/air').then((r) => (r.ok ? (r.json() as Promise<AirLatestOk>) : null)).catch(() => null), [poll])
  // Keep the last good answer so a failed refresh does not make the live stations disappear.
  const lastLive = useRef<AirLatestOk | null>(null)
  if (liveRes.data) lastLive.current = liveRes.data
  const liveData = liveRes.data ?? lastLive.current
  const liveStations: LiveStation[] = liveData?.stations ?? []
  useEffect(() => setLiveSel(null), [zone.id])
  const zoneLiveId = ZONE_LIVE[zone.id]
  const liveSt = liveStations.find((s) => s.stationId === (liveSel ?? zoneLiveId)) ?? null
  // Stored real history for the selected live station.
  const histLive = useAsync<HistoryState | null>(() => (liveSt ? fetchHistory(liveSt.stationId, hours) : Promise.resolve(null)), [liveSt?.stationId, hours, poll])

  const selectStation = (id: string, simAreaId?: string) => {
    if (id.startsWith('cpcb-')) {
      setLiveSel(id)
      const z = Object.keys(ZONE_LIVE).find((k) => ZONE_LIVE[k] === id)
      if (z) setZoneId(z)
    } else {
      setLiveSel(null)
      setZoneId(simAreaId ?? zone.id)
    }
  }

  return (
    <>
      <PageHeader eyebrow={`Discipline // 02 · ${zone.code}`} title="Air Quality Analysis" meta={stations.data?.meta}>
        <Segmented label="Time window" value={hours} onChange={setHours} options={WINDOWS} />
      </PageHeader>
      <DataState state={stations}>
        {(sd) => (
          <DataState state={detail}>
            {([simLatest, hist]) => {
              const simSt = sd.stations.find((s) => s.id === hist.stationId) ?? sd.stations[0]
              const isLive = liveSt !== null
              const name = liveSt ? liveSt.name : simSt.name
              // Live station: PM readings, timestamp and source are real. Overall AQI is not derived (see server/readiness.ts).
              const latest = liveSt ? { stationId: liveSt.stationId, ts: liveSt.ts, aqi: liveSt.aqi.aqi, category: liveSt.aqi.category, pm25: liveSt.pm25, pm10: liveSt.pm10 } : simLatest
              const long = Number(hours) > 24
              const hs = histLive.data
              const liveRows = isLive && hs?.ok ? chartRows(liveReadings(hs.readings, Number(hours)), pol, long) : []
              const rows = isLive ? liveRows : chartRows(hist.readings, pol, long)
              const liveMsg = !isLive
                ? null
                : histLive.loading && !histLive.data
                  ? 'Loading stored readings…'
                  : !hs || !hs.ok
                    ? `Stored history is unavailable (${hs && !hs.ok ? hs.error : 'request failed'}). The latest reading is still real.`
                    : hs.count === 0
                      ? 'No stored readings in this window yet. Real data collection is in progress and history appears here as readings accumulate.'
                      : null
              const empty = isLive ? liveMsg !== null : !hasData(hist.readings, pol)
              const aqiSt = aqiStatus(latest.aqi)
              const ok = (s: typeof aqiSt) => (s === 'missing' ? 'watch' : s)
              const kpis: Kpi[] = [
                { id: 'aqi', label: 'AQI (NAQI)', value: latest.aqi === null ? (isLive ? 'Unavailable' : 'No reading') : String(latest.aqi), unit: latest.category ?? (isLive ? 'Withheld: feed semantics unverified' : undefined), status: ok(aqiSt) },
                { id: 'pm25', label: 'PM₂.₅', value: latest.pm25 === null ? '—' : String(latest.pm25), unit: isLive ? 'feed value · unit unverified' : 'µg/m³', status: isLive ? 'watch' : ok(pmStatus('pm25', latest.pm25)) },
                { id: 'pm10', label: 'PM₁₀', value: latest.pm10 === null ? '—' : String(latest.pm10), unit: isLive ? 'feed value · unit unverified' : 'µg/m³', status: isLive ? 'watch' : ok(pmStatus('pm10', latest.pm10)) },
                { id: 'ts', label: 'Latest reading', value: latest.ts ? fmtIST(latest.ts).replace(' IST', '') : 'None', unit: latest.ts ? 'IST' : undefined, status: latest.ts ? 'optimal' : 'watch' },
              ]
              const hiddenSim = (areaId: string) => !!ZONE_LIVE[areaId] && liveStations.some((l) => l.stationId === ZONE_LIVE[areaId])
              const simItems = sd.stations.filter((s) => !hiddenSim(s.areaId))
              const fc = hs?.ok ? hs.forecast : null
              return (
                <>
                  <KpiGrid kpis={kpis} />
                  <div className="grid grid-cols-1 xl:grid-cols-3 gap-space-md mb-space-md">
                    <Panel
                      className="xl:col-span-2"
                      index={`HOURLY · ${name.toUpperCase()}`}
                      title={<>{LABEL[pol]} <Unit>{isLive ? '(feed value, unit unverified)' : '(µg/m³)'}</Unit></>}
                      right={
                        <div className="flex flex-wrap items-center gap-2 justify-end">
                          <Segmented label="Pollutant" value={pol} onChange={setPol} options={(Object.keys(LABEL) as Pol[]).map((k) => ({ value: k, label: LABEL[k] }))} />
                          <Toggle on={showLimit} onChange={setShowLimit} label="Limit" color={STATUS_COLOR.critical} />
                        </div>
                      }
                    >
                      {empty ? (
                        <EmptyNote>{isLive ? liveMsg : 'No readings for this station in the selected window. The sensor is offline.'}</EmptyNote>
                      ) : (
                        <div className="h-72">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={rows} margin={{ left: -10, right: 8, top: 8 }}>
                              <CartesianGrid stroke={CHART.grid} vertical={false} />
                              <XAxis dataKey="t" stroke={CHART.muted} tick={{ fontSize: 11 }} minTickGap={36} />
                              <YAxis stroke={CHART.muted} tick={{ fontSize: 11 }} unit="" domain={[0, (max: number) => Math.ceil(Math.max(max, showLimit ? LIMIT[pol] : 0) * 1.1)]} />
                              <Tooltip {...chartTooltipStyle} formatter={(v: number) => [isLive ? `${v} (feed value)` : `${v} µg/m³`, '']} labelFormatter={(_, p) => `${p?.[0]?.payload?.full ?? ''}${p?.[0]?.payload?.isForecast ? ' · forecast' : ''}`} />
                              {showLimit && !isLive && <ReferenceLine y={LIMIT[pol]} stroke={STATUS_COLOR.critical} strokeDasharray="4 4" label={{ value: `24h ref. limit ${LIMIT[pol]}`, fill: STATUS_COLOR.critical, fontSize: 10, position: 'insideTopRight' }} />}
                              <Line key={`o-${pol}-${hours}-${isLive}`} name="Observed" type="monotone" dataKey="observed" stroke={CHART.cyan} strokeWidth={2} dot={isLive ? { r: 2 } : false} connectNulls={false} animationDuration={500} />
                              {!isLive && <Line key={`f-${pol}-${hours}`} name="Forecast" type="monotone" dataKey="forecast" stroke={CHART.cyan} strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} animationDuration={500} />}
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                      <SeriesKey
                        forecast={!isLive}
                        observedLabel={isLive ? 'Source observations (CPCB feed, stored)' : 'Observed'}
                        extra={
                          <span>
                            Hourly · gaps = missing readings · IST
                            {isLive && fc ? ` · forecast unavailable (${fc.observedHours}/${fc.requiredHours} h collected)` : ''}
                          </span>
                        }
                      />
                    </Panel>
                    <Panel index="STATIONS" title="Select station">
                      <LocationList
                        label="Air quality stations"
                        selectedId={liveSt ? liveSt.stationId : simSt.id}
                        onSelect={(id) => selectStation(id, sd.stations.find((s) => s.id === id)?.areaId)}
                        items={[
                          ...liveStations.map((s) => ({ id: s.stationId, name: `${s.name} (CPCB)`, sub: liveData?.fromStore ? 'Stored · CPCB' : 'Live · CPCB', value: s.aqi.aqi !== null ? `AQI ${s.aqi.aqi}` : `PM₂.₅ ${fmt(s.pm25)} (feed)`, status: s.aqi.aqi !== null ? aqiStatus(s.aqi.aqi) : 'watch' })),
                          ...simItems.map((s) => ({ id: s.id, name: s.name, sub: s.latestAqi === null ? 'No current reading' : undefined, value: s.latestAqi === null ? '—' : `AQI ${s.latestAqi}`, status: s.status })),
                        ]}
                      />
                    </Panel>
                  </div>
                  <Panel index="STATION MAP // LATEST AQI" title="Sensor map">
                    <PointMap
                      center={liveSt && liveSt.lat !== null && liveSt.lng !== null ? [liveSt.lat, liveSt.lng] : [zone.lat, zone.lng]}
                      zoom={12}
                      points={[
                        ...liveStations.flatMap((s) =>
                          s.lat === null || s.lng === null ? [] : [{ id: s.stationId, label: `${s.name} (CPCB) · PM₂.₅ feed value ${fmt(s.pm25)}`, lat: s.lat, lng: s.lng, value: s.aqi.aqi, status: aqiStatus(s.aqi.aqi) }],
                        ),
                        ...simItems.map((s) => ({ id: s.id, label: s.name, lat: s.lat, lng: s.lng, value: s.latestAqi, status: s.status })),
                      ]}
                      selectedId={liveSt ? liveSt.stationId : simSt.id}
                      onSelect={(id) => selectStation(id, sd.stations.find((s) => s.id === id)?.areaId)}
                      unit="AQI"
                      legend={LAYERS.air.legend}
                      legendTitle={LAYERS.air.legendTitle}
                    />
                    <p className="font-label-code text-label-code text-on-surface-variant mt-3">
                      {liveSt
                        ? liveFooter(liveSt, liveData)
                        : `${simSt.name} · ${latest.aqi === null ? 'no current reading' : `AQI ${latest.aqi} (${latest.category}) · PM₂.₅ ${latest.pm25} µg/m³ · PM₁₀ ${latest.pm10} µg/m³ · ${fmtIST(latest.ts as string)}`}.`}
                    </p>
                  </Panel>
                </>
              )
            }}
          </DataState>
        )}
      </DataState>
    </>
  )
}
