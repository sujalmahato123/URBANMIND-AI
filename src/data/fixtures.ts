import type { NoiseClass, Zone } from '../services/types'

/**
 * Typed demo fixtures for Kolkata. Coordinates are approximate; every reading derived from them is simulated.
 * IDs are stable and are the keys a future backend should keep: `area.id` links all four modules.
 */

export const DEMO_SOURCE = 'UrbanMind deterministic demo fixtures (no live sensors, no model inference)'
/** Latest "observed" timestamp of the demo dataset. Later timestamps are simulated forecast. */
export const AS_OF = '2026-11-27T22:00:00+05:30'
export const FORECAST_HOURS = 6

export const AREAS: Zone[] = [
  { id: 'sector-v', name: 'Sector V Ring', code: 'CAL-SECTOR-V', kind: 'Civic core', lat: 22.5833, lng: 88.4285, noiseClass: 'commercial' },
  { id: 'nalban', name: 'Nalban Wetland Fringe', code: 'CAL-NALBAN', kind: 'Eco-buffer', lat: 22.5691, lng: 88.423, noiseClass: 'residential' },
  { id: 'amri', name: 'AMRI Healthcare Corridor', code: 'CAL-AMRI', kind: 'Sanctuary', lat: 22.5714, lng: 88.4069, noiseClass: 'silence' },
  { id: 'salt-lake', name: 'Salt Lake Central', code: 'CAL-SL-CEN', kind: 'Mixed use', lat: 22.5867, lng: 88.4178, noiseClass: 'residential' },
  { id: 'esplanade', name: 'Esplanade & Park Street', code: 'CAL-ESPL', kind: 'Commercial core', lat: 22.5645, lng: 88.351, noiseClass: 'commercial' },
  { id: 'ballygunge', name: 'Ballygunge', code: 'CAL-BALLY', kind: 'Residential', lat: 22.5266, lng: 88.3646, noiseClass: 'residential' },
  { id: 'jadavpur', name: 'Jadavpur', code: 'CAL-JADAV', kind: 'Institutional', lat: 22.4989, lng: 88.3714, noiseClass: 'silence' },
  { id: 'howrah', name: 'Howrah Bridge Approach', code: 'CAL-HOWRAH', kind: 'Transit hub', lat: 22.585, lng: 88.343, noiseClass: 'commercial' },
  { id: 'dum-dum', name: 'Dum Dum', code: 'CAL-DUMDUM', kind: 'Mixed use', lat: 22.6225, lng: 88.398, noiseClass: 'residential' },
  { id: 'new-town', name: 'New Town Action Area', code: 'CAL-NEWTOWN', kind: 'Planned township', lat: 22.5805, lng: 88.4755, noiseClass: 'residential' },
]

interface CorridorFixture {
  areaId: string
  name: string
  /** offset of the segment ends from the area centre, in degrees: [dLat1, dLng1, dLat2, dLng2] */
  seg: [number, number, number, number]
  baseLoad: number
  detectorOffline?: boolean
}
export const CORRIDORS: CorridorFixture[] = [
  { areaId: 'sector-v', name: 'Sector V – EM Bypass link', seg: [-0.004, -0.012, 0.004, 0.012], baseLoad: 0.78 },
  { areaId: 'nalban', name: 'EM Bypass at Nalban', seg: [-0.012, -0.002, 0.012, 0.004], baseLoad: 0.62 },
  { areaId: 'amri', name: 'Salt Lake Hospital Belt Road', seg: [0.005, -0.01, -0.003, 0.01], baseLoad: 0.55 },
  { areaId: 'salt-lake', name: 'Central Park – CC Block Road', seg: [-0.006, -0.01, 0.006, 0.01], baseLoad: 0.6 },
  { areaId: 'esplanade', name: 'Chowringhee Road', seg: [-0.012, 0.003, 0.012, -0.002], baseLoad: 0.92 },
  { areaId: 'ballygunge', name: 'Gariahat – Ballygunge Phari', seg: [-0.008, -0.01, 0.008, 0.01], baseLoad: 0.74 },
  { areaId: 'jadavpur', name: 'Jadavpur 8B – Santoshpur', seg: [0.007, -0.009, -0.007, 0.009], baseLoad: 0.58 },
  { areaId: 'howrah', name: 'Howrah Bridge Approach', seg: [0.002, -0.011, -0.002, 0.011], baseLoad: 0.95 },
  { areaId: 'dum-dum', name: 'VIP Road at Dum Dum', seg: [-0.012, 0.004, 0.012, -0.004], baseLoad: 0.7, detectorOffline: true },
  { areaId: 'new-town', name: 'Major Arterial Road (AA-I)', seg: [-0.003, -0.014, 0.003, 0.014], baseLoad: 0.45 },
]

interface StationFixture {
  areaId: string
  name: string
  /** offset from area centre */
  dLat: number
  dLng: number
  basePm25: number
  /** hours (relative to asOf, negative = past) for which readings are missing */
  gap?: [number, number]
  /** no readings at all */
  offline?: boolean
}
export const AIR_STATIONS: StationFixture[] = [
  { areaId: 'sector-v', name: 'Sector V (Bidhannagar) station', dLat: 0.002, dLng: -0.002, basePm25: 78 },
  { areaId: 'nalban', name: 'Nalban wetland station', dLat: 0, dLng: 0.002, basePm25: 62 },
  { areaId: 'amri', name: 'Salt Lake hospital-belt station', dLat: -0.001, dLng: 0.003, basePm25: 82 },
  { areaId: 'salt-lake', name: 'Salt Lake CA Block station', dLat: 0.003, dLng: 0, basePm25: 85 },
  { areaId: 'esplanade', name: 'Esplanade (Victoria) station', dLat: 0.002, dLng: 0.004, basePm25: 108 },
  { areaId: 'ballygunge', name: 'Ballygunge station', dLat: 0.001, dLng: -0.003, basePm25: 98, gap: [-14, -9] },
  { areaId: 'jadavpur', name: 'Jadavpur (Rabindra Bharati) station', dLat: -0.002, dLng: 0.002, basePm25: 90 },
  { areaId: 'howrah', name: 'Howrah (Ghusuri) station', dLat: 0.004, dLng: 0.002, basePm25: 118 },
  { areaId: 'dum-dum', name: 'Dum Dum airport-side station', dLat: -0.003, dLng: 0.001, basePm25: 95 },
  { areaId: 'new-town', name: 'New Town sensor (offline)', dLat: 0.002, dLng: 0.003, basePm25: 70, offline: true },
]

interface NoiseFixture {
  areaId: string
  name: string
  dLat: number
  dLng: number
  baseDb: number
  offline?: boolean
}
export const NOISE_SITES: NoiseFixture[] = [
  { areaId: 'sector-v', name: 'Sector V main crossing', dLat: 0.001, dLng: 0.003, baseDb: 63 },
  { areaId: 'nalban', name: 'Nalban embankment path', dLat: -0.002, dLng: 0.001, baseDb: 51 },
  { areaId: 'amri', name: 'AMRI hospital frontage', dLat: 0.002, dLng: -0.002, baseDb: 53 },
  { areaId: 'salt-lake', name: 'CC Block residential lane', dLat: 0, dLng: 0.002, baseDb: 56 },
  { areaId: 'esplanade', name: 'Esplanade bus terminus', dLat: 0.001, dLng: 0.002, baseDb: 70 },
  { areaId: 'ballygunge', name: 'Ballygunge Phari residential', dLat: -0.001, dLng: 0.002, baseDb: 58 },
  { areaId: 'jadavpur', name: 'Jadavpur University gate', dLat: 0.002, dLng: -0.001, baseDb: 55 },
  { areaId: 'howrah', name: 'Howrah bridge approach', dLat: 0.002, dLng: 0.002, baseDb: 72 },
  { areaId: 'dum-dum', name: 'Dum Dum metro residential', dLat: -0.001, dLng: 0.003, baseDb: 57, offline: true },
  { areaId: 'new-town', name: 'New Town Rajarhat residential', dLat: 0.002, dLng: -0.003, baseDb: 52 },
]

interface GreenFixture {
  areaId: string
  name: string
  coveragePct: number | null
  baseNdvi: number
  /** Date of the (sample) satellite scene, YYYY-MM-DD */
  imageryDate: string
}
export const GREEN_SITES: GreenFixture[] = [
  { areaId: 'sector-v', name: 'Sector V tree belt', coveragePct: 14.2, baseNdvi: 0.28, imageryDate: '2026-11-12' },
  { areaId: 'nalban', name: 'Nalban wetland edge', coveragePct: 46.8, baseNdvi: 0.58, imageryDate: '2026-11-12' },
  { areaId: 'amri', name: 'AMRI campus greens', coveragePct: 27.5, baseNdvi: 0.44, imageryDate: '2026-11-12' },
  { areaId: 'salt-lake', name: 'Salt Lake parks & Central Park', coveragePct: 31.4, baseNdvi: 0.47, imageryDate: '2026-11-12' },
  { areaId: 'esplanade', name: 'Maidan & Esplanade', coveragePct: 21.3, baseNdvi: 0.36, imageryDate: '2026-11-09' },
  { areaId: 'ballygunge', name: 'Ballygunge lakes & lanes', coveragePct: 19.6, baseNdvi: 0.34, imageryDate: '2026-11-09' },
  { areaId: 'jadavpur', name: 'Jadavpur University grounds', coveragePct: 33.1, baseNdvi: 0.5, imageryDate: '2026-11-09' },
  { areaId: 'howrah', name: 'Howrah riverside', coveragePct: 7.9, baseNdvi: 0.19, imageryDate: '2026-11-09' },
  { areaId: 'dum-dum', name: 'Dum Dum residential greens', coveragePct: 16.4, baseNdvi: 0.31, imageryDate: '2026-11-12' },
  { areaId: 'new-town', name: 'New Town Eco Park fringe', coveragePct: null, baseNdvi: 0.55, imageryDate: '2026-11-12' },
]

export const NOISE_CLASS_LABEL: Record<NoiseClass, string> = { residential: 'Residential', commercial: 'Commercial', silence: 'Silence zone' }
