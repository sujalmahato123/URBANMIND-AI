import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { RandomLetterSwap } from '@/components/ui/random-letter-swap'
import { AccountMenu } from '../ui/AccountMenu'
import { Icon } from '../ui/Icon'
import { ThemeToggle } from '../ui/ThemeToggle'
import { EASE } from '../../lib/motion'

const NAV = [
  { label: 'Platform', target: 'platform' },
  { label: 'Neural Engines', target: 'neural-engines' },
  { label: 'Cross-Correlation', target: 'cross-correlation' },
  { label: 'Process', target: 'process' },
  { label: 'Kolkata Sites', target: 'signature-landmarks' },
  { label: 'Docs', target: 'docs' },
]

function NavItem({ href, label, current, underline }: { href: string; label: string; current: boolean; underline: boolean }) {
  const [engaged, setEngaged] = useState(false)
  return (
    <a
      href={href}
      aria-current={current ? 'true' : undefined}
      onMouseEnter={() => setEngaged(true)}
      onMouseLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={() => setEngaged(false)}
      className={`liquid rounded-full px-2.5 py-1.5 xl:px-4 xl:py-2.5 xl:text-[0.875rem] uppercase font-label-code text-label-code transition-colors ${current ? 'text-primary font-semibold' : 'text-on-surface-variant'}`}
    >
      <RandomLetterSwap label={label} active={engaged} staggerDuration={0.025} transition={{ duration: 0.6, type: 'spring' }} />
      {underline && <motion.span layoutId="nav-underline" className="absolute bottom-1 left-3 right-3 xl:left-4 xl:right-4 h-px bg-primary-container" />}
    </a>
  )
}

export function LandingHeader() {
  const reduce = useReducedMotion()
  const [active, setActive] = useState('platform')
  const [menu, setMenu] = useState(false)

  // Phone/tablet navigation: close on Escape, when the screen grows to the desktop layout, and lock nothing (the page keeps scrolling).
  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    const onResize = () => window.innerWidth >= 1024 && setMenu(false)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
  }, [menu])

  useEffect(() => {
    const els = NAV.map((n) => document.getElementById(n.target)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (vis) setActive(vis.target.id)
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: [0, 0.2, 0.6] },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])

  return (
    <>
    <motion.header
      initial={reduce ? false : { y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: EASE }}
      className="fixed top-0 left-0 w-full z-50 bg-surface-container-lowest/80 backdrop-blur-xl"
    >
      <div className="h-20 w-full px-gutter flex items-center justify-between">
        <div className="flex items-center gap-space-md min-w-0">
          <a href="#platform" className="flex items-center gap-space-sm min-w-0">
            <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse" />
            <span className="font-headline-sm text-[1rem] leading-6 sm:text-headline-sm uppercase tracking-wider text-primary font-bold whitespace-nowrap">
              URBANMIND
              <span className="text-primary-container font-label-code text-label-code ml-1 px-1.5 py-0.5 rounded bg-surface-container-highest max-[359px]:hidden">AI</span>
            </span>
          </a>
          <span className="hidden 2xl:inline-block font-label-badge text-label-badge text-outline uppercase px-2 py-0.5 rounded-full bg-surface-container-low">
            KOLKATA // DEMO DATA
          </span>
        </div>
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-space-xs xl:gap-space-sm whitespace-nowrap">
          {NAV.map((n) => {
            const on = active === n.target
            return (
              <NavItem key={n.target} href={`#${n.target}`} label={n.label} current={on} underline={on && !reduce} />
            )
          })}
        </nav>
        <div className="flex items-center gap-2 sm:gap-space-md shrink-0">
          <ThemeToggle />
          <Link
            to="/dashboard"
            className="hidden sm:inline-flex items-center justify-center h-10 px-6 rounded-full whitespace-nowrap shrink-0 bg-primary-container text-on-primary-container font-label-code text-label-code uppercase font-semibold transition-all hover:brightness-110 hover:shadow-[0_0_24px_-6px_rgba(209,240,49,0.35)]"
          >
            Launch Console
          </Link>
          <AccountMenu />
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            aria-label={menu ? 'Close menu' : 'Open menu'}
            aria-expanded={menu}
            className="lg:hidden w-8 h-8 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center"
          >
            <Icon name={menu ? 'close' : 'menu'} size={20} />
          </button>
        </div>
      </div>
    </motion.header>
      {menu &&
        createPortal(
          <div className="lg:hidden fixed inset-x-0 top-20 z-[55] max-h-[calc(100dvh-5rem)] overflow-y-auto bg-surface-container-lowest/95 backdrop-blur-xl border-t border-outline-variant/40 px-gutter py-space-md">
            <nav aria-label="Mobile" className="flex flex-col">
              {NAV.map((n) => (
                <a key={n.target} href={`#${n.target}`} onClick={() => setMenu(false)} className="py-3 border-b border-outline-variant/30 uppercase font-label-code text-label-code text-on-surface-variant hover:text-primary">
                  {n.label}
                </a>
              ))}
            </nav>
            <Link to="/dashboard" onClick={() => setMenu(false)} className="mt-space-md inline-flex items-center justify-center h-11 w-full rounded-full bg-primary-container text-on-primary-container font-label-code text-label-code uppercase font-semibold">
              Launch Console
            </Link>
          </div>,
          document.body,
        )}
    </>
  )
}
