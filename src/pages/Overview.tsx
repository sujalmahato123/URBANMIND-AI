import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PointMap } from '../components/dashboard/PointMap'
import { DataState, KpiGrid, LocationList, PageHeader, Panel, Segmented } from '../components/dashboard/ui'
import { Icon } from '../components/ui/Icon'
import { useCity } from '../context/CityContext'
import { useAsync } from '../hooks/useAsync'
import { useHourKey } from '../hooks/useNow'
import { LAYERS, NOISE_LIMITS, aqiCategory, aqiStatus, coverageStatus, noiseStatus, trafficBand, trafficStatus } from '../lib/scales'
import { api } from '../services/api'
import type { AreaSnapshot, Kpi, Layer, MapPoint } from '../services/types'

const MODULES: { layer: Layer; to: string; icon: string; label: string }[] = [
  { layer: 'traffic', to: '/dashboard/traffic', icon: 'traffic', label: 'Traffic Intelligence' },
  { layer: 'air', to: '/dashboard/air', icon: 'air', label: 'Air Quality' },
  { layer: 'noise', to: '/dashboard/noise', icon: 'graphic_eq', label: 'Noise Mapping' },
  { layer: 'green', to: '/dashboard/green', icon: 'park', label: 'Green Space' },
]

const valueOf = (r: AreaSnapshot, l: Layer): number | null => (l === 'traffic' ? r.traffic : l === 'air' ? r.aqi : l === 'noise' ? r.noiseDb : r.coveragePct)
const statusOf = (r: AreaSnapshot, l: Layer) =>
  l === 'traffic' ? trafficStatus(r.traffic) : l === 'air' ? aqiStatus(r.aqi) : l === 'noise' ? noiseStatus(r.noiseDb, NOISE_LIMITS[r.area.noiseClass].day) : coverageStatus(r.coveragePct)
const fmt = (v: number | null, l: Layer) => (v === null ? '—' : l === 'traffic' ? `${v}/100` : l === 'air' ? `AQI ${v}` : l === 'noise' ? `${v} dB(A)` : `${v}%`)

export default function Overview() {
  const { zone, setZoneId } = useCity()
  const hourKey = useHourKey()
  const state = useAsync(() => api.getOverview(), [hourKey])
  const [layer, setLayer] = useState<Layer>('traffic')
  const L = LAYERS[layer]

  return (
    <>
      <PageHeader eyebrow={`Overview // Kolkata · ${zone.code}`} title={zone.name} meta={state.data?.meta}>
        <Segmented
          label="Map layer"
          value={layer}
          onChange={setLayer}
          options={MODULES.map((m) => ({ value: m.layer, label: LAYERS[m.layer].label }))}
        />
      </PageHeader>
      <DataState state={state}>
        {(d) => {
          const row = d.rows.find((r) => r.area.id === zone.id) ?? d.rows[0]
          const k = (id: string, label: string, l: Layer, extra?: string): Kpi => ({
            id,
            label,
            value: valueOf(row, l) === null ? 'No reading' : String(valueOf(row, l)),
            unit: valueOf(row, l) === null ? undefined : extra,
            status: statusOf(row, l) === 'missing' ? 'watch' : (statusOf(row, l) as 'optimal'),
          })
          const kpis: Kpi[] = [
            k('t', 'Traffic · congestion', 'traffic', row.traffic === null ? undefined : `/100 · ${trafficBand(row.traffic)}`),
            k('a', 'Air · AQI', 'air', row.aqi === null ? undefined : aqiCategory(row.aqi)),
            k('n', 'Noise · day Leq', 'noise', 'dB(A)'),
            k('g', 'Green · coverage', 'green', '% of area'),
          ]
          const points: MapPoint[] = d.rows.map((r) => ({ id: r.area.id, label: r.area.name, lat: r.area.lat, lng: r.area.lng, value: valueOf(r, layer), status: statusOf(r, layer) }))
          return (
            <>
              <KpiGrid kpis={kpis} />
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-space-md mb-space-md">
                <Panel className="xl:col-span-2" index={`KOLKATA // ${L.label.toUpperCase()} LAYER`} title="Kolkata map">
                  <PointMap center={[22.5726, 88.3799]} zoom={11} height="h-[420px]" points={points} selectedId={zone.id} onSelect={setZoneId} unit={L.unit} legend={L.legend} legendTitle={L.legendTitle} />
                  <p className="font-label-code text-label-code text-on-surface-variant mt-3">
                    {zone.name} · {fmt(valueOf(row, layer), layer)}. Latest reading per area; switch layers above to change the legend and values.
                  </p>
                </Panel>
                <Panel index="LOCATIONS" title="Select area">
                  <LocationList
                    label="Kolkata areas"
                    selectedId={zone.id}
                    onSelect={setZoneId}
                    items={d.rows.map((r) => ({ id: r.area.id, name: r.area.name, sub: r.area.kind, value: fmt(valueOf(r, layer), layer), status: statusOf(r, layer) }))}
                  />
                </Panel>
              </div>
              <Panel index="OPEN SELECTED AREA IN" title="Jump to">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-sm">
                  {MODULES.map((m) => (
                    <Link key={m.to} to={m.to} className="group flex items-center justify-between rounded-lg bg-surface-container-lowest hover:bg-surface-container-high p-space-md transition-colors">
                      <span className="flex items-center gap-3 font-label-code text-label-code uppercase text-primary">
                        <Icon name={m.icon} size={20} className="text-primary-container" />
                        {m.label}
                      </span>
                      <Icon name="arrow_forward" size={16} className="text-outline group-hover:text-primary-container transition-colors" />
                    </Link>
                  ))}
                </div>
              </Panel>
            </>
          )
        }}
      </DataState>
    </>
  )
}
