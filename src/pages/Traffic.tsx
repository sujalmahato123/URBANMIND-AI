import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PointMap } from '../components/dashboard/PointMap'
import { DataState, EmptyNote, KpiGrid, PageHeader, Panel, Segmented, SeriesKey, StatusDot, Toggle, Unit, CHART, STATUS_COLOR, chartTooltipStyle } from '../components/dashboard/ui'
import { Icon } from '../components/ui/Icon'
import { useCity } from '../context/CityContext'
import { useAsync } from '../hooks/useAsync'
import { LAYERS, trafficBand } from '../lib/scales'
import { chartRows, hasData, observedValues } from '../lib/series'
import { api } from '../services/api'
import type { Corridor, Kpi, MapPoint } from '../services/types'

type Metric = 'congestion' | 'speed'
type SortKey = 'name' | 'congestion' | 'speedKph'
const WINDOWS = [
  { value: '12', label: '12h' },
  { value: '24', label: '24h' },
  { value: '48', label: '48h' },
]

export default function Traffic() {
  const { zone, setZoneId } = useCity()
  const [hours, setHours] = useState('24')
  const state = useAsync(() => api.getTraffic(zone.id, Number(hours)), [zone.id, hours])
  const [metric, setMetric] = useState<Metric>('congestion')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'congestion', dir: -1 })
  const [onlyIssues, setOnlyIssues] = useState(false)

  const corridors = useMemo(() => {
    const rows = [...(state.data?.corridors ?? [])]
    rows.sort((a, b) => {
      const av = a[sort.key] ?? -1
      const bv = b[sort.key] ?? -1
      return (av > bv ? 1 : av < bv ? -1 : 0) * sort.dir
    })
    return rows
  }, [state.data, sort])

  const head = (key: SortKey, label: string) => (
    <th scope="col" className="text-left py-2 font-label-badge text-label-badge text-outline uppercase" aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : -1 }))} className="inline-flex items-center gap-1 hover:text-primary">
        {label}
        {sort.key === key && <Icon name={sort.dir === 1 ? 'arrow_upward' : 'arrow_downward'} size={12} />}
      </button>
    </th>
  )

  return (
    <>
      <PageHeader eyebrow={`Discipline // 01 · ${zone.code}`} title="Traffic Intelligence" meta={state.data?.meta}>
        <Segmented label="Time window" value={hours} onChange={setHours} options={WINDOWS} />
      </PageHeader>
      <DataState state={state}>
        {(d) => {
          const sel = d.selected
          const long = d.windowHours > 24
          const rows = chartRows(d.readings, metric, long)
          const obs = observedValues(d.readings, 'congestion')
          const next = d.readings.find((r) => r.kind === 'forecast')?.values.congestion ?? null
          const kpis: Kpi[] =
            sel.congestion === null
              ? [{ id: 'ci', label: 'Congestion index', value: 'No reading', status: 'watch' }]
              : [
                  { id: 'ci', label: 'Congestion index', value: String(sel.congestion), unit: `/100 · ${trafficBand(sel.congestion)}`, status: sel.status === 'missing' ? 'watch' : sel.status },
                  { id: 'sp', label: 'Avg speed now', value: String(sel.speedKph), unit: 'km/h', status: sel.status === 'missing' ? 'watch' : sel.status },
                  { id: 'pk', label: `Peak, last ${d.windowHours}h`, value: String(Math.max(...obs)), unit: '/100', status: 'watch' },
                  { id: 'fc', label: 'Forecast +1h (sim.)', value: next === null ? '—' : String(next), unit: '/100', status: 'optimal' },
                ]
          const points: MapPoint[] = d.corridors
            .filter((c) => c.id === sel.id || !onlyIssues || c.status === 'watch' || c.status === 'critical')
            .map((c) => ({ id: c.id, label: c.name, lat: (c.path[0][0] + c.path[1][0]) / 2, lng: (c.path[0][1] + c.path[1][1]) / 2, value: c.congestion, status: c.status, path: c.path }))
          const selectCorridor = (c: Corridor) => setZoneId(c.areaId)
          const empty = !hasData(d.readings, metric)
          return (
            <>
              <KpiGrid kpis={kpis} />
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-space-md mb-space-md">
                <Panel
                  className="xl:col-span-2"
                  index={`HOURLY · ${sel.name.toUpperCase()}`}
                  title={metric === 'congestion' ? 'Congestion index (0–100)' : <>Average speed <Unit>(km/h)</Unit></>}
                  right={
                    <Segmented
                      label="Traffic metric"
                      value={metric}
                      onChange={setMetric}
                      options={[
                        { value: 'congestion', label: 'Congestion' },
                        { value: 'speed', label: 'Speed' },
                      ]}
                    />
                  }
                >
                  {empty ? (
                    <EmptyNote>No detector readings for this corridor in the selected window. The detector is offline in the demo data.</EmptyNote>
                  ) : (
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={rows} margin={{ left: -10, right: 8, top: 8 }}>
                          <defs>
                            <linearGradient id="trg" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={CHART.lime} stopOpacity={0.35} />
                              <stop offset="100%" stopColor={CHART.lime} stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke={CHART.grid} vertical={false} />
                          <XAxis dataKey="t" stroke={CHART.muted} tick={{ fontSize: 11 }} minTickGap={36} />
                          <YAxis stroke={CHART.muted} tick={{ fontSize: 11 }} domain={metric === 'congestion' ? [0, 100] : [0, 60]} />
                          <Tooltip {...chartTooltipStyle} labelFormatter={(_, p) => `${p?.[0]?.payload?.full ?? ''}${p?.[0]?.payload?.isForecast ? ' · forecast (simulated)' : ''}`} />
                          {metric === 'congestion' && <ReferenceLine y={40} stroke={STATUS_COLOR.watch} strokeDasharray="3 5" label={{ value: 'moderate 40', fill: STATUS_COLOR.watch, fontSize: 10, position: 'insideTopLeft' }} />}
                          {metric === 'congestion' && <ReferenceLine y={70} stroke={STATUS_COLOR.critical} strokeDasharray="3 5" label={{ value: 'heavy 70', fill: STATUS_COLOR.critical, fontSize: 10, position: 'insideTopLeft' }} />}
                          <Area key={`o-${metric}-${d.windowHours}`} name="Observed" type="monotone" dataKey="observed" stroke={CHART.lime} strokeWidth={2} fill="url(#trg)" connectNulls={false} animationDuration={500} />
                          <Area key={`f-${metric}-${d.windowHours}`} name="Forecast (simulated)" type="monotone" dataKey="forecast" stroke={CHART.lime} strokeWidth={2} strokeDasharray="5 4" fill="none" connectNulls={false} animationDuration={500} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <SeriesKey extra={<span>Hourly interval · last {d.windowHours}h + {d.forecastHours}h forecast · IST</span>} />
                </Panel>
                <Panel index="CORRIDORS" title="Ranked corridors">
                  <div className="overflow-x-auto">
                    <table className="w-full font-label-code text-label-code">
                      <thead>
                        <tr>
                          {head('name', 'Corridor')}
                          {head('congestion', 'Index')}
                          {head('speedKph', 'km/h')}
                        </tr>
                      </thead>
                      <tbody>
                        {corridors.map((c) => {
                          const on = c.id === sel.id
                          return (
                            <tr key={c.id} className={`border-t border-outline-variant/20 ${on ? 'bg-primary-container/10' : ''}`}>
                              <td className="py-1.5 pr-2 text-primary">
                                <button onClick={() => selectCorridor(c)} aria-pressed={on} className="inline-flex items-center gap-2 text-left hover:text-primary-container">
                                  <StatusDot status={c.status} />
                                  {c.name}
                                </button>
                              </td>
                              <td className="py-1.5 text-on-surface-variant tabular-nums">{c.congestion ?? '—'}</td>
                              <td className="py-1.5 text-on-surface-variant tabular-nums">{c.speedKph ?? '—'}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              </div>
              <Panel index="CORRIDOR CONGESTION // LATEST HOUR" title="Network map" right={<Toggle on={onlyIssues} onChange={setOnlyIssues} label="Watch + critical only" />}>
                <PointMap center={[zone.lat, zone.lng]} zoom={12} points={points} selectedId={sel.id} onSelect={(id) => setZoneId(d.corridors.find((c) => c.id === id)?.areaId ?? zone.id)} unit="/100" legend={LAYERS.traffic.legend} legendTitle={LAYERS.traffic.legendTitle} />
                <p className="font-label-code text-label-code text-on-surface-variant mt-3 min-h-[1rem]">
                  {sel.name} · {sel.congestion === null ? 'no reading' : `congestion ${sel.congestion}/100 (${trafficBand(sel.congestion)}), ${sel.speedKph} km/h`} · latest value is an illustrative simulation, not a live detector feed.
                </p>
              </Panel>
            </>
          )
        }}
      </DataState>
    </>
  )
}
