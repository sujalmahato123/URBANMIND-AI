import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PointMap } from '../components/dashboard/PointMap'
import { DataState, EmptyNote, KpiGrid, LocationList, PageHeader, Panel, Segmented, SeriesKey, Toggle, CHART, chartTooltipStyle } from '../components/dashboard/ui'
import { useCity } from '../context/CityContext'
import { useAsync } from '../hooks/useAsync'
import { useHourKey } from '../hooks/useNow'
import { LAYERS, NDVI_LEGEND, ndviStatus } from '../lib/scales'
import { chartRows, hasData, observedValues } from '../lib/series'
import { fmtDateIST } from '../lib/time'
import { api } from '../services/api'
import type { Kpi } from '../services/types'

type MapLayer = 'ndvi' | 'coverage'
const WINDOWS = [
  { value: '6', label: '6M' },
  { value: '12', label: '12M' },
  { value: '24', label: '24M' },
]
const ok = (s: string) => (s === 'missing' ? 'watch' : (s as 'optimal'))

export default function Green() {
  const { zone, setZoneId } = useCity()
  const [months, setMonths] = useState('12')
  const [layer, setLayer] = useState<MapLayer>('ndvi')
  const [showTarget, setShowTarget] = useState(true)
  const hourKey = useHourKey()
  const state = useAsync(() => api.getGreen(zone.id, Number(months)), [zone.id, months, hourKey])

  return (
    <>
      <PageHeader eyebrow={`Discipline // 04 · ${zone.code}`} title="Urban Green Space Mapping" meta={state.data?.meta}>
        <Segmented label="Time window" value={months} onChange={setMonths} options={WINDOWS} />
      </PageHeader>
      <DataState state={state}>
        {(d) => {
          const sel = d.selected
          const rows = chartRows(d.readings, 'ndvi', true).map((r) => ({ ...r, t: new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', year: '2-digit' }).format(new Date(r.ts)), target: 0.45 }))
          const empty = !hasData(d.readings, 'ndvi')
          const vals = observedValues(d.readings, 'ndvi')
          const delta = vals.length > 1 ? Math.round((vals[vals.length - 1] - vals[0]) * 100) / 100 : null
          const kpis: Kpi[] = [
            { id: 'cov', label: 'Vegetation coverage', value: sel.coveragePct === null ? 'No reading' : String(sel.coveragePct), unit: sel.coveragePct === null ? undefined : '% of area', status: ok(sel.status) },
            { id: 'ndvi', label: 'NDVI (latest sample)', value: sel.ndvi === null ? '—' : String(sel.ndvi), unit: '/ 1.0', status: ok(ndviStatus(sel.ndvi)) },
            { id: 'chg', label: `Change, ${d.windowMonths} mo.`, value: delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta}`, unit: 'NDVI', status: delta !== null && delta < -0.05 ? 'watch' : 'optimal' },
            { id: 'img', label: 'Sample imagery date', value: fmtDateIST(`${sel.imageryDate}T12:00:00+05:30`), unit: 'illustrative', status: 'optimal' },
          ]
          const coveragePoints = d.areas.map((g) => ({ id: g.id, label: g.name, lat: g.lat, lng: g.lng, value: g.coveragePct, status: g.status }))
          const ndviLegend = layer === 'ndvi'
          return (
            <>
              <KpiGrid kpis={kpis} />
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-space-md mb-space-md">
                <Panel
                  className="xl:col-span-2"
                  index={`MONTHLY NDVI · ${sel.name.toUpperCase()}`}
                  title="Vegetation index"
                  right={<Toggle on={showTarget} onChange={setShowTarget} label="Dense ≥0.45" color={CHART.green} />}
                >
                  {empty ? (
                    <EmptyNote>No vegetation samples for this area in the selected window.</EmptyNote>
                  ) : (
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={rows} margin={{ left: -10, right: 8, top: 8 }}>
                          <CartesianGrid stroke={CHART.grid} vertical={false} />
                          <XAxis dataKey="t" stroke={CHART.muted} tick={{ fontSize: 11 }} minTickGap={24} />
                          <YAxis stroke={CHART.muted} tick={{ fontSize: 11 }} domain={[0, 0.8]} />
                          <Tooltip {...chartTooltipStyle} formatter={(v: number, n) => [v, n]} labelFormatter={(l) => `${l} · monthly sample (illustrative)`} />
                          {showTarget && <Line name="Dense-vegetation threshold" type="monotone" dataKey="target" stroke={CHART.green} strokeDasharray="5 5" strokeWidth={1.5} dot={false} />}
                          <Line key={`n-${d.windowMonths}`} name="NDVI" type="monotone" dataKey="observed" stroke={CHART.lime} strokeWidth={2.5} dot={{ r: 2 }} connectNulls={false} animationDuration={500} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <SeriesKey forecast={false} extra={<span>Monthly samples, illustrative NDVI · no forecast · IST</span>} />
                </Panel>
                <Panel index="AREAS" title="Select area">
                  <LocationList
                    label="Green space areas"
                    selectedId={sel.id}
                    onSelect={(id) => setZoneId(d.areas.find((g) => g.id === id)?.areaId ?? zone.id)}
                    items={d.areas.map((g) => ({ id: g.id, name: g.name, sub: `NDVI ${g.ndvi ?? '—'}`, value: g.coveragePct === null ? '—' : `${g.coveragePct}%`, status: g.status }))}
                  />
                </Panel>
              </div>
              <Panel
                index={ndviLegend ? 'ILLUSTRATIVE NDVI OVERLAY // SELECTED AREA' : 'VEGETATION COVERAGE // ALL AREAS'}
                title="Canopy map"
                right={
                  <Segmented
                    label="Map layer"
                    value={layer}
                    onChange={setLayer}
                    options={[
                      { value: 'ndvi', label: 'NDVI patches' },
                      { value: 'coverage', label: 'Coverage %' },
                    ]}
                  />
                }
              >
                <PointMap
                  center={ndviLegend ? [sel.lat, sel.lng] : [22.5726, 88.3639]}
                  zoom={ndviLegend ? 14 : 11}
                  points={ndviLegend ? d.patches : coveragePoints}
                  selectedId={ndviLegend ? null : sel.id}
                  onSelect={ndviLegend ? undefined : (id) => setZoneId(d.areas.find((g) => g.id === id)?.areaId ?? zone.id)}
                  unit={ndviLegend ? 'NDVI' : '% cover'}
                  legend={ndviLegend ? NDVI_LEGEND : LAYERS.green.legend}
                  legendTitle={ndviLegend ? 'NDVI (illustrative overlay)' : LAYERS.green.legendTitle}
                />
                <p className="font-label-code text-label-code text-on-surface-variant mt-3">
                  {sel.name} · sample imagery {fmtDateIST(`${sel.imageryDate}T12:00:00+05:30`)} (illustrative) · {sel.coveragePct === null ? 'coverage not available' : `${sel.coveragePct}% vegetation coverage`}.{' '}
                  {ndviLegend ? 'Circles are NDVI patches; circle size is patch radius.' : 'Select a circle or a list item to change the area.'}
                </p>
              </Panel>
            </>
          )
        }}
      </DataState>
    </>
  )
}
