import { GlowCard } from '@/components/ui/spotlight-card'
import { Reveal } from '../motion/Reveal'
import { ScrollWords } from '../motion/ScrollWords'
import { Icon } from '../ui/Icon'

const ITEMS: { glow: 'cyan' | 'green' | 'purple' | 'orange'; icon: string; color: string; t: string; d: string; f: string }[] = [
  { glow: 'cyan', icon: 'account_balance', color: 'text-primary-container', t: 'KMDA Planners', d: 'Simulation engines to assess zoning variance impacts on local microclimates and corridor traffic bottlenecks prior to capital expenditure.', f: 'SCENARIO TESTING // DEMO' },
  { glow: 'green', icon: 'eco', color: 'text-secondary-fixed', t: 'WBPCB Regulators', d: 'Autonomous plume tracking linking emission bursts directly to localized source coordinates from simulated source coordinates.', f: 'PLANNED // NOT CONNECTED' },
  { glow: 'purple', icon: 'science', color: 'text-tertiary-fixed-dim', t: 'Researchers', d: 'Planned open data feeds of calibrated aerodynamic, chemical, and soundscape tensors for academic urban computation and climate modeling.', f: 'DATA EXPORT // PLANNED' },
  { glow: 'orange', icon: 'groups', color: 'text-primary', t: 'Civic Advocacy', d: 'Democratized environmental visibility with intuitive soundscape maps and tree canopy equity index reports for civic neighborhood leaders.', f: 'PUBLIC VIEW // PLANNED' },
]

export function Stakeholders() {
  return (
    <section className="w-full px-gutter md:px-margin py-space-xl">
      <div className="w-full mb-space-lg flex flex-col sm:flex-row sm:items-end justify-between gap-space-sm">
        <div>
          <span className="font-label-code text-label-code text-primary-container uppercase tracking-wider block mb-2">Ecosystem Deployment</span>
          <ScrollWords
            className="font-headline-lg text-headline-lg-mobile md:text-headline-lg uppercase text-primary font-bold"
            lines={[{ text: 'Built for Stakeholders' }]}
          />
        </div>
        <span className="font-label-badge text-label-badge text-outline uppercase">PLANNED AUDIENCES // DEMO ONLY</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-space-md">
        {ITEMS.map((s, i) => (
          <Reveal key={s.t} delay={i * 0.07}>
            <GlowCard customSize glowColor={s.glow} radius={32} backdrop="rgb(var(--c-surface-container))" className="!rounded-lg !aspect-auto !p-space-lg !gap-0 h-full">
              <div className="flex flex-col justify-between h-full">
              <div>
                <div className={`w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center ${s.color} mb-space-md`}>
                  <Icon name={s.icon} size={24} />
                </div>
                <h3 className="font-headline-sm text-headline-sm uppercase text-primary font-bold">{s.t}</h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-space-xs">{s.d}</p>
              </div>
              <div className="pt-space-md mt-space-md">
                <span className={`font-label-code text-label-code ${s.color === 'text-primary' ? 'text-on-surface' : s.color} uppercase`}>{s.f}</span>
              </div>
              </div>
            </GlowCard>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
