import { GlowCard } from '@/components/ui/spotlight-card'
import { CountUp } from '../motion/CountUp'
import { Reveal } from '../motion/Reveal'
import { ScrollWords } from '../motion/ScrollWords'
import { Icon } from '../ui/Icon'

const STAGES: { glow: 'cyan' | 'orange' | 'purple' | 'green'; n: string; icon: string; t: string; d: string }[] = [
  { glow: 'cyan', n: '01', icon: 'sensors', t: 'Edge Telemetry', d: 'Distributed IoT particulate counters, lidar volume sensors, and acoustic microphones stream micro-metrics.' },
  { glow: 'orange', n: '02', icon: 'blur_on', t: 'Eulerian Core', d: 'Navier-Stokes fluid dynamic simulations solve plume dissipation and temperature inversions across canyon grids.' },
  { glow: 'purple', n: '03', icon: 'alt_route', t: 'Deep Q-Routing', d: 'Autonomous reinforcement learning agents modulate signal timings and traffic phases without manual dispatch.' },
  { glow: 'green', n: '04', icon: 'policy', t: 'Municipal Action', d: 'Automated urban planning directives and compliance ledgers dispatched directly to agency decision dashboards.' },
]

export function Resilience() {
  return (
    <section id="cross-correlation" className="w-full px-gutter md:px-margin py-space-xl relative scroll-mt-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-center">
        <Reveal className="lg:col-span-5 relative">
          <div className="w-full rounded-xl bg-surface-container-high p-space-xl flex flex-col justify-between min-h-[460px] relative overflow-hidden shadow-2xl">
            <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(#d1f031 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
            <div className="flex items-center justify-between z-10">
              <Icon name="shield" size={32} className="text-primary-container" />
              <span className="font-label-badge text-label-badge text-outline uppercase">SIM-BENCH // 72H ROLLING</span>
            </div>
            <div className="my-auto z-10">
              <div className="font-display-hero text-[5.5rem] leading-none text-primary font-bold tracking-tighter">
                <CountUp to={96} />
                <span className="text-primary-container">
                  .<CountUp to={4} />%
                </span>
              </div>
              <span className="font-label-code text-label-code text-on-surface-variant uppercase tracking-wider block mt-2">Cross-Modal Predictive Precision</span>
            </div>
            <div className="z-10 pt-space-md flex items-center justify-between">
              <span className="font-label-badge text-label-badge text-outline">ILLUSTRATIVE FIGURE</span>
              <span className="font-label-badge text-label-badge text-primary-container flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse" /> DEMO FIGURE
              </span>
            </div>
          </div>
        </Reveal>
        <div className="lg:col-span-7 flex flex-col gap-space-lg pl-0 lg:pl-space-md">
          <div>
            <span className="font-label-code text-label-code text-primary-container uppercase tracking-wider block mb-2">Long-Term Resilience</span>
            <ScrollWords
              className="font-headline-lg text-headline-lg-mobile md:text-headline-lg uppercase text-primary tracking-tight font-bold"
              lines={[{ text: 'Decades of' }, { text: 'urban defense.', className: 'text-outline' }]}
            />
            <Reveal>
              <p className="font-body-md text-body-md text-on-surface-variant mt-space-sm max-w-xl leading-relaxed">
                Installed in extreme environmental conditions and scalable to municipal governance. UrbanMind AI ingests non-linear environmental friction to produce reliable regulatory mitigation policies.
              </p>
            </Reveal>
          </div>
          <div id="process" className="grid grid-cols-1 sm:grid-cols-2 gap-space-md pt-space-xs scroll-mt-24">
            {STAGES.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.08}>
                <GlowCard customSize glowColor={s.glow} radius={16} backdrop="rgb(var(--c-surface-container))" className="!rounded !aspect-auto !p-space-md !gap-0 h-full">
                  <div className="flex flex-col gap-space-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-label-badge text-label-badge text-primary-container uppercase">STAGE {s.n}</span>
                      <Icon name={s.icon} size={18} className="text-outline" />
                    </div>
                    <span className="font-headline-sm text-body-lg uppercase font-bold text-primary">{s.t}</span>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">{s.d}</p>
                  </div>
                </GlowCard>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
