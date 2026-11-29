import { useEffect, useState } from 'react'

const IST_MS = 5.5 * 3600_000
const istHour = () => Math.floor((Date.now() + IST_MS) / 3600_000)

/** The current time, refreshed every `ms` (default 1 s). */
export function useNow(ms = 1000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/** Changes value when the IST clock hour changes, so data keyed to "now" can refresh on the hour. */
export function useHourKey(): number {
  const [k, setK] = useState(istHour)
  useEffect(() => {
    const t = setInterval(() => setK(istHour()), 15_000)
    return () => clearInterval(t)
  }, [])
  return k
}

/** A counter that increases every `ms`; use it as an effect dependency to poll. */
export function useTick(ms: number): number {
  const [n, setN] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setN((v) => v + 1), ms)
    return () => clearInterval(t)
  }, [ms])
  return n
}
