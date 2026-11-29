/**
 * AQI engine tests. Reference values come from the CPCB National AQI worked examples (as published on the Government of India
 * IES Arthapedia page): PM2.5 150 -> 323, PM2.5 45 -> 75, and sub-indices 75/63/38 -> AQI 75.
 * Section B reads the REAL feed and Neon (read-only). Run: npm run test:aqi
 */
import { AVERAGING, aqiCategory, computeAqi, FEED_SEMANTICS_VERIFIED, overallFromSubIndices, subIndex, type AqiPollutant } from '../server/aqi.js'
import { aqiInputs, finishStation, getAirLatest, type Pollutant, type PollutantReading } from '../server/air.js'
import { getDb } from '../server/db.js'

let failed = 0
const check = (name: string, ok: boolean, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
  if (!ok) failed++
}
const idx = (p: AqiPollutant, c: number) => Math.round(subIndex(p, c)!.index)

console.log('--- A. official reference examples and table ---')
check('PM2.5 150 µg/m³ -> sub-index 323', idx('PM2.5', 150) === 323, `got ${idx('PM2.5', 150)}`)
check('PM2.5 45 µg/m³ -> sub-index 75', idx('PM2.5', 45) === 75)
check('PM2.5 31 -> 51/52 and 60 -> 100 (published statement; continuous formula may differ by 1 at a band start)', [51, 52].includes(idx('PM2.5', 31)) && idx('PM2.5', 60) === 100, `31 -> ${idx('PM2.5', 31)}, 60 -> ${idx('PM2.5', 60)}`)
check('overall AQI of sub-indices PM2.5 75, SO2 63, NO2 38 is 75', overallFromSubIndices([75, 63, 38]) === 75)

const UPPER: Record<string, number[]> = { PM10: [50, 100, 250, 350, 430], 'PM2.5': [30, 60, 90, 120, 250], NO2: [40, 80, 180, 280, 400], O3: [50, 100, 168, 208, 748], CO: [1, 2, 10, 17, 34], SO2: [40, 80, 380, 800, 1600], NH3: [200, 400, 800, 1200, 1800], Pb: [0.5, 1, 2, 3, 3.5] }
for (const [p, ups] of Object.entries(UPPER)) {
  const got = ups.map((u) => idx(p as AqiPollutant, u))
  check(`${p}: category boundaries map to 50/100/200/300/400`, JSON.stringify(got) === JSON.stringify([50, 100, 200, 300, 400]), `got ${got}`)
  let mono = true
  let prev = -1
  for (let c = 0; c <= ups[4] * 1.2; c += ups[4] / 400) {
    const v = subIndex(p as AqiPollutant, c)!.index
    if (v < prev - 1e-9) mono = false
    prev = v
  }
  check(`${p}: sub-index is monotonic in concentration`, mono)
}
check('above the last published breakpoint the index is capped at 500 and flagged', subIndex('PM2.5', 400)!.index === 500 && subIndex('PM2.5', 400)!.capped === true)
check('negative / NaN concentrations are rejected', subIndex('PM10', -1) === null && subIndex('PM10', NaN) === null)
check('averaging periods: 24 h for PM/NO2/SO2/NH3/Pb, 8 h for O3/CO', AVERAGING['PM2.5'] === '24h' && AVERAGING.NO2 === '24h' && AVERAGING.O3 === '8h' && AVERAGING.CO === '8h')

const cats: [number, string][] = [[0, 'Good'], [50, 'Good'], [51, 'Satisfactory'], [100, 'Satisfactory'], [101, 'Moderate'], [200, 'Moderate'], [201, 'Poor'], [300, 'Poor'], [301, 'Very Poor'], [400, 'Very Poor'], [401, 'Severe'], [500, 'Severe']]
check('Indian AQI categories (0-50 Good ... 401-500 Severe)', cats.every(([v, c]) => aqiCategory(v) === c))

console.log('--- A. eligibility rule ---')
const u = (pollutant: AqiPollutant, value: number) => ({ pollutant, value, usable: true })
check('fewer than 3 valid pollutants: no AQI, reason given', (() => { const r = computeAqi([u('PM2.5', 50), u('PM10', 80)]); return r.aqi === null && !r.eligible && r.missing.some((m) => /at least 3 valid pollutants; 2 valid/.test(m)) })())
check('3 pollutants but no PM: no AQI', (() => { const r = computeAqi([u('NO2', 50), u('SO2', 20), u('NH3', 30)]); return r.aqi === null && r.missing.some((m) => /PM2\.5 or PM10/.test(m)) })())
check('3 valid pollutants incl. PM: AQI = maximum sub-index, dominant identified', (() => { const r = computeAqi([u('PM2.5', 45), u('SO2', 40), u('NO2', 38)]); return r.aqi === 75 && r.dominantPollutant === 'PM2.5' && r.category === 'Satisfactory' && r.official === false })())
check('unusable inputs are excluded with a reason, never silently used', (() => { const r = computeAqi([u('PM10', 100), u('NO2', 40), { pollutant: 'CO', value: 5, usable: false, reason: 'needs an 8-hour average' }]); return r.aqi === null && r.missing.some((m) => /^CO: needs an 8-hour/.test(m)) })())
check('capped sub-index is flagged on the result', computeAqi([u('PM2.5', 900), u('PM10', 80), u('NO2', 40)]).subIndices.some((s) => s.capped))

console.log('--- A. station level: AQI is withheld while the feed semantics are unverified ---')
const R = (value: number, ts = '2026-11-29T18:00:00+05:30'): PollutantReading => ({ value, unit: 'unverified', ts, min: null, max: null })
const station = (p: Partial<Record<Pollutant, PollutantReading>>) => finishStation({ stationId: 'cpcb-test', name: 'Test', rawName: 'Test, Kolkata - WBPCB', lat: null, lng: null, pollutants: p })
check('FEED_SEMANTICS_VERIFIED is false (CPCB/NIC has not documented avg_value)', FEED_SEMANTICS_VERIFIED === false)
{
  const s = station({ 'PM2.5': R(53), PM10: R(82), NO2: R(73), NH3: R(11), SO2: R(7), O3: R(32), CO: R(26) })
  check('station with every pollutant: no AQI is exposed, reason says why', s.aqi.aqi === null && s.aqi.category === null && s.aqi.dominantPollutant === null && /does not document/.test(s.aqi.withheld ?? ''))
  check('station never claims an official AQI', s.aqi.official === false)
  check('station keeps the source observations, timestamps and PM fields', s.pm25 === 53 && s.pm10 === 82 && s.ts === '2026-11-29T18:00:00+05:30' && s.pollutants.NO2?.value === 73)
}
console.log('--- A. engine behaviour on genuine averaged concentrations (for when the semantics are verified) ---')
{
  const ins = aqiInputs({ 'PM2.5': R(53), PM10: R(82), NO2: R(73), NH3: R(11), SO2: R(7), O3: R(32), CO: R(26) })
  const r = computeAqi(ins)
  check('engine: AQI 91, NO2 dominant, Satisfactory; O3 and CO excluded with reasons', r.aqi === 91 && r.dominantPollutant === 'NO2' && r.category === 'Satisfactory' && r.missing.some((m) => /^O3/.test(m)) && r.missing.some((m) => /^CO/.test(m)))
  check('engine: result is flagged unofficial', r.official === false)
  const noSo2 = computeAqi(aqiInputs({ 'PM2.5': R(82), PM10: R(80), NO2: R(29), NH3: R(7) }))
  check('engine: 4 pollutants (no SO2) are enough', noSo2.eligible && noSo2.aqi === 173)
  check('engine: PM-only is not enough', computeAqi(aqiInputs({ 'PM2.5': R(53), PM10: R(82) })).aqi === null)
  console.log('--- A. timestamp alignment ---')
  const aligned = aqiInputs({ 'PM2.5': R(53, '2026-11-29T18:00:00+05:30'), PM10: R(82, '2026-11-29T17:00:00+05:30'), NO2: R(73, '2026-11-29T16:00:00+05:30') })
  check('a pollutant exactly 1 h older than the station latest is kept', aligned.find((x) => x.pollutant === 'PM10')?.usable === true)
  check('a pollutant 2 h older than the station latest is excluded with a reason', aligned.find((x) => x.pollutant === 'NO2')?.usable === false && /older/.test(aligned.find((x) => x.pollutant === 'NO2')?.reason ?? ''))
}

console.log('--- B. REAL feed and Neon (read-only) ---')
const key = process.env.DATA_GOV_IN_API_KEY || process.env.DATA_GOV_IN_API
if (key) {
  const r = await getAirLatest(key)
  check('REAL: live CPCB feed reachable and parsed', r.ok, r.ok ? `stations=${r.stations.length}` : `${r.status} ${r.error}`)
  if (r.ok) {
    const want = ['Victoria', 'Jadavpur', 'Ballygunge', 'Rabindra Sarobar', 'Rabindra Bharati University', 'Bidhannagar']
    check('REAL: all six requested stations present', want.every((n) => r.stations.some((s) => s.name === n)), r.stations.map((s) => s.name).join(', '))
    check('REAL: no station exposes an AQI while the semantics are unverified', r.stations.every((s) => s.aqi.aqi === null && !!s.aqi.withheld))
    check('REAL: every station still reports its source observations', r.stations.every((s) => s.pm25 !== null || s.pm10 !== null))
    check('REAL: no pollutant is labelled µg/m³ (unit is not documented by the feed)', r.stations.every((s) => Object.values(s.pollutants).every((v) => v!.unit === 'unverified')))
    check('REAL: every station has all seven feed pollutants except documented gaps', r.stations.every((s) => ['PM2.5', 'PM10', 'NO2', 'NH3', 'CO', 'O3'].every((k) => s.pollutants[k as Pollutant])))
  }
  if (process.env.DATABASE_URL) {
    const db = (await getDb({ DATABASE_URL: process.env.DATABASE_URL }))!
    // Information only. A constant min over many hourly snapshots shows the feed repeats a rolling aggregate. It is NOT proof that
    // 16 (or 24) hours of valid underlying measurements exist, so no check or AQI relies on it.
    const rows = (await db.query<{ n: string }>(`SELECT count(DISTINCT observed_at) n FROM air_observations`)).rows
    console.log(`INFO  ${rows[0].n} distinct hourly snapshots are stored. Repeated rolling-aggregate snapshots are not evidence of valid underlying coverage.`)
  } else console.log('SKIP  Neon evidence check (DATABASE_URL missing)')
} else console.log('SKIP  real checks (no key in .env.local)')

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
