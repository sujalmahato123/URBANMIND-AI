import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { AREAS as ZONES } from '../data/fixtures'
import type { Zone } from '../services/types'

const KEY = 'urbanmind.zone'

interface CityCtx {
  zones: Zone[]
  zone: Zone
  setZoneId: (id: string) => void
}

const Ctx = createContext<CityCtx | null>(null)

function readInitial(): string {
  try {
    const v = sessionStorage.getItem(KEY)
    if (v && ZONES.some((z) => z.id === v)) return v
  } catch {
    /* storage unavailable */
  }
  return ZONES[0].id
}

export function CityProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState(readInitial)
  const setZoneId = useCallback((next: string) => {
    setId(next)
    try {
      sessionStorage.setItem(KEY, next)
    } catch {
      /* storage unavailable */
    }
  }, [])
  const value = useMemo<CityCtx>(() => ({ zones: ZONES, zone: ZONES.find((z) => z.id === id) ?? ZONES[0], setZoneId }), [id, setZoneId])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCity(): CityCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useCity must be used inside CityProvider')
  return c
}
