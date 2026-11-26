import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Reveal } from '../motion/Reveal'
import { ScrollWords } from '../motion/ScrollWords'

export function FinalCta() {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })
  const glowY = useTransform(scrollYProgress, [0, 1], [90, 0])
  const glowO = useTransform(scrollYProgress, [0, 0.8], [0.2, 1])

  return (
    <section ref={ref} className="w-full px-gutter md:px-margin pt-space-xl pb-32 relative text-center flex flex-col items-center justify-center overflow-hidden">
      <motion.div
        aria-hidden="true"
        style={reduce ? undefined : { y: glowY, opacity: glowO }}
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[1200px] max-w-[160vw] h-[340px] rounded-t-full bg-gradient-to-t from-primary-container/15 via-transparent to-transparent pointer-events-none -z-10"
      />
      <div aria-hidden="true" className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[1400px] max-w-[180vw] h-[2px] bg-gradient-to-r from-transparent via-primary-container/40 to-transparent" />
      <Reveal>
        <span className="font-label-code text-label-code text-primary-container uppercase tracking-widest mb-space-sm block">Ready to explore Kolkata?</span>
      </Reveal>
      <ScrollWords
        className="font-display-hero text-headline-lg-mobile md:text-headline-lg uppercase text-primary font-bold max-w-3xl leading-tight"
        lines={[{ text: 'Orchestrate Your Metropolis' }, { text: 'with Spatial Intelligence.' }]}
      />
      <Reveal>
        <p className="font-body-md text-body-md text-on-surface-variant max-w-xl mt-space-md mb-space-lg">
          Explore simulated Kolkata traffic, air, noise and green-space data in the console. Live sensor feeds and trained models are not connected yet.
        </p>
      </Reveal>
      <Reveal delay={0.1} className="flex flex-wrap items-center justify-center gap-space-sm">
        <Link
          to="/dashboard"
          className="px-8 py-4 rounded-full bg-primary-container text-on-primary-container font-label-code text-label-code font-bold uppercase tracking-wider transition-all duration-300 hover:brightness-110 hover:scale-[1.02] hover:shadow-[0_0_35px_rgba(209,240,49,0.45)]"
        >
          Launch UrbanMind Interactive Sandbox
        </Link>
        <Link
          to="/dashboard/air"
          className="liquid px-9 py-5 rounded-full bg-surface-container text-on-surface font-label-code text-label-code font-semibold uppercase tracking-wider transition-colors"
        >
          Explore Air Quality
        </Link>
      </Reveal>
      <div className="mt-space-xl pt-space-lg flex flex-wrap items-center justify-center gap-space-md font-label-badge text-label-badge text-outline uppercase">
        <span>KOLKATA · TIMES IN ASIA/KOLKATA (IST)</span>
        <span>•</span>
        <span>MAP © OPENSTREETMAP CONTRIBUTORS</span>
        <span>•</span>
        <span className="text-primary-container font-semibold">DEMO DATA · SIMULATED · FOR URBAN RESEARCH &amp; SIMULATION</span>
      </div>
    </section>
  )
}
