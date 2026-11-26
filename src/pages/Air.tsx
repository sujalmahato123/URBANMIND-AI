import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PointMap } from '../components/dashboard/PointMap'
import { DataState, EmptyNote, KpiGrid, LocationList, PageHeader, Panel, Segmented, SeriesKey, Toggle, CHART, STATUS_COLOR, chartTooltipStyle } from '../components/dashboard/ui'
import { useCity } from '../context/CityContext'
import { useAsync } from '../hooks/useAsync'
import { LAYERS, aqiStatus } from '../lib/scales'
import { chartRows, hasData } from '../lib/series'
import { fmtIST } from '../lib/time'
import { api } from '../services/api'
import type { Kpi } from '../services/types'

type Pol = 'pm25' | 'pm10'
const LABEL: Record<Pol, string> = { pm25: 'PM₂.₅', pm10: 'PM₁₀' }
/** 24-hour reference limits (CPCB NAAQS), µg/m³. */
const LIMIT: Record<Pol, number> = { pm25: 60, pm10: 100 }
const WINDOWS = [
  { value: '12', label: '12h' },
  { value: '24', label: '24h' },
  { value: '48', label: '48h' },
]

export default function Air() {
  const { zone, setZoneId } = useCity()
  const [hours, setHours] = useState('24')
  const [pol, setPol] = useState<Pol>('pm25')
  const [showLimit, setShowLimit] = useState(true)
  const stations = useAsync(() => api.listAirStations(), [])
  const stationId = `${zone.id}-aq`
  // Flow a backend will mirror: station selection -> latest readings -> historical series.
  const detail = useAsync(() => Promise.all([api.getAirLatest(stationId), api.getAirHistory(stationId, Number(hours))]), [stationId, hours])

  return (
    <>
      <PageHeader eyebrow={`Discipline // 02 · ${zone.code}`} title="Air Quality Analysis" meta={stations.data?.meta}>
        <Segmented label="Time window" value={hours} onChange={setHours} options={WINDOWS} />
      </PageHeader>
      <DataState state={stations}>
        {(sd) => (
          <DataState state={detail}>
            {([latest, hist]) => {
              const st = sd.stations.find((s) => s.id === hist.stationId) ?? sd.stations[0]
              const long = hist.windowHours > 24
              const rows = chartRows(hist.readings, pol, long)
              const empty = !hasData(hist.readings, pol)
              const aqiSt = aqiStatus(latest.aqi)
              const ok = (s: typeof aqiSt) => (s === 'missing' ? 'watch' : s)
              const kpis: Kpi[] = [
                { id: 'aqi', label: 'AQI (NAQI)', value: latest.aqi === null ? 'No reading' : String(latest.aqi), unit: latest.category ?? undefined, status: ok(aqiSt) },
                { id: 'pm25', label: 'PM₂.₅', value: latest.pm25 === null ? '—' : String(latest.pm25), unit: 'µg/m³', status: ok(latest.pm25 === null ? 'missing' : latest.pm25 > 90 ? 'critical' : latest.pm25 > 60 ? 'watch' : 'optimal') },
                { id: 'pm10', label: 'PM₁₀', value: latest.pm10 === null ? '—' : String(latest.pm10), unit: 'µg/m³', status: ok(latest.pm10 === null ? 'missing' : latest.pm10 > 250 ? 'critical' : latest.pm10 > 100 ? 'watch' : 'optimal') },
                { id: 'ts', label: 'Latest reading', value: latest.ts ? fmtIST(latest.ts).replace(' IST', '') : 'None', unit: latest.ts ? 'IST' : undefined, status: latest.ts ? 'optimal' : 'watch' },
              ]
              return (
                <>
                  <KpiGrid kpis={kpis} />
                  <div className="grid grid-cols-1 xl:grid-cols-3 gap-space-md mb-space-md">
                    <Panel
                      className="xl:col-span-2"
                      index={`HOURLY · ${st.name.toUpperCase()}`}
                      title={`${LABEL[pol]} (µg/m³)`}
                      right={
                        <div className="flex flex-wrap items-center gap-2 justify-end">
                          <Segmented label="Pollutant" value={pol} onChange={setPol} options={(Object.keys(LABEL) as Pol[]).map((k) => ({ value: k, label: LABEL[k] }))} />
                          <Toggle on={showLimit} onChange={setShowLimit} label="Limit" color={STATUS_COLOR.critical} />
                        </div>
                      }
                    >
                      {empty ? (
                        <EmptyNote>No readings for this station in the selected window. The sensor is offline in the demo data.</EmptyNote>
                      ) : (
                        <div className="h-72">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={rows} margin={{ left: -10, right: 8, top: 8 }}>
                              <CartesianGrid stroke={CHART.grid} vertical={false} />
                              <XAxis dataKey="t" stroke={CHART.muted} tick={{ fontSize: 11 }} minTickGap={36} />
                              <YAxis stroke={CHART.muted} tick={{ fontSize: 11 }} unit="" domain={[0, (max: number) => Math.ceil(Math.max(max, showLimit ? LIMIT[pol] : 0) * 1.1)]} />
                              <Tooltip {...chartTooltipStyle} formatter={(v: number) => [`${v} µg/m³`, '']} labelFormatter={(_, p) => `${p?.[0]?.payload?.full ?? ''}${p?.[0]?.payload?.isForecast ? ' · forecast (simulated)' : ''}`} />
                              {showLimit && <ReferenceLine y={LIMIT[pol]} stroke={STATUS_COLOR.critical} strokeDasharray="4 4" label={{ value: `24h ref. limit ${LIMIT[pol]}`, fill: STATUS_COLOR.critical, fontSize: 10, position: 'insideTopRight' }} />}
                              <Line key={`o-${pol}-${hist.windowHours}`} name="Observed" type="monotone" dataKey="observed" stroke={CHART.cyan} strokeWidth={2} dot={false} connectNulls={false} animationDuration={500} />
                              <Line key={`f-${pol}-${hist.windowHours}`} name="Forecast (simulated)" type="monotone" dataKey="forecast" stroke={CHART.cyan} strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} animationDuration={500} />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                      <SeriesKey extra={<span>Hourly · gaps = missing readings · IST</span>} />
                    </Panel>
                    <Panel index="STATIONS" title="Select station">
                      <LocationList
                        label="Air quality stations"
                        selectedId={st.id}
                        onSelect={(id) => setZoneId(sd.stations.find((s) => s.id === id)?.areaId ?? zone.id)}
                        items={sd.stations.map((s) => ({ id: s.id, name: s.name, sub: s.latestAqi === null ? 'No current reading' : undefined, value: s.latestAqi === null ? '—' : `AQI ${s.latestAqi}`, status: s.status }))}
                      />
                    </Panel>
                  </div>
                  <Panel index="STATION MAP // LATEST AQI" title="Sensor map">
                    <PointMap
                      center={[zone.lat, zone.lng]}
                      zoom={12}
                      points={sd.stations.map((s) => ({ id: s.id, label: s.name, lat: s.lat, lng: s.lng, value: s.latestAqi, status: s.status }))}
                      selectedId={st.id}
                      onSelect={(id) => setZoneId(sd.stations.find((s) => s.id === id)?.areaId ?? zone.id)}
                      unit="AQI"
                      legend={LAYERS.air.legend}
                      legendTitle={LAYERS.air.legendTitle}
                    />
                    <p className="font-label-code text-label-code text-on-surface-variant mt-3">
                      {st.name} · {latest.aqi === null ? 'no current reading' : `AQI ${latest.aqi} (${latest.category}) · PM₂.₅ ${latest.pm25} µg/m³ · PM₁₀ ${latest.pm10} µg/m³ · ${fmtIST(latest.ts as string)}`}. Simulated values.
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
