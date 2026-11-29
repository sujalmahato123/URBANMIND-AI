/**
 * Indian National AQI (CPCB methodology), computed server-side and deterministically.
 *
 * Breakpoints, categories, the sub-index formula and the eligibility rule follow the published CPCB National AQI
 * table as reproduced by the Government of India's IES Arthapedia page
 * (https://ies.gov.in/arthapedia/concept/national-air-quality-index). The CPCB PDFs themselves could not be fetched
 * (certificate error / moved), so the table is NOT yet cross-checked against them.
 * This is a locally calculated value, never an officially published CPCB AQI.
 *
 * IMPORTANT: the engine is correct for AVERAGED CONCENTRATIONS. The data.gov.in feed's `avg_value` is undocumented (no unit,
 * no averaging period, and a PM2.5>PM10 / CO plausibility test suggests it may be a per-pollutant sub-index instead). Until the
 * feed's semantics are confirmed in writing by CPCB/NIC, no AQI derived from it may be shown: see FEED_SEMANTICS_VERIFIED.
 */
/** Flip to true only after CPCB/NIC documents what avg_value is (concentration vs sub-index), its unit and its averaging window. */
export const FEED_SEMANTICS_VERIFIED = false
export const AQI_WITHHELD_REASON =
  'AQI withheld: the data.gov.in feed does not document whether its values are concentrations or sub-indices, their unit, or their averaging period, so an AQI calculated from them cannot be verified.'

export type AqiPollutant = 'PM2.5' | 'PM10' | 'NO2' | 'SO2' | 'NH3' | 'Pb' | 'O3' | 'CO'

/** [concentration upper limit of each of the first five bands]; the sixth band is open ended. Indices: 50,100,200,300,400,500. */
const UPPER: Record<AqiPollutant, number[]> = {
  PM10: [50, 100, 250, 350, 430],
  'PM2.5': [30, 60, 90, 120, 250],
  NO2: [40, 80, 180, 280, 400],
  O3: [50, 100, 168, 208, 748],
  CO: [1.0, 2.0, 10, 17, 34], // mg/m³
  SO2: [40, 80, 380, 800, 1600],
  NH3: [200, 400, 800, 1200, 1800],
  Pb: [0.5, 1.0, 2.0, 3.0, 3.5],
}
const INDEX_UPPER = [50, 100, 200, 300, 400, 500]
export const AVERAGING: Record<AqiPollutant, '24h' | '8h'> = { 'PM2.5': '24h', PM10: '24h', NO2: '24h', SO2: '24h', NH3: '24h', Pb: '24h', O3: '8h', CO: '8h' }
const PM: AqiPollutant[] = ['PM2.5', 'PM10']

export type AqiCategory = 'Good' | 'Satisfactory' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe'
export function aqiCategory(aqi: number): AqiCategory {
  return aqi <= 50 ? 'Good' : aqi <= 100 ? 'Satisfactory' : aqi <= 200 ? 'Moderate' : aqi <= 300 ? 'Poor' : aqi <= 400 ? 'Very Poor' : 'Severe'
}

/**
 * Sub-index by linear interpolation inside the band the concentration falls in:
 * I = I_prev_upper + (C - BP_prev_upper) * (I_upper - I_prev_upper) / (BP_upper - BP_prev_upper).
 * Above the last published breakpoint the index is capped at 500 (`capped` = true).
 */
export function subIndex(p: AqiPollutant, c: number): { index: number; capped: boolean } | null {
  if (!Number.isFinite(c) || c < 0) return null
  const up = UPPER[p]
  for (let i = 0; i < up.length; i++) {
    if (c <= up[i]) {
      const bpLo = i === 0 ? 0 : up[i - 1]
      const iLo = i === 0 ? 0 : INDEX_UPPER[i - 1]
      return { index: iLo + ((c - bpLo) * (INDEX_UPPER[i] - iLo)) / (up[i] - bpLo), capped: false }
    }
  }
  return { index: 500, capped: true }
}

export interface AqiInput {
  pollutant: AqiPollutant
  /** Concentration already averaged over the CPCB period for this pollutant (24 h, or 8 h for O3 and CO). */
  value: number
  /** True only if the value is a correctly averaged concentration in the CPCB unit (µg/m³, CO in mg/m³). */
  usable: boolean
  reason?: string
}
export interface SubIndexResult {
  pollutant: AqiPollutant
  concentration: number
  index: number
  category: AqiCategory
  averaging: '24h' | '8h'
  capped: boolean
}
export interface AqiResult {
  /** Overall AQI, or null when the eligibility rule is not met. */
  aqi: number | null
  category: AqiCategory | null
  dominantPollutant: AqiPollutant | null
  subIndices: SubIndexResult[]
  eligible: boolean
  /** Why no AQI could be calculated, or which inputs were left out. */
  missing: string[]
  method: 'calculated-cpcb-methodology'
  official: false
  /** Set when an AQI is deliberately not produced even if inputs exist (unverified source semantics). */
  withheld?: string
}

const round = (n: number) => Math.floor(n + 0.5)

/** Overall AQI = highest sub-index, only when >= 3 pollutants are valid and at least one is PM2.5 or PM10. */
export function computeAqi(inputs: AqiInput[]): AqiResult {
  const subs: SubIndexResult[] = []
  const missing: string[] = []
  for (const x of inputs) {
    if (!x.usable) {
      missing.push(`${x.pollutant}: ${x.reason ?? 'not usable for the CPCB averaging period'}`)
      continue
    }
    const s = subIndex(x.pollutant, x.value)
    if (!s) {
      missing.push(`${x.pollutant}: invalid concentration`)
      continue
    }
    const index = round(s.index)
    subs.push({ pollutant: x.pollutant, concentration: x.value, index, category: aqiCategory(index), averaging: AVERAGING[x.pollutant], capped: s.capped })
  }
  const hasPm = subs.some((s) => PM.includes(s.pollutant))
  if (subs.length < 3) missing.push(`Needs at least 3 valid pollutants; ${subs.length} valid`)
  if (!hasPm) missing.push('Needs PM2.5 or PM10 among the valid pollutants')
  const eligible = subs.length >= 3 && hasPm
  if (!eligible) return { aqi: null, category: null, dominantPollutant: null, subIndices: subs, eligible: false, missing, method: 'calculated-cpcb-methodology', official: false }
  const top = subs.reduce((a, b) => (b.index > a.index ? b : a))
  return { aqi: top.index, category: aqiCategory(top.index), dominantPollutant: top.pollutant, subIndices: [...subs].sort((a, b) => b.index - a.index), eligible: true, missing, method: 'calculated-cpcb-methodology', official: false }
}

/** Overall AQI straight from sub-indices (used to check the published worked example). */
export const overallFromSubIndices = (xs: number[]) => (xs.length ? Math.max(...xs) : null)
