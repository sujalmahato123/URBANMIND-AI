import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCity } from '../../context/CityContext'
import { Icon } from '../ui/Icon'

export const fmtLat = (v: number) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? 'N' : 'S'}`
export const fmtLng = (v: number) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? 'E' : 'W'}`

/** One highlighted coordinate (LAT or LON). The value flips in whenever the selected area changes. */
export function Coord({ label, value, big = false }: { label: string; value: string; big?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <span className={`inline-flex items-baseline gap-2 rounded-full border border-primary-container/40 bg-primary-container/10 shadow-[0_0_24px_-10px_rgba(209,240,49,0.6)] ${big ? 'px-4 py-2' : 'px-3 py-1.5'}`}>
      <span className="font-label-badge text-label-badge uppercase tracking-widest text-on-surface-variant">{label}</span>
      <span className="relative inline-block overflow-hidden align-bottom">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={reduce ? false : { y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: '-100%', opacity: 0 }}
            transition={{ duration: 0.28 }}
            className={`block font-label-code tabular-nums font-bold text-primary-container ${big ? 'text-lg md:text-xl' : 'text-label-code'}`}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  )
}

/** Top strip of the landing hero: pick an area and see its latitude and longitude, highlighted. */
export function KolkataStrip() {
  const { zones, zone, setZoneId } = useCity()
  return (
    <div className="w-full px-gutter md:px-margin pt-space-lg md:pt-space-xl pb-space-md flex flex-wrap items-center justify-between gap-space-sm">
      <label className="flex items-center gap-space-sm min-w-0">
        <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-ping shrink-0" />
        <span className="sr-only">Select a Kolkata area</span>
        <span className="relative block min-w-0">
          <select
            value={zone.id}
            onChange={(e) => setZoneId(e.target.value)}
            aria-label="Select a Kolkata area"
            className="appearance-none h-9 w-full max-w-[16rem] sm:max-w-none pl-3.5 pr-9 rounded-full bg-surface-container text-primary font-label-code text-label-code uppercase tracking-wider border border-outline-variant/40 hover:border-primary-container/50 focus:border-primary-container focus:outline-none text-ellipsis"
          >
            {zones.map((z) => (
              <option key={z.id} value={z.id} className="bg-surface-container-lowest">
                {z.name}
              </option>
            ))}
          </select>
          <Icon name="expand_more" size={18} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-outline" />
        </span>
        <span className="hidden md:inline font-label-badge text-label-badge uppercase text-outline truncate">{zone.kind}</span>
      </label>
      <div className="flex flex-wrap items-center gap-2" role="status" aria-live="polite" aria-label={`Coordinates of ${zone.name}`}>
        <Coord label="LAT" value={fmtLat(zone.lat)} />
        <Coord label="LON" value={fmtLng(zone.lng)} />
      </div>
    </div>
  )
}
