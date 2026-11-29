import { ChatAssistant } from '../components/landing/ChatAssistant'
import { Disciplines } from '../components/landing/Disciplines'
import { FinalCta } from '../components/landing/FinalCta'
import { Hero } from '../components/landing/Hero'
import { LandingFooter } from '../components/landing/LandingFooter'
import { LandingHeader } from '../components/landing/LandingHeader'
import { Kolkata3D } from '../components/landing/Kolkata3D'
import { Landmarks } from '../components/landing/Landmarks'
import { Resilience } from '../components/landing/Resilience'
import { Sandbox } from '../components/landing/Sandbox'
import { Stakeholders } from '../components/landing/Stakeholders'

export default function Landing() {
  return (
    <>
      <LandingHeader />
      <main className="w-full pt-20 bg-surface-container-lowest">
        <div className="flex flex-col w-full relative overflow-x-clip bg-surface-container-lowest text-on-surface">
          <div className="pointer-events-none absolute -top-40 right-0 w-[640px] h-[640px] rounded-full bg-gradient-to-br from-primary-container/10 via-secondary-container/5 to-transparent blur-[140px] -z-10" />
          <div className="pointer-events-none absolute top-[1600px] -left-48 w-[580px] h-[580px] rounded-full bg-primary-container/[0.08] blur-[160px] -z-10" />
          <div className="pointer-events-none absolute bottom-[600px] right-1/4 w-[720px] h-[720px] rounded-full bg-primary-container/[0.06] blur-[180px] -z-10" />
          <Hero />
          <Kolkata3D />
          <Disciplines />
          <Landmarks />
          <Resilience />
          <Stakeholders />
          <Sandbox />
          <FinalCta />
        </div>
      </main>
      <LandingFooter />
      <ChatAssistant />
    </>
  )
}
