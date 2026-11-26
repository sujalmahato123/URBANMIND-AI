import { motion, useReducedMotion } from 'framer-motion'
import { lazy, Suspense, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Endless from '@/components/ui/endless'
import { CORRIDOR_PHOTOS } from '../../data/photoCredits'
import { useTheme } from '../../context/ThemeContext'
import { EASE } from '../../lib/motion'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { Icon } from '../ui/Icon'

const RobotHero = lazy(() => import('../ui/robot-hero'))
const CORRIDOR_IMAGES = CORRIDOR_PHOTOS.map((p) => p.src)

function Line({ children, delay }: { children: ReactNode; delay: number }) {
  const reduce = useReducedMotion()
  return (
    <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
      <motion.span className="block" initial={reduce ? false : { y: '110%' }} animate={{ y: 0 }} transition={{ duration: 0.9, delay, ease: EASE }}>
        {children}
      </motion.span>
    </span>
  )
}

export function Hero() {
  const reduce = useReducedMotion()
  const { theme } = useTheme()

  const fade = (d: number) => ({
    initial: reduce ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay: d, ease: EASE },
  })

  return (
    <section id="platform" className="relative w-full flex flex-col scroll-mt-20">
      <motion.div {...fade(0.1)} className="w-full px-gutter md:px-margin pt-space-lg md:pt-space-xl pb-space-md flex flex-wrap items-center justify-between gap-space-sm">
        <div className="flex items-center gap-space-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-ping" />
          <span className="font-label-badge text-label-badge uppercase tracking-widest text-primary-container">KOLKATA • DEMO DATA • SIMULATED</span>
        </div>
        <div className="font-label-code text-label-code text-outline uppercase flex items-center gap-space-md">
          <span>LAT 22.5867° N • LON 88.4178° E</span>
          <span className="hidden sm:inline text-surface-container-highest">/</span>
          <span className="hidden sm:inline text-on-surface-variant">SECTOR-V SYNCHRONOUS FIELD</span>
        </div>
      </motion.div>

      <Endless images={CORRIDOR_IMAGES} className="h-[86vh] min-h-[640px]" label="Photo corridor of Salt Lake, Nalban wetlands and AMRI hospitals in Kolkata">
        <div className="relative h-full flex flex-col items-center justify-center text-center px-gutter-mobile md:px-gutter">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_44%_50%_at_50%_50%,rgb(var(--c-surface-container-lowest)/0.92),rgb(var(--c-surface-container-lowest)/0.6)_55%,transparent_100%)]"
          />
          <motion.span
            {...fade(0.2)}
            className="mb-space-md inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-outline-variant bg-surface-container-lowest/80 backdrop-blur-md font-label-badge text-label-badge uppercase text-on-surface"
          >
            <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse" />
            Urban Planning Intelligence // Kolkata Pilot
          </motion.span>
          <h1 className="font-display-hero text-headline-lg-mobile md:text-display-hero uppercase tracking-tighter text-primary font-bold leading-none">
            <Line delay={0.3}>We engineer</Line>
            <Line delay={0.45}>cities that</Line>
            <Line delay={0.6}>
              <span className="text-primary-container drop-shadow-[0_0_35px_rgba(209,240,49,0.35)]">last.</span>
            </Line>
          </h1>
          <motion.p {...fade(0.85)} className="mt-space-lg max-w-md font-body-md text-body-md text-on-surface-variant leading-relaxed">
            One City. Four AI Systems. A Sustainable Future. Forecasting traffic congestion, air pollution, noise levels and satellite-based vegetation for Kolkata, shown here with clearly labeled demo data.
          </motion.p>
          <motion.div {...fade(1.0)} className="mt-space-lg flex flex-wrap items-center justify-center gap-space-sm">
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-space-xs px-6 py-3 rounded-full bg-primary-container text-on-primary-container font-label-code text-label-code font-bold uppercase transition-all duration-300 hover:brightness-110 hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(209,240,49,0.4)]"
            >
              Launch UrbanMind Console
              <Icon name="arrow_outward" size={16} />
            </Link>
            <a
              href="#signature-landmarks"
              className="liquid inline-flex items-center justify-center gap-space-xs px-7 py-3.5 rounded-full bg-surface-container text-on-surface font-label-code text-label-code font-medium uppercase transition-colors"
            >
              View Kolkata Sites
              <Icon name="chevron_right" size={16} />
            </a>
          </motion.div>
        </div>
      </Endless>

      <div className="w-full px-gutter md:px-margin pt-space-xl pb-space-xl">
        <motion.div id="robot-stage" {...fade(0.2)}>
          <ErrorBoundary>
            <Suspense fallback={<div className="w-full h-[640px] md:h-[780px] animate-pulse" role="status" aria-label="Loading robot" />}>
              <RobotHero
                dark={theme === 'dark'}
                backgroundText="KOLKATA"
                navItems={[
                  { label: 'Traffic', to: '/dashboard/traffic', icon: 'traffic', accent: ['#3b2cff', '#f050ff'] },
                  { label: 'Air Quality', to: '/dashboard/air', icon: 'air', accent: ['#0a6cff', '#2fe0c4'] },
                  { label: 'Noise', to: '/dashboard/noise', icon: 'graphic_eq', accent: ['#7c3aed', '#f050ff'] },
                  { label: 'Green Space', to: '/dashboard/green', icon: 'park', accent: ['#10b981', '#d1f031'] },
                ]}
                secondaryText="Overview Map"
                secondaryTo="/dashboard"
                ctaText="Launch Console"
                ctaTo="/dashboard"
              />
            </Suspense>
          </ErrorBoundary>
        </motion.div>
      </div>
    </section>
  )
}
