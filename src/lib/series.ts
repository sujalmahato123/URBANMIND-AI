import type { Reading } from '../services/types'
import { fmtAxis, fmtIST } from './time'

export interface ChartRow {
  ts: string
  /** axis label */
  t: string
  /** tooltip label, Asia/Kolkata */
  full: string
  observed: number | null
  forecast: number | null
  isForecast: boolean
}

/** Splits one value key into an observed line and a (dashed) forecast line; null stays null so gaps stay gaps. */
export function chartRows(readings: Reading[], key: string, longWindow: boolean): ChartRow[] {
  let lastObs = -1
  readings.forEach((r, i) => {
    if (r.kind === 'observed' && r.values[key] != null) lastObs = i
  })
  return readings.map((r, i) => {
    const v = r.values[key] ?? null
    return {
      ts: r.ts,
      t: fmtAxis(r.ts, longWindow),
      full: fmtIST(r.ts),
      observed: r.kind === 'observed' ? v : null,
      // the forecast line starts at the last observed point so the two segments join
      forecast: r.kind === 'forecast' ? v : i === lastObs && readings.some((x) => x.kind === 'forecast' && x.values[key] != null) ? v : null,
      isForecast: r.kind === 'forecast',
    }
  })
}

export const hasData = (readings: Reading[], key: string) => readings.some((r) => r.kind === 'observed' && r.values[key] != null)

export function lastObserved(readings: Reading[], key: string): number | null {
  for (let i = readings.length - 1; i >= 0; i--) if (readings[i].kind === 'observed' && readings[i].values[key] != null) return readings[i].values[key]
  return null
}
export function observedValues(readings: Reading[], key: string): number[] {
  return readings.filter((r) => r.kind === 'observed' && r.values[key] != null).map((r) => r.values[key] as number)
}
