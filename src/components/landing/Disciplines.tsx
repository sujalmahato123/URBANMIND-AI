import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { GlowCard } from '@/components/ui/spotlight-card'
import { Reveal } from '../motion/Reveal'
import { ScrollWords } from '../motion/ScrollWords'
import { Icon } from '../ui/Icon'
import { useAsync } from '../../hooks/useAsync'
import { useHourKey } from '../../hooks/useNow'
import { api } from '../../services/api'

const dash = 'group-hover:animate-um-dash'

interface Card {
  glow: 'orange' | 'cyan' | 'purple' | 'green'
  n: string
  badge: string
  badgeColor: string
  dot: string
  pulse?: boolean
  title: string
  body: string
  label: string
  value: string
  to: string
  svg: ReactNode
}

const CARDS: Card[] = [
  {
    glow: 'orange', n: '01', badge: 'OPTIMAL', badgeColor: 'text-secondary-fixed', dot: 'bg-secondary-fixed', pulse: true,
    title: 'AI Traffic Intelligence',
    body: 'Corridor kinetics, dynamic signal synchronization, and predictive freight congestion wave damping along high-density arteries.',
    label: 'THROUGHPUT VOLUME', value: '32,400 / hr (EM Bypass)', to: '/dashboard/traffic',
    svg: (
      <>
        <path d="M100 10 L180 50 L100 90 L20 50 Z" opacity="0.4" strokeDasharray="2 3" strokeWidth="1" className={dash} />
        <path d="M100 40 L130 55 L130 75 L100 60 Z" strokeWidth="1.5" />
        <path d="M100 40 L70 55 L70 75 L100 60 Z" strokeWidth="1.5" />
        <path d="M100 40 L130 55 L100 70 L70 55 Z" fill="currentColor" fillOpacity="0.1" strokeWidth="1.5" />
        <path d="M40 60 L100 30 L160 60" stroke="rgb(var(--c-primary-container))" strokeLinecap="round" strokeWidth="2" />
        <circle cx="100" cy="30" fill="rgb(var(--c-primary-container))" r="3" />
        <circle cx="40" cy="60" fill="rgb(var(--c-secondary-fixed))" r="2.5" />
        <circle cx="160" cy="60" fill="rgb(var(--c-secondary-fixed))" r="2.5" />
      </>
    ),
  },
  {
    glow: 'cyan', n: '02', badge: 'DISPERSION MODEL', badgeColor: 'text-primary-container', dot: 'bg-primary-container',
    title: 'Atmospheric Plumes & Air Quality',
    body: 'Micro-scale aerosol chemistry tracking, thermal inversion forecasting, and Eulerian boundary-layer particulate dispersion analysis.',
    label: 'PEAK REDUCTION TARGET', value: 'PM2.5 -19.4 μg/m³ delta', to: '/dashboard/air',
    svg: (
      <>
        <line opacity="0.3" strokeDasharray="4 4" strokeWidth="1" x1="30" x2="170" y1="90" y2="90" />
        <path d="M40 85 C60 80, 80 50, 110 40 C140 30, 170 20, 185 20" stroke="currentColor" strokeDasharray="3 3" strokeWidth="1" className={dash} />
        <path d="M40 85 C70 85, 90 70, 130 55 C160 45, 175 40, 185 40" stroke="rgb(var(--c-primary-container))" strokeWidth="2" />
        <path d="M40 85 C80 90, 100 85, 140 75 C165 70, 175 65, 185 65" stroke="currentColor" strokeDasharray="3 3" strokeWidth="1" className={dash} />
        <circle cx="40" cy="85" fill="rgb(var(--c-primary-container))" r="4" />
        <circle cx="130" cy="55" fill="rgb(var(--c-tertiary-fixed-dim))" r="3" />
      </>
    ),
  },
  {
    glow: 'purple', n: '03', badge: '3D CANYONS', badgeColor: 'text-tertiary-fixed-dim', dot: 'bg-tertiary-fixed-dim',
    title: 'Acoustic Soundscapes',
    body: 'Urban canyon sound reverberation modeling, decibel dissipation barriers, and automated quiet corridor preservation for healthcare sectors.',
    label: 'CIVIC QUIET ZONES', value: '14 Protected Facilities', to: '/dashboard/noise',
    svg: (
      <>
        <rect height="65" strokeWidth="1.5" width="28" x="25" y="30" />
        <rect height="75" strokeWidth="1.5" width="30" x="145" y="20" />
        <circle cx="100" cy="70" r="15" stroke="rgb(var(--c-primary-container))" strokeDasharray="2 2" strokeWidth="1.5" className={dash} />
        <circle cx="100" cy="70" opacity="0.7" r="30" stroke="rgb(var(--c-primary-container))" strokeWidth="1.5" />
        <circle cx="100" cy="70" opacity="0.4" r="45" stroke="currentColor" strokeDasharray="3 3" strokeWidth="1" className={dash} />
        <circle cx="100" cy="70" fill="rgb(var(--c-primary-container))" r="3" />
      </>
    ),
  },
  {
    glow: 'green', n: '04', badge: 'MULTI-SPECTRAL', badgeColor: 'text-secondary-fixed', dot: 'bg-secondary-fixed',
    title: 'Green Canopy & Microclimate',
    body: 'Satellite multi-spectral NDVI tracking, thermal island cooling simulation, and botanical buffer placement for optimized solar reflection.',
    label: 'SURFACE NDVI TRANSITION', value: '0.42 → 0.68 Target Index', to: '/dashboard/green',
    svg: (
      <>
        <path d="M30 60 L100 20 L170 60 L100 100 Z" opacity="0.4" strokeWidth="1" />
        <polygon fill="rgb(var(--c-secondary-fixed))" fillOpacity="0.08" points="100,35 140,58 100,80 60,58" stroke="rgb(var(--c-secondary-fixed))" strokeWidth="1.5" />
        <polygon fill="rgb(var(--c-primary-container))" fillOpacity="0.2" points="100,45 125,60 100,74 75,60" stroke="rgb(var(--c-primary-container))" strokeWidth="2" />
        <circle cx="100" cy="59" fill="rgb(var(--c-primary-container))" r="3" />
        <line stroke="rgb(var(--c-primary-container))" strokeDasharray="2 2" strokeWidth="1" x1="100" x2="100" y1="59" y2="15" className={dash} />
        <circle cx="100" cy="15" fill="rgb(var(--c-primary))" r="2" />
      </>
    ),
  },
]

const SAMPLE: Record<string, { label: string; text: (r: { traffic: number | null; aqi: number | null; noiseDb: number | null; coveragePct: number | null }) => string; area: string }> = {
  '/dashboard/traffic': { label: 'CONGESTION INDEX · SECTOR V', area: 'sector-v', text: (r) => (r.traffic === null ? 'No reading' : `${r.traffic} / 100`) },
  '/dashboard/air': { label: 'LATEST AQI · ESPLANADE', area: 'esplanade', text: (r) => (r.aqi === null ? 'No reading' : `AQI ${r.aqi}`) },
  '/dashboard/noise': { label: 'DAY LEVEL · SECTOR V', area: 'sector-v', text: (r) => (r.noiseDb === null ? 'No reading' : `${r.noiseDb} dB(A)`) },
  '/dashboard/green': { label: 'VEGETATION COVER · NALBAN', area: 'nalban', text: (r) => (r.coveragePct === null ? 'No reading' : `${r.coveragePct}% of area`) },
}

export function Disciplines() {
  const hourKey = useHourKey()
  const overview = useAsync(() => api.getOverview(), [hourKey])
  const sampleFor = (to: string) => {
    const s = SAMPLE[to]
    const row = overview.data?.rows.find((r) => r.area.id === s.area)
    return { label: s.label, value: row ? s.text(row) : overview.error ? 'Data unavailable' : 'Loading…' }
  }
  return (
    <section id="neural-engines" className="w-full px-gutter md:px-margin py-space-xl relative scroll-mt-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-md mb-space-lg">
        <div>
          <span className="font-label-code text-label-code text-primary-container uppercase tracking-wider block mb-2">Computational Infrastructure</span>
          <ScrollWords
            className="font-headline-lg text-headline-lg-mobile md:text-headline-lg uppercase text-primary tracking-tight font-bold"
            lines={[{ text: 'Four disciplines.' }, { text: 'One system.' }]}
          />
        </div>
        <Reveal>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-md leading-relaxed">
            Cross-modal deep learning models continually synchronizing Kolkata's primary environmental vectors into a unified municipal telemetry network.
          </p>
        </Reveal>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
        {CARDS.map((c, i) => (
          <Reveal key={c.n} delay={(i % 2) * 0.08}>
            <GlowCard
              customSize
              glowColor={c.glow}
              radius={32}
              backdrop="rgb(var(--c-surface-container))"
              className="group !rounded-lg !aspect-auto !p-space-lg !gap-0 min-h-[380px] h-full"
            >
              <div className="flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-space-md">
                  <span className="font-label-badge text-label-badge text-outline uppercase">DISCIPLINE // {c.n}</span>
                  <span className={`font-label-badge text-label-badge ${c.badgeColor} bg-surface-container-highest px-2 py-0.5 rounded-full flex items-center gap-1.5`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${c.dot} ${c.pulse ? 'animate-pulse' : ''}`} /> {c.badge}
                  </span>
                </div>
                <div className="w-full h-36 flex items-center justify-center my-space-sm bg-surface-container-lowest/50 rounded p-space-sm overflow-hidden">
                  <svg className="w-48 h-28 text-outline group-hover:text-primary-container transition-colors duration-500" fill="none" stroke="currentColor" viewBox="0 0 200 120" aria-hidden="true">
                    {c.svg}
                  </svg>
                </div>
                <h3 className="font-headline-sm text-headline-sm uppercase text-primary font-bold mt-space-md">{c.title}</h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-space-xs">{c.body}</p>
              </div>
              <div className="pt-space-md mt-space-md flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="font-label-badge text-label-badge text-outline uppercase">{sampleFor(c.to).label}</span>
                  <span className="font-label-code text-label-code text-primary font-bold">{sampleFor(c.to).value}</span>
                </div>
                <Link to={c.to} className="font-label-badge text-label-badge text-primary-container uppercase flex items-center gap-1 group-hover:underline">
                  EXPLORE <Icon name="arrow_forward" size={14} />
                </Link>
              </div>
              </div>
            </GlowCard>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
