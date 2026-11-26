import { AnimatePresence, motion, useReducedMotion, type MotionProps } from 'framer-motion'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Reveal } from '../motion/Reveal'
import { Icon } from '../ui/Icon'
import { useAsync } from '../../hooks/useAsync'
import { fmtIST } from '../../lib/time'
import { aqiCategory, trafficBand } from '../../lib/scales'
import { api } from '../../services/api'

type Mode = 'traffic' | 'air' | 'noise'

const DRAW = {
  initial: { pathLength: 0 },
  animate: { pathLength: 1 },
  transition: { duration: 0.9, ease: 'easeOut' },
} as unknown as MotionProps

const MODES: Record<Mode, { tab: string; node: string; desc: string; path: string }> = {
  traffic: {
    tab: 'KINETICS', node: 'SECTOR V RING',
    desc: 'Simulated corridor congestion for the Sector V ring. Hourly index with a short simulated forecast.',
    path: 'M0 60 Q30 20, 60 45 T120 30 T180 50 T240 15',
  },
  air: {
    tab: 'AEROSOLS', node: 'ESPLANADE STATION',
    desc: 'Simulated particulate readings (PM2.5, PM10) and AQI for a central Kolkata station.',
    path: 'M0 30 Q30 62, 60 40 T120 52 T180 28 T240 46',
  },
  noise: {
    tab: 'ACOUSTICS', node: 'AMRI HEALTHCARE CORRIDOR',
    desc: 'Simulated day and evening sound levels in dB(A) near a hospital frontage, against the silence-zone limit.',
    path: 'M0 48 Q30 55, 60 38 T120 58 T180 36 T240 50',
  },
}

export function Sandbox() {
  const [mode, setMode] = useState<Mode>('traffic')
  const reduce = useReducedMotion()
  const m = MODES[mode]
  const ov = useAsync(() => api.getOverview(), [])
  const rowOf = (id: string) => ov.data?.rows.find((r) => r.area.id === id)
  const live = (() => {
    if (!ov.data) return { val: ov.error ? 'Demo data unavailable' : 'Loading…', a: '—', b: '—' }
    const stamp = fmtIST(ov.data.meta.asOf)
    if (mode === 'traffic') {
      const r = rowOf('sector-v')
      return { val: r?.traffic == null ? 'No reading' : `${r.traffic} / 100`, a: r?.traffic == null ? '—' : trafficBand(r.traffic), b: stamp }
    }
    if (mode === 'air') {
      const r = rowOf('esplanade')
      return { val: r?.aqi == null ? 'No reading' : `AQI ${r.aqi}`, a: r?.aqi == null ? '—' : aqiCategory(r.aqi), b: stamp }
    }
    const r = rowOf('amri')
    return { val: r?.noiseDb == null ? 'No reading' : `${r.noiseDb} dB(A)`, a: r?.noiseDb == null ? '—' : 'Day Leq vs 50 limit', b: stamp }
  })()
  const tx = { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6 }, transition: { duration: 0.25 } }
  const endY = Number(m.path.split(' ').pop())

  return (
    <section id="console-demo" className="w-full px-gutter md:px-margin py-space-xl scroll-mt-20">
      <Reveal>
        <div className="rounded-xl bg-surface-container p-space-lg md:p-space-xl relative overflow-hidden">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-space-md mb-space-lg">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse" />
                <span className="font-label-badge text-label-badge text-primary-container uppercase">SIMULATED TELEMETRY · DEMO DATA</span>
              </div>
              <h3 className="font-headline-md text-headline-md uppercase text-primary font-bold">UrbanMind Demo Sandbox</h3>
            </div>
            <div role="tablist" aria-label="Telemetry mode" className="flex items-center gap-space-xs bg-surface-container-lowest p-1.5 rounded-full font-label-code text-label-code">
              {(Object.keys(MODES) as Mode[]).map((k) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={mode === k}
                  onClick={() => setMode(k)}
                  className="relative px-4 py-1.5 rounded-full transition-colors"
                >
                  {mode === k && (
                    <motion.span layoutId="sandbox-pill" className="absolute inset-0 rounded-full bg-primary-container" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                  )}
                  <span className={`relative ${mode === k ? 'text-on-primary-container font-semibold' : 'text-on-surface-variant hover:text-on-surface'}`}>{MODES[k].tab}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-space-md">
            <div className="rounded bg-surface-container-lowest p-space-md flex flex-col justify-between">
              <AnimatePresence mode="wait">
                <motion.div key={mode} {...(reduce ? {} : tx)}>
                  <span className="font-label-badge text-label-badge text-outline uppercase block mb-1">NODE CLUSTER</span>
                  <span className="font-headline-sm text-body-lg text-primary font-bold block">{m.node}</span>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-2">{m.desc}</p>
                </motion.div>
              </AnimatePresence>
              <div className="pt-space-md mt-space-md">
                <span className="font-label-badge text-label-badge text-outline uppercase block">CURRENT METRIC</span>
                <AnimatePresence mode="wait">
                  <motion.span key={mode} {...(reduce ? {} : tx)} className="font-headline-sm text-headline-sm text-primary-container font-bold block">
                    {live.val}
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>

            <div className="rounded bg-surface-container-lowest p-space-md flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="font-label-badge text-label-badge text-outline uppercase">ILLUSTRATIVE TREND SKETCH</span>
                <span className="font-label-badge text-label-badge text-secondary-fixed">SIMULATED</span>
              </div>
              <div className="w-full h-28 flex items-center justify-center">
                <svg className="w-full h-full text-primary-container" fill="none" viewBox="0 0 240 80" role="img" aria-label={`${m.tab} sample time series`}>
                  <motion.path key={`a-${mode}`} d={`${m.path} L240 80 L0 80 Z`} fill="currentColor" fillOpacity="0.08" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.6 }} />
                  <motion.path key={`b-${mode}`} d={m.path} stroke="currentColor" strokeWidth="2.5" {...(reduce ? {} : DRAW)} />
                  <circle className="animate-ping" cx="240" cy={endY} fill="rgb(var(--c-primary))" r="4" />
                </svg>
              </div>
              <div className="flex items-center justify-between font-label-badge text-label-badge text-outline pt-2">
                <span>EARLIER</span>
                <span>SIMULATED</span>
                <span>LATER</span>
              </div>
            </div>

            <div className="rounded bg-surface-container-lowest p-space-md flex flex-col justify-between">
              <div>
                <span className="font-label-badge text-label-badge text-outline uppercase block mb-1">DATA STATUS</span>
                <div className="space-y-2.5 mt-space-sm text-body-sm">
                  <Row k="STATUS BAND" v={live.a} cls="text-primary font-semibold" mode={mode} />
                  <Row k="LATEST TIMESTAMP" v={live.b} cls="text-secondary-fixed font-semibold" mode={mode} />
                  <div className="flex items-center justify-between">
                    <span className="text-on-surface-variant font-label-code text-label-code">DATA SOURCE</span>
                    <span className="text-outline font-label-badge text-label-badge">SIMULATED</span>
                  </div>
                </div>
              </div>
              <div className="pt-space-md">
                <Link
                  to="/dashboard"
                  className="w-full py-2.5 rounded bg-surface-container-high hover:bg-surface-bright text-primary font-label-code text-label-code font-bold uppercase transition-colors flex items-center justify-center gap-2"
                >
                  <Icon name="terminal" size={16} /> OPEN FULL CONSOLE
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

function Row({ k, v, cls, mode }: { k: string; v: string; cls: string; mode: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-on-surface-variant font-label-code text-label-code">{k}</span>
      <AnimatePresence mode="wait">
        <motion.span key={mode + v} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className={cls}>
          {v}
        </motion.span>
      </AnimatePresence>
    </div>
  )
}
