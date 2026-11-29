import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PointMap } from '../components/dashboard/PointMap'
import { DataState, EmptyNote, KpiGrid, LocationList, PageHeader, Panel, Segmented, SeriesKey, Toggle, Unit, CHART, STATUS_COLOR, chartTooltipStyle } from '../components/dashboard/ui'
import { NOISE_CLASS_LABEL } from '../data/fixtures'
import { useCity } from '../context/CityContext'
import { useAsync } from '../hooks/useAsync'
import { useHourKey } from '../hooks/useNow'
import { LAYERS, noiseStatus } from '../lib/scales'
import { chartRows, hasData, observedValues } from '../lib/series'
import { api } from '../services/api'
import type { Kpi } from '../services/types'

const WINDOWS = [
  { value: '12', label: '12h' },
  { value: '24', label: '24h' },
  { value: '48', label: '48h' },
]

export default function Noise() {
  const { zone, setZoneId } = useCity()
  const [hours, setHours] = useState('24')
  const hourKey = useHourKey()
  const state = useAsync(() => api.getNoise(zone.id, Number(hours)), [zone.id, hours, hourKey])
  const [showLimit, setShowLimit] = useState(true)

  return (
    <>
      <PageHeader eyebrow={`Discipline // 03 · ${zone.code}`} title="Noise Pollution Mapping" meta={state.data?.meta}>
        <Segmented label="Time window" value={hours} onChange={setHours} options={WINDOWS} />
      </PageHeader>
      <DataState state={state}>
        {(d) => {
          const sel = d.selected
          const rows = chartRows(d.readings, 'db', d.windowHours > 24)
          const empty = !hasData(d.readings, 'db')
          const vals = observedValues(d.readings, 'db')
          const stat = (v: number | null) => (v === null ? 'watch' : noiseStatus(v, sel.limitDay) === 'missing' ? 'watch' : (noiseStatus(v, sel.limitDay) as 'optimal'))
          const kpis: Kpi[] = [
            { id: 'day', label: 'Day Leq (06–18)', value: sel.dayDb === null ? 'No reading' : String(sel.dayDb), unit: sel.dayDb === null ? undefined : 'dB(A)', status: stat(sel.dayDb) },
            { id: 'eve', label: 'Evening Leq (18–22)', value: sel.eveningDb === null ? '—' : String(sel.eveningDb), unit: sel.eveningDb === null ? undefined : 'dB(A)', status: stat(sel.eveningDb) },
            { id: 'pk', label: `Peak, last ${d.windowHours}h`, value: vals.length ? String(Math.max(...vals)) : '—', unit: vals.length ? 'dB(A)' : undefined, status: 'watch' },
            { id: 'lim', label: `Limit · ${NOISE_CLASS_LABEL[sel.noiseClass]}`, value: `${sel.limitDay} / ${sel.limitNight}`, unit: 'dB(A) day / night', status: 'optimal' },
          ]
          const compare = [
            { name: 'Day 06–18', db: sel.dayDb },
            { name: 'Evening 18–22', db: sel.eveningDb },
          ]
          return (
            <>
              <KpiGrid kpis={kpis} />
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-space-md mb-space-md">
                <Panel
                  className="xl:col-span-2"
                  index={`HOURLY LEVEL · ${sel.name.toUpperCase()}`}
                  title={<>Sound level <Unit>dB(A)</Unit></>}
                  right={<Toggle on={showLimit} onChange={setShowLimit} label="Day limit" color={STATUS_COLOR.critical} />}
                >
                  {empty ? (
                    <EmptyNote>No sound-level readings for this area in the selected window. The sensor is offline.</EmptyNote>
                  ) : (
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={rows} margin={{ left: -10, right: 8, top: 8 }}>
                          <CartesianGrid stroke={CHART.grid} vertical={false} />
                          <XAxis dataKey="t" stroke={CHART.muted} tick={{ fontSize: 11 }} minTickGap={36} />
                          <YAxis stroke={CHART.muted} tick={{ fontSize: 11 }} domain={[30, (max: number) => Math.ceil(Math.max(max, showLimit ? sel.limitDay : 0) + 3)]} />
                          <Tooltip {...chartTooltipStyle} formatter={(v: number) => [`${v} dB(A)`, '']} labelFormatter={(_, p) => `${p?.[0]?.payload?.full ?? ''}${p?.[0]?.payload?.isForecast ? ' · illustrative prediction' : ''}`} />
                          {showLimit && <ReferenceLine y={sel.limitDay} stroke={STATUS_COLOR.critical} strokeDasharray="4 4" label={{ value: `day limit ${sel.limitDay}`, fill: STATUS_COLOR.critical, fontSize: 10, position: 'insideTopRight' }} />}
                          <Line key={`o-${d.windowHours}`} name="Observed" type="monotone" dataKey="observed" stroke={CHART.cyan} strokeWidth={2} dot={false} connectNulls={false} animationDuration={500} />
                          <Line key={`f-${d.windowHours}`} name="Prediction (illustrative)" type="monotone" dataKey="forecast" stroke={CHART.lime} strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} animationDuration={500} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <SeriesKey forecast={false} extra={<span>Dashed lime = illustrative prediction (next {d.forecastHours}h) · hourly · IST</span>} />
                </Panel>
                <Panel index="AREAS" title="Select area">
                  <LocationList
                    label="Noise monitoring areas"
                    selectedId={sel.id}
                    onSelect={(id) => setZoneId(d.sites.find((s) => s.id === id)?.areaId ?? zone.id)}
                    items={d.sites.map((s) => ({ id: s.id, name: s.name, sub: NOISE_CLASS_LABEL[s.noiseClass], value: s.dayDb === null ? '—' : `${s.dayDb} dB(A)`, status: s.status }))}
                  />
                </Panel>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-space-md">
                <Panel className="xl:col-span-2" index="ACOUSTIC SITE MAP // DAY LEQ" title="Noise map">
                  <PointMap
                    center={[zone.lat, zone.lng]}
                    zoom={12}
                    points={d.sites.map((s) => ({ id: s.id, label: s.name, lat: s.lat, lng: s.lng, value: s.dayDb, status: s.status }))}
                    selectedId={sel.id}
                    onSelect={(id) => setZoneId(d.sites.find((s) => s.id === id)?.areaId ?? zone.id)}
                    unit="dB(A)"
                    legend={LAYERS.noise.legend}
                    legendTitle={LAYERS.noise.legendTitle}
                  />
                  <p className="font-label-code text-label-code text-on-surface-variant mt-3">
                    {sel.name} · {sel.dayDb === null ? 'no reading' : `day ${sel.dayDb} dB(A), evening ${sel.eveningDb} dB(A)`} · {NOISE_CLASS_LABEL[sel.noiseClass]} limit {sel.limitDay} dB(A).
                  </p>
                </Panel>
                <Panel index="LEQ COMPARISON" title="Day vs evening">
                  {sel.dayDb === null ? (
                    <EmptyNote height="h-56">No day or evening levels available.</EmptyNote>
                  ) : (
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={compare} margin={{ left: -10, right: 8, top: 8 }}>
                          <CartesianGrid stroke={CHART.grid} vertical={false} />
                          <XAxis dataKey="name" stroke={CHART.muted} tick={{ fontSize: 11 }} />
                          <YAxis stroke={CHART.muted} tick={{ fontSize: 11 }} domain={[30, (max: number) => Math.ceil(Math.max(max, sel.limitDay) + 3)]} />
                          <Tooltip {...chartTooltipStyle} cursor={{ fill: 'rgb(var(--c-on-surface) / 0.06)' }} formatter={(v: number) => [`${v} dB(A)`, 'Leq']} />
                          <ReferenceLine y={sel.limitDay} stroke={STATUS_COLOR.critical} strokeDasharray="4 4" />
                          <Bar dataKey="db" radius={[6, 6, 0, 0]} animationDuration={500}>
                            {compare.map((c) => (
                              <Cell key={c.name} fill={STATUS_COLOR[(noiseStatus(c.db, sel.limitDay) === 'missing' ? 'watch' : noiseStatus(c.db, sel.limitDay)) as 'optimal']} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <p className="font-label-badge text-label-badge text-outline uppercase mt-3">Leq in dB(A) · dashed line = {NOISE_CLASS_LABEL[sel.noiseClass]} day limit ({sel.limitDay}) · bars share the 06–22 limit.</p>
                </Panel>
              </div>
            </>
          )
        }}
      </DataState>
    </>
  )
}
