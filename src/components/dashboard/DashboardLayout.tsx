import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useCity } from '../../context/CityContext'
import { useIsDesktop } from '../../lib/motion'
import { Icon } from '../ui/Icon'
import { ThemeToggle } from '../ui/ThemeToggle'

const NAV = [
  { to: '/dashboard', end: true, label: 'Overview', icon: 'dashboard' },
  { to: '/dashboard/traffic', label: 'Traffic Intelligence', icon: 'traffic' },
  { to: '/dashboard/air', label: 'Air Quality', icon: 'air' },
  { to: '/dashboard/noise', label: 'Noise Mapping', icon: 'graphic_eq' },
  { to: '/dashboard/green', label: 'Green Space', icon: 'park' },
]

function Sidebar({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  return (
    <div className="h-full flex flex-col bg-surface-container-low">
      <Link to="/" className="h-20 flex items-center gap-space-sm px-5 shrink-0" onClick={onNavigate}>
        <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse shrink-0" />
        {!collapsed && (
          <span className="font-headline-sm text-headline-sm uppercase tracking-wider text-primary font-bold whitespace-nowrap">
            URBANMIND<span className="text-primary-container font-label-code text-label-code ml-1 px-1.5 py-0.5 rounded bg-surface-container-highest">AI</span>
          </span>
        )}
      </Link>
      <nav aria-label="Dashboard" className="flex-1 px-3 space-y-1 overflow-y-auto">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            onClick={onNavigate}
            title={collapsed ? n.label : undefined}
            className={({ isActive }) =>
              `relative flex items-center gap-3 h-11 px-3 rounded-full font-label-code text-label-code uppercase transition-colors ${isActive ? 'text-on-primary-container' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'}`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="side-active" className="absolute inset-0 rounded-full bg-primary-container" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                <Icon name={n.icon} size={20} className="relative shrink-0" />
                {!collapsed && <span className="relative whitespace-nowrap font-semibold">{n.label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="p-3 shrink-0">
        <Link to="/" onClick={onNavigate} className="flex items-center gap-3 h-11 px-3 rounded-full font-label-code text-label-code uppercase text-on-surface-variant hover:text-on-surface hover:bg-surface-container">
          <Icon name="arrow_back" size={20} className="shrink-0" />
          {!collapsed && <span>Back to site</span>}
        </Link>
      </div>
    </div>
  )
}

export function DashboardLayout() {
  const desktop = useIsDesktop()
  const reduce = useReducedMotion()
  const { zones, zone, setZoneId } = useCity()
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = 'UrbanMind AI · Console'
    return () => {
      document.title = 'UrbanMind AI'
    }
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-screen bg-surface-container-lowest text-on-surface flex">
      {desktop && (
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 76 : 264 }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 36 }}
          className="sticky top-0 h-screen shrink-0 overflow-hidden"
        >
          <Sidebar collapsed={collapsed} />
        </motion.aside>
      )}

      <AnimatePresence>
        {!desktop && drawer && (
          <>
            <motion.button
              aria-label="Close menu"
              className="fixed inset-0 z-40 bg-black/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[264px]"
              initial={{ x: -264 }}
              animate={{ x: 0 }}
              exit={{ x: -264 }}
              transition={{ type: 'spring', stiffness: 360, damping: 38 }}
            >
              <Sidebar collapsed={false} onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-20 bg-surface-container-lowest/80 backdrop-blur-xl flex items-center justify-between gap-space-md px-gutter-mobile md:px-gutter">
          <div className="flex items-center gap-space-sm min-w-0">
            <button
              aria-label={desktop ? (collapsed ? 'Expand sidebar' : 'Collapse sidebar') : 'Open menu'}
              onClick={() => (desktop ? setCollapsed((c) => !c) : setDrawer(true))}
              className="w-10 h-10 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center shrink-0"
            >
              <Icon name={desktop ? (collapsed ? 'menu' : 'menu_open') : 'menu'} size={20} />
            </button>
            <span className="hidden sm:inline-block font-label-badge text-label-badge text-outline uppercase px-2 py-0.5 rounded-full bg-surface-container-low truncate">
              {zone.code} // {zone.kind}
            </span>
          </div>
          <div className="flex items-center gap-space-sm sm:gap-space-md min-w-0">
          <ThemeToggle />
          <label className="flex items-center gap-2 min-w-0 shrink">
            <span className="hidden md:inline font-label-badge text-label-badge text-outline uppercase">Area</span>
            <span className="relative block min-w-0">
              <select
                value={zone.id}
                onChange={(e) => setZoneId(e.target.value)}
                aria-label="Select area"
                className="appearance-none h-10 pl-4 pr-9 w-full max-w-[8.75rem] sm:max-w-none text-ellipsis rounded-full bg-surface-container text-primary font-label-code text-label-code uppercase border border-outline-variant/40 hover:border-primary-container/50 focus:border-primary-container max-w-[210px] sm:max-w-none"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id} className="bg-surface-container-lowest">
                    {z.name}
                  </option>
                ))}
              </select>
              <Icon name="expand_more" size={18} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-outline" />
            </span>
          </label>
          </div>
        </header>
        <main className="flex-1 px-gutter-mobile md:px-gutter pb-space-xl pt-space-md relative">
          <div className="pointer-events-none absolute -top-24 right-0 w-[520px] h-[520px] max-w-full rounded-full bg-primary-container/[0.06] blur-[140px] -z-0" />
          <motion.div
            key={pathname}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative max-w-[1320px] mx-auto"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  )
}
