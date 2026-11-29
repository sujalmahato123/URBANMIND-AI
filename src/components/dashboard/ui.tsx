import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import { fmtIST } from '../../lib/time'
import type { DemoMeta, Kpi, Status } from '../../services/types'
import { Icon } from '../ui/Icon'

export const STATUS_COLOR: Record<Status | 'missing', string> = { optimal: 'rgb(var(--status-optimal))', watch: 'rgb(var(--status-watch))', critical: 'rgb(var(--status-critical))', missing: 'rgb(var(--c-outline))' }
/** Leaflet needs literal colours, so maps pick from this table by theme. */
export const STATUS_HEX = {
  dark: { optimal: '#4edea3', watch: '#d1f031', critical: '#ffb4ab', missing: '#8e9192' },
  light: { optimal: '#059669', watch: '#b48200', critical: '#ba1a1a', missing: '#757777' },
} as const
export const CHART = {
  lime: 'rgb(var(--chart-lime))',
  green: 'rgb(var(--chart-green))',
  cyan: 'rgb(var(--chart-cyan))',
  white: 'rgb(var(--c-on-surface))',
  muted: 'rgb(var(--chart-muted))',
  grid: 'rgb(var(--chart-grid))',
}

export function DemoBadge({ meta }: { meta?: DemoMeta }) {
  return (
    <span
      title="All figures on this page are simulated demo values, not measurements."
      className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full border border-primary-container/25 bg-primary-container/10 text-primary-container font-label-badge text-label-badge uppercase"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
      {meta?.label ?? 'Demo data · Simulated'}
    </span>
  )
}

export function PageHeader({ eyebrow, title, meta, children }: { eyebrow: string; title: string; meta?: DemoMeta; children?: ReactNode }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-md mb-space-lg">
      <div>
        <span className="font-label-code text-label-code text-primary-container uppercase tracking-wider block mb-1">{eyebrow}</span>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-md uppercase text-primary tracking-tight font-bold">{title}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-space-sm">
        {meta && <span className="font-label-badge text-label-badge text-outline uppercase">As of {fmtIST(meta.asOf)}</span>}
        <DemoBadge meta={meta} />
        {children}
      </div>
    </div>
  )
}

/** Keeps a measurement unit exactly as written inside an uppercase heading (CSS uppercase turns "µg/m³" into "MG/M³", "dB" into "DB", "km/h" into "KM/H"). */
export const Unit = ({ children }: { children: ReactNode }) => <span className="normal-case">{children}</span>

export function Panel({ title, index, right, children, className = '' }: { title?: ReactNode; index?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg bg-surface-container p-space-lg ${className}`}>
      {(title || right) && (
        <header className="flex flex-wrap items-start justify-between gap-space-sm mb-space-md">
          <div className="min-w-0">
            {index && <span className="font-label-badge text-label-badge text-outline uppercase block">{index}</span>}
            {title && <h2 className="font-headline-sm text-headline-sm uppercase text-primary font-bold">{title}</h2>}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  )
}

export function StatusDot({ status }: { status: Status | 'missing' }) {
  return <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: STATUS_COLOR[status] }} />
}

export function KpiGrid({ kpis }: { kpis: Kpi[] }) {
  const reduce = useReducedMotion()
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-space-md mb-space-md">
      {kpis.map((k, i) => (
        <motion.div
          key={k.id}
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.06, duration: 0.45 }}
          className="rounded-lg bg-surface-container p-space-md transition-colors hover:bg-surface-container-high"
        >
          <div className="flex items-center justify-between">
            <span className="font-label-badge text-label-badge text-outline uppercase">{k.label}</span>
            <StatusDot status={k.status} />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
            <span className="font-headline-md text-headline-sm md:text-headline-md text-primary font-bold">{k.value}</span>
            {k.unit && <span className="font-label-code text-label-code text-on-surface-variant">{k.unit}</span>}
          </div>
          {k.delta && <span className="font-label-badge text-label-badge text-secondary-fixed uppercase">{k.delta}</span>}
        </motion.div>
      ))}
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full items-center gap-1 bg-surface-container-lowest p-1 rounded-full font-label-code text-label-code">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button key={o.value} role="tab" aria-selected={on} onClick={() => onChange(o.value)} className="relative px-3.5 py-1.5 rounded-full">
            {on && <motion.span layoutId={`seg-${label}`} className="absolute inset-0 rounded-full bg-primary-container" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className={`relative uppercase ${on ? 'text-on-primary-container font-semibold' : 'text-on-surface-variant hover:text-on-surface'}`}>{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Toggle({ on, onChange, label, color }: { on: boolean; onChange: (v: boolean) => void; label: string; color?: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`inline-flex items-center gap-2 h-8 px-3 rounded-full border font-label-code text-label-code uppercase transition-colors ${on ? 'border-primary-container/40 bg-primary-container/10 text-primary' : 'border-outline-variant/40 text-on-surface-variant hover:text-on-surface'}`}
    >
      <span className="w-2 h-2 rounded-full" style={{ background: on ? (color ?? CHART.lime) : 'rgb(var(--c-outline-variant))' }} />
      {label}
    </button>
  )
}

export function DataState<T>({ state, children, height = 'h-72' }: { state: { data: T | null; loading: boolean; error: string | null; reload: () => void }; children: (d: T) => ReactNode; height?: string }) {
  if (state.error)
    return (
      <div role="alert" className={`${height} rounded-lg bg-surface-container flex flex-col items-center justify-center gap-3 text-center p-space-lg`}>
        <Icon name="error" size={28} className="text-error" />
        <p className="font-body-md text-on-surface-variant">Could not load data: {state.error}</p>
        <button onClick={state.reload} className="px-4 py-2 rounded-full bg-surface-container-high hover:bg-surface-bright text-primary font-label-code text-label-code uppercase">
          Retry
        </button>
      </div>
    )
  if (!state.data)
    return (
      <div role="status" aria-label="Loading" className="space-y-space-md animate-pulse">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-space-md">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-surface-container" />
          ))}
        </div>
        <div className={`${height} rounded-lg bg-surface-container`} />
      </div>
    )
  return (
    <div aria-busy={state.loading} className={`transition-opacity duration-150 ${state.loading ? 'opacity-60' : ''}`}>
      {children(state.data)}
    </div>
  )
}

export function EmptyNote({ children, height = 'h-72' }: { children: ReactNode; height?: string }) {
  return (
    <div role="status" className={`${height} flex flex-col items-center justify-center gap-2 text-center rounded bg-surface-container-lowest p-space-lg`}>
      <Icon name="info" size={28} className="text-outline" />
      <p className="font-body-md text-on-surface-variant">{children}</p>
    </div>
  )
}

export interface LocationItem {
  id: string
  name: string
  sub?: string
  value: string
  status: Status | 'missing'
}
/** Selectable location list. Selection is the same state that drives the map and charts. */
export function LocationList({ items, selectedId, onSelect, label }: { items: LocationItem[]; selectedId: string; onSelect: (id: string) => void; label: string }) {
  return (
    <ul aria-label={label} className="space-y-2 max-h-[22rem] overflow-y-auto pr-1">
      {items.map((it) => {
        const sel = it.id === selectedId
        return (
          <li key={it.id}>
            <button
              onClick={() => onSelect(it.id)}
              aria-pressed={sel}
              className={`w-full text-left rounded-lg px-space-md py-2.5 border transition-colors flex items-center justify-between gap-3 ${sel ? 'border-primary-container/60 bg-primary-container/10' : 'border-outline-variant/30 bg-surface-container-lowest hover:border-primary-container/40'}`}
            >
              <span className="min-w-0">
                <span className="font-label-code text-label-code text-primary block truncate">{it.name}</span>
                {it.sub && <span className="font-label-badge text-label-badge text-outline uppercase block truncate">{it.sub}</span>}
              </span>
              <span className="inline-flex items-center gap-2 font-label-code text-label-code text-on-surface-variant tabular-nums shrink-0">
                <StatusDot status={it.status} />
                {it.value}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Shows what the dashed line means and that the forecast is simulated. */
export function SeriesKey({ forecast = true, extra, observedLabel = 'Observed (sample)' }: { forecast?: boolean; extra?: ReactNode; observedLabel?: string }) {
  return (
    <p className="font-label-badge text-label-badge text-outline uppercase mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="inline-flex items-center gap-1.5">
        <span className="inline-block w-5 border-t-2 border-primary-container" /> {observedLabel}
      </span>
      {forecast && (
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-5 border-t-2 border-dashed border-primary-container" /> Forecast (simulated)
        </span>
      )}
      {extra}
    </p>
  )
}

export const chartTooltipStyle = {
  contentStyle: { background: 'rgb(var(--c-surface-container-lowest))', border: '1px solid rgb(var(--c-outline-variant))', borderRadius: 8, fontFamily: 'JetBrains Mono', fontSize: 11 },
  labelStyle: { color: 'rgb(var(--c-on-surface-variant))' },
  itemStyle: { color: 'rgb(var(--c-on-surface))' },
  cursor: { stroke: 'rgb(var(--c-outline-variant))' },
}
