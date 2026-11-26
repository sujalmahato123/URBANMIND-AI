import type { Layer, NoiseClass, Status } from '../services/types'

export type StatusOrMissing = Status | 'missing'

/** Congestion index 0-100 (share of road capacity in use; 100 = standstill). */
export const trafficStatus = (v: number | null): StatusOrMissing => (v === null ? 'missing' : v >= 70 ? 'critical' : v >= 40 ? 'watch' : 'optimal')
export const trafficBand = (v: number) => (v >= 70 ? 'Heavy' : v >= 40 ? 'Moderate' : 'Free flow')

/** India NAQI bands. */
export const aqiStatus = (v: number | null): StatusOrMissing => (v === null ? 'missing' : v > 200 ? 'critical' : v > 100 ? 'watch' : 'optimal')
export function aqiCategory(v: number): string {
  return v <= 50 ? 'Good' : v <= 100 ? 'Satisfactory' : v <= 200 ? 'Moderate' : v <= 300 ? 'Poor' : v <= 400 ? 'Very poor' : 'Severe'
}
/** PM2.5 (µg/m³, 24h) -> NAQI sub-index by linear interpolation of the published breakpoints. */
export function pm25ToAqi(pm: number): number {
  const bp: [number, number, number, number][] = [
    [0, 30, 0, 50],
    [30, 60, 50, 100],
    [60, 90, 100, 200],
    [90, 120, 200, 300],
    [120, 250, 300, 400],
    [250, 500, 400, 500],
  ]
  const b = bp.find((x) => pm <= x[1]) ?? bp[bp.length - 1]
  return Math.round(b[2] + ((Math.min(pm, 500) - b[0]) / (b[1] - b[0])) * (b[3] - b[2]))
}

/** CPCB ambient noise reference limits, dB(A), day (06-22) / night (22-06). */
export const NOISE_LIMITS: Record<NoiseClass, { day: number; night: number }> = {
  residential: { day: 55, night: 45 },
  commercial: { day: 65, night: 55 },
  silence: { day: 50, night: 40 },
}
export const noiseStatus = (db: number | null, limit: number): StatusOrMissing => (db === null ? 'missing' : db <= limit ? 'optimal' : db <= limit + 5 ? 'watch' : 'critical')
/** Layer-level noise status on the dashboard map uses the area's day limit. */

export const ndviStatus = (v: number | null): StatusOrMissing => (v === null ? 'missing' : v >= 0.45 ? 'optimal' : v >= 0.3 ? 'watch' : 'critical')
export const coverageStatus = (v: number | null): StatusOrMissing => (v === null ? 'missing' : v >= 25 ? 'optimal' : v >= 15 ? 'watch' : 'critical')

export interface LayerMeta {
  label: string
  unit: string
  legendTitle: string
  legend: Record<Status, string>
}
export const LAYERS: Record<Layer, LayerMeta> = {
  traffic: { label: 'Traffic', unit: '/100', legendTitle: 'Congestion index (0–100)', legend: { optimal: 'Free flow <40', watch: 'Moderate 40–69', critical: 'Heavy ≥70' } },
  air: { label: 'Air', unit: 'AQI', legendTitle: 'AQI (India NAQI)', legend: { optimal: '≤100 Good–Satisfactory', watch: '101–200 Moderate', critical: '>200 Poor+' } },
  noise: { label: 'Noise', unit: 'dB(A)', legendTitle: 'Day Leq vs. day limit', legend: { optimal: 'Within limit', watch: '≤ +5 dB over', critical: '> +5 dB over' } },
  green: { label: 'Green', unit: '% cover', legendTitle: 'Vegetation coverage', legend: { optimal: '≥25%', watch: '15–24%', critical: '<15%' } },
}
export const NDVI_LEGEND: Record<Status, string> = { optimal: 'NDVI ≥0.45 dense', watch: '0.30–0.44 moderate', critical: '<0.30 sparse / built-up' }
