import { useReducedMotion } from 'framer-motion'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCity } from '../../context/CityContext'
import { useTheme } from '../../context/ThemeContext'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { Icon } from '../ui/Icon'
import { Reveal } from '../motion/Reveal'
import { Coord, fmtLat, fmtLng } from './KolkataStrip'

const Scene = lazy(() => import('./Kolkata3DScene'))

/** Landing section: Kolkata's areas as 3D points on a map. Selecting a point updates the area everywhere (including the hero coordinates). */
export function Kolkata3D() {
  const { zones, zone, setZoneId } = useCity()
  const { theme } = useTheme()
  const reduce = !!useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)

  // Render the 3D scene only while it is on screen (saves battery on phones).
  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '120px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <section id="kolkata-3d" className="w-full px-gutter md:px-margin py-space-xl scroll-mt-20">
      <Reveal>
        <span className="font-label-badge text-label-badge uppercase tracking-widest text-primary-container block mb-1">KOLKATA // 3D POINTS</span>
        <h2 className="font-headline-md text-headline-md uppercase text-primary font-bold">Explore Kolkata in 3D</h2>
        <p className="mt-2 max-w-2xl font-body-md text-body-md text-on-surface-variant">Every area in the console is a point on the map. Tap or click a point to select it; its latitude and longitude update right away, here and at the top of the page.</p>
      </Reveal>

      <div className="mt-space-lg grid grid-cols-1 lg:grid-cols-3 gap-space-md">
        <div ref={box} className="relative lg:col-span-2 h-[400px] md:h-[520px] rounded-xl bg-surface-container overflow-hidden border border-outline-variant/30">
          <ErrorBoundary
            fallback={<div role="status" className="h-full flex items-center justify-center text-center p-space-lg font-body-md text-on-surface-variant">The 3D view needs WebGL, which is not available here. Pick an area from the list instead.</div>}
          >
            <Suspense fallback={<div className="h-full animate-pulse" role="status" aria-label="Loading 3D map" />}>
              <Scene zones={zones} selectedId={zone.id} onSelect={setZoneId} dark={theme === 'dark'} reduce={reduce} active={active} />
            </Suspense>
          </ErrorBoundary>
          <div className="pointer-events-none absolute left-3 top-3 right-3 flex flex-wrap items-start gap-2">
            <span className="rounded-full bg-surface-container-lowest/85 backdrop-blur px-3 py-1.5 font-label-code text-label-code uppercase text-on-surface">{zone.name}</span>
            <Coord label="LAT" value={fmtLat(zone.lat)} />
            <Coord label="LON" value={fmtLng(zone.lng)} />
          </div>
          <p className="pointer-events-none absolute left-3 bottom-3 max-w-[55%] font-label-badge text-label-badge uppercase text-outline"><span className="hidden md:inline">Move the pointer to tilt · </span>Tap a point to select</p>
        </div>

        <aside className="rounded-xl bg-surface-container p-space-md flex flex-col gap-space-sm">
          <span className="font-label-badge text-label-badge uppercase text-outline">AREAS</span>
          <ul className="flex flex-col gap-1.5" aria-label="Kolkata areas">
            {zones.map((z) => {
              const on = z.id === zone.id
              return (
                <li key={z.id}>
                  <button
                    type="button"
                    onClick={() => setZoneId(z.id)}
                    aria-pressed={on}
                    className={`w-full text-left flex items-center justify-between gap-2 rounded-lg px-3 py-2 transition-colors ${on ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-lowest hover:bg-surface-container-high text-on-surface'}`}
                  >
                    <span className="min-w-0">
                      <span className="block font-label-code text-label-code uppercase truncate">{z.name}</span>
                      <span className={`block font-label-badge text-label-badge uppercase truncate ${on ? 'text-on-primary-container/70' : 'text-outline'}`}>{z.kind}</span>
                    </span>
                    <span className={`font-label-badge text-label-badge tabular-nums shrink-0 ${on ? '' : 'text-outline'}`}>{z.lat.toFixed(3)}, {z.lng.toFixed(3)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <Link to="/dashboard" className="mt-1 inline-flex items-center justify-center gap-space-xs h-10 rounded-full bg-surface-container-lowest text-on-surface font-label-code text-label-code uppercase hover:bg-surface-container-high transition-colors">
            Open {zone.name} in console <Icon name="arrow_outward" size={16} />
          </Link>
        </aside>
      </div>
    </section>
  )
}
