import { AREAS } from '../../src/data/fixtures.js'
import { getDb } from '../db.js'
import { forecastReadiness } from '../readiness.js'
import { countHours } from '../store.js'
import type { LiveStation } from '../air.js'
import {
  findZone,
  freshnessOf,
  getAirQuality,
  getAvailableLocations,
  getGreenSpaceData,
  getHistoricalData,
  getNoiseLevels,
  getTrafficConditions,
  loadAir,
  parseRange,
  rankModule,
  readOnly,
  resolveAirLocation,
  type Ctx,
} from './tools.js'
import type { ChatModule, ChatOutcome, ChatReply, Freshness, ToolResult } from './types.js'

const IST = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
export const fmtTs = (iso: string | null) => (iso ? `${IST.format(new Date(iso))} IST` : 'unknown time')
const ageH = (iso: string | null, now: number) => (iso ? Math.max(0, Math.round(((now - Date.parse(iso)) / 3600_000) * 10) / 10) : null)
const link = (m: ChatModule) => ({ label: { air: 'Open Air Quality', traffic: 'Open Traffic', noise: 'Open Noise Mapping', green: 'Open Green Space' }[m], to: { air: '/dashboard/air', traffic: '/dashboard/traffic', noise: '/dashboard/noise', green: '/dashboard/green' }[m] })

const MODULES: Record<ChatModule, RegExp> = {
  air: /\bair\b|aqi|pm ?2\.?5|pm ?10|pollut|particulate|smog|breath/i,
  traffic: /traffic|congest|\bjam\b|\broads?\b|corridor|vehicle|travel time|\bspeed/i,
  noise: /noise|sound|decibel|\bdb\b|loud|quiet/i,
  green: /\bgreen|ndvi|vegetat|\btrees?\b|canopy|\bparks?\b(?! street)|satellite/i,
}
const RANK = /\b(highest|lowest|worst|best|most|least|cleanest|dirtiest|quietest|loudest|greenest|which (station|area|place|location))\b/i
const TREND = /trend|histor|over the last|last \d+|past \d+|over time|yesterday|changed|last (day|week|hour)|since/i
const FORECAST = /forecast|predict|tomorrow|next (hour|day|week|few)|will (it|the|air|pm|traffic)|future|expected/i
const ADVICE = /suggest|recommend|improv|planning|sustainab|solution|polic(y|ies)|how can we|what should|reduce/i
const LIST = /which (stations|locations|areas)|available (stations|locations|areas)|list (of )?(the )?(stations|locations|areas)|what stations|monitoring stations|where (do|can)/i
const COMPARE = /compare|versus|\bvs\.?\b|difference/i
const OTHER_CITIES = /\b(mumbai|delhi|new delhi|bangalore|bengaluru|chennai|hyderabad|pune|ahmedabad|jaipur|lucknow|patna|dhaka|london|new york|paris|tokyo|beijing|singapore)\b/i
const UNKNOWN_PLACE = /\b(?:in|at|near|around)\s+([a-z][a-z ]{2,22}?)(?=\?|\.|,|!|$|\s(?:right|now|today|currently|for|over|during|this|last|past|please)\b)/i
const GENERIC = /^(the|last|past|kolkata|calcutta|all|each|every|this|that|a|an|my|our|general|total|order|case|particular|real|time|other|some|any|your|its|these|those|recent|current|different|various|addition|summary|brief|short|detail|details|short|terms|detail|brief)$/i

const modulesIn = (q: string) => (Object.keys(MODULES) as ChatModule[]).filter((m) => MODULES[m].test(q))

/** Messages the assistant should answer from backend data (everything else stays with the general FAQ). */
export function isDataQuestion(q: string): boolean {
  return modulesIn(q).length > 0 || !!findZone(q) || RANK.test(q) || /ballygunge|jadavpur|victoria|bidhannagar|rabindra/i.test(q)
}

/* ------------------------------- rendering ------------------------------- */
const val = (v: number | string | null, unit: string) => (v === null ? 'unavailable' : `${v}${unit ? ` ${unit}` : ''}`)

function freshLine(r: ToolResult, now: number): string {
  if (r.dataKind === 'simulated') return 'Type: simulated by the console (not a measurement).'
  const a = ageH(r.observedAt, now)
  const f = r.freshness === 'fresh' ? `fresh, the latest available hourly reading${a !== null ? ` (${a} h old)` : ''}` : r.freshness === 'delayed' ? `delayed (${a} h old)` : r.freshness === 'stale' ? `STALE (${a} h old). This is not a current reading` : 'age unknown'
  return `Freshness: ${f}.`
}
function footer(r: ToolResult, now: number): string {
  const when = r.dataKind === 'simulated' ? `Value time: ${fmtTs(r.observedAt)} (illustrative)` : `Observed: ${fmtTs(r.observedAt)}`
  return [`Source: ${r.source}`, `${when} · Retrieved: ${fmtTs(r.retrievedAt)}`, freshLine(r, now)].join('\n')
}

function renderAir(r: ToolResult, now: number): string {
  const lines = [`${r.location.resolved}: latest verified CPCB readings`]
  for (const x of r.readings) {
    if (x.metric === 'Dominant pollutant') continue
    if (x.metric === 'Overall AQI') {
      const dom = r.readings.find((y) => y.metric === 'Dominant pollutant')?.value
      lines.push(x.value === null ? `Overall AQI: unavailable. ${r.notes[0]}` : `Overall AQI: ${x.value} (${x.unit}), dominant pollutant ${dom}. Calculated by UrbanMind with the CPCB methodology from the feed's rolling averages; not an officially published CPCB AQI.`)
    } else lines.push(`${x.metric.replace('PM2.5', 'PM₂.₅').replace('PM10', 'PM₁₀')}: ${val(x.value, x.unit)}`)
  }
  lines.push(`Station: ${r.station}`)
  if (r.freshness === 'stale') lines.unshift('Note: this is not a current reading.')
  for (const n of r.notes.slice(1)) lines.push(n)
  lines.push(footer(r, now))
  return lines.join('\n')
}

function renderSim(r: ToolResult, now: number): string {
  const name = r.location.resolved ?? 'this area'
  const head = `${r.module === 'traffic' ? 'Traffic' : r.module === 'noise' ? 'Noise' : 'Green space'} in ${name}: no verified live data is connected.`
  const lines = [head, r.notes[0]]
  if (r.readings.length) {
    lines.push('For reference only, the console currently shows these illustrative (simulated) values, not measurements:')
    for (const x of r.readings) lines.push(`- ${x.metric}: ${val(x.value, x.unit)}`)
  }
  if (r.station) lines.push(`Site label in the console: ${r.station}`)
  const ex = r.extra ?? {}
  if (typeof ex.trendVsThreeHoursAgo === 'string') lines.push(`Illustrative trend over 3 h: ${ex.trendVsThreeHoursAgo}.`)
  if (typeof ex.imageryDate === 'string') lines.push(`Sample imagery date shown in the console: ${ex.imageryDate}.`)
  lines.push(footer(r, now))
  return lines.join('\n')
}

function renderHistory(r: ToolResult, hours: number, now: number): string {
  const ex = (r.extra ?? {}) as { points?: number; trendPm25?: string; trendPm10?: string; storedHoursTotal?: number; trend?: string }
  if (!r.ok || r.availability === 'unavailable') return `${r.location.resolved ?? 'This location'}: history is unavailable. ${r.error ?? r.notes[0] ?? ''}`.trim()
  if (r.dataKind === 'simulated') {
    const lines = [`${r.location.resolved}: no verified ${r.module} history is connected.`, r.notes[0]]
    if (r.readings.length) {
      lines.push(`Illustrative values in the console over the last ${(r.extra as { windowHours?: number }).windowHours ?? 12} h (simulated, not measured):`)
      for (const x of r.readings) lines.push(`- ${x.metric}: ${x.value}`)
      lines.push(`Illustrative trend: ${ex.trend}.`)
    }
    lines.push(footer(r, now))
    return lines.join('\n')
  }
  const lines = [`${r.location.resolved}: stored CPCB observations, last ${hours} h`]
  lines.push(`Readings stored in this window: ${ex.points} (feed values as published, updated hourly).`)
  for (const x of r.readings) lines.push(`${x.metric.replace('PM2.5', 'PM₂.₅').replace('PM10', 'PM₁₀')}: ${x.value} ${x.unit}`)
  lines.push(ex.trendPm25 === 'insufficient' ? 'Trend: not enough readings to describe one yet.' : `Trend: PM₂.₅ ${ex.trendPm25}, PM₁₀ ${ex.trendPm10} (first half of the window compared with the second half).`)
  if ((ex.points ?? 0) < hours * 0.75) lines.push(`History is incomplete: ${ex.points} of about ${hours} hourly readings exist. Collection started recently and only stored readings are used; nothing is filled in.`)
  for (const n of r.notes) lines.push(n)
  lines.push(footer(r, now))
  return lines.join('\n')
}

const stationNames = (xs: LiveStation[]) => xs.map((s) => s.name).join(', ')

/** Observation range, retrieval time, source and freshness lines shared by the multi-station replies. */
function obsLines(ts: string[], a: { retrievedAt: string; fromStore: boolean }, fresh: Freshness, now: number): string[] {
  void now
  return [
    `Observed: ${fmtTs(ts[0] ?? null)}${ts.length > 1 && ts[0] !== ts[ts.length - 1] ? ` to ${fmtTs(ts[ts.length - 1])}` : ''} (feed values, updated hourly) · Retrieved: ${fmtTs(a.retrievedAt)}`,
    `Source: ${a.fromStore ? 'CPCB via data.gov.in, stored copy (the live feed is unreachable; not a live reading)' : 'CPCB via data.gov.in'}`,
    fresh === 'stale' ? 'Freshness: STALE. These are not current readings.' : fresh === 'delayed' ? 'Freshness: delayed.' : 'Freshness: latest available update.',
  ]
}
const aqiFooter = (rs: ToolResult[]) =>
  rs.some((r) => r.readings.some((x) => x.metric === 'Overall AQI' && x.value !== null))
    ? 'AQI is calculated by UrbanMind with the CPCB methodology; it is not an officially published CPCB AQI.'
    : 'Overall AQI: unavailable. It is withheld because the feed does not document whether its values are concentrations or sub-indices, their unit, or their averaging period. The figures above are source observations as published (unit unverified), not an AQI.'

/* -------------------------------- engine -------------------------------- */
export async function runChat(message: string, c: Ctx): Promise<ChatOutcome> {
  const q = message.trim().slice(0, 500)
  const lq = q.toLowerCase()
  const now = c.now ? c.now() : Date.now()
  const tools: string[] = []
  const results: ToolResult[] = []
  const done = (reply: ChatReply): ChatOutcome => ({ handled: true, reply, tools, results })
  const track = <T extends ToolResult | ToolResult[]>(x: T): T => {
    for (const r of Array.isArray(x) ? x : [x]) {
      tools.push(r.tool)
      results.push(r)
    }
    return x
  }
  if (!q) return { handled: false }

  const mods = modulesIn(lq)
  const zone = findZone(lq)
  const stationWord = /ballygunge|jadavpur|victoria|bidhannagar|rabindra/i.test(lq)
  const hasLoc = !!zone || stationWord
  const hours = parseRange(lq)
  const pm25 = /pm ?2\.?5/i.test(lq)
  const pm10 = /pm ?10/i.test(lq)

  /* places outside Kolkata, or places we do not know: say so instead of answering for another location */
  if (mods.length > 0 && !hasLoc) {
    const other = OTHER_CITIES.exec(lq)?.[1]
    const phrase = UNKNOWN_PLACE.exec(lq)?.[1]?.trim().replace(/^the /, '')
    const unknown = other ?? (phrase && phrase.split(' ').length <= 3 && !GENERIC.test(phrase.split(' ')[0]) ? phrase : null)
    if (unknown) {
      const a = await loadAir(c)
      return done({ text: `I don't have a verified location named "${unknown}". I only cover Kolkata.${a.ok ? ` Verified air-quality stations: ${stationNames(a.stations)}.` : ''} Areas in the console: ${AREAS.map((x) => x.name).join(', ')}.`, links: [link(mods[0])] })
    }
  }

  /* planning advice: general guidance, kept apart from measurements */
  if (ADVICE.test(lq) && /urban|plan|kolkata|city|sustainab|improv/i.test(lq) && !hasLoc) {
    const a = await loadAir(c)
    const lines = ['General recommendations for sustainable urban planning (these are general guidance, not measurements):', '- Expand and protect tree canopy and wetland buffers near busy corridors.', '- Prioritise public transport, walking and cycling to ease road congestion.', '- Use sound-limit zoning around hospitals and schools.', '- Keep monitoring networks (air, noise, traffic, vegetation) running so decisions rest on measured data.']
    if (a.ok && a.stations.length) {
      const top = [...a.stations].filter((s) => s.pm25 !== null).sort((x, y) => (y.pm25 as number) - (x.pm25 as number))[0]
      if (top) lines.push('', `Evidence available now: among the ${a.stations.length} verified CPCB stations, the highest latest PM₂.₅ is ${top.name} at ${top.pm25} (feed value, unit unverified; observed ${fmtTs(top.pm25Ts)}, source: CPCB via data.gov.in).`)
    }
    lines.push('', 'Live traffic, noise and vegetation measurements are not connected, so I cannot link causes between traffic, noise, air pollution and green cover.')
    return done({ text: lines.join('\n'), links: [{ label: 'Open console', to: '/dashboard' }] })
  }

  /* forecasts: never presented as observations */
  if (FORECAST.test(lq) && (mods.length > 0 || hasLoc)) {
    let total: number | null = null
    try {
      const raw = await getDb(c.env)
      if (raw) total = await countHours(readOnly(raw), 'cpcb-ballygunge-kolkata-wbpcb')
    } catch {
      total = null
    }
    const fr = total === null ? null : forecastReadiness(total)
    const text = mods.includes('air') || mods.length === 0
      ? `I can't give a verified forecast. The air readings I report are observations, not predictions. ${fr ? `Forecasting is not operational: ${fr.observedHours} of ${fr.requiredHours} hourly observations have been collected, and no model is trained.` : 'Forecasting is not operational and no model is trained.'} Dashed lines in the console are illustrative, not verified forecasts.`
      : 'I can\'t give a verified forecast. No live provider is connected for this module, and dashed lines in the console are illustrative, not verified forecasts.'
    return done({ text, links: mods[0] ? [link(mods[0])] : undefined })
  }

  /* which stations / areas exist */
  if (LIST.test(lq)) {
    const m = mods[0] ?? 'air'
    const r = track(await getAvailableLocations(c, m))
    const list = (r.extra?.locations as string[] | undefined) ?? []
    if (!r.ok) return done({ text: `I can't reach the ${m} data service right now, so I can't list locations. ${r.error ?? ''}`.trim() })
    const text = m === 'air' ? `Verified CPCB air-quality stations in Kolkata (${list.length}): ${list.join(', ')}.\nSource: ${r.source} · Retrieved: ${fmtTs(r.retrievedAt)}` : `Areas in the console (${list.length}): ${list.join(', ')}. Live ${m} data is not connected for these, so values shown in the console are illustrative.`
    return done({ text, links: [link(m)] })
  }

  /* not a data question: leave it to the general FAQ */
  if (mods.length === 0 && !hasLoc && !RANK.test(lq)) return { handled: false }

  /* cross-module overview for one place */
  if ((mods.length >= 2 || (mods.length === 0 && hasLoc)) && hasLoc) {
    const parts: string[] = []
    const air = track(await getAirQuality(c, q))[0]
    parts.push(air.ok ? renderAir(air, now) : airMessage(air))
    for (const m of ['traffic', 'noise', 'green'] as const) {
      if (mods.length && !mods.includes(m)) continue
      const r = track(m === 'traffic' ? await getTrafficConditions(c, q) : m === 'noise' ? await getNoiseLevels(c, q) : await getGreenSpaceData(c, q))
      parts.push(r.ok ? renderSim(r, now) : 'Unknown area for this module.')
    }
    return done({ text: parts.join('\n\n— — —\n\n'), links: [{ label: 'Open overview map', to: '/dashboard' }] })
  }

  const m: ChatModule = mods[0] ?? 'air'

  /* ------------------------------- air ------------------------------- */
  if (m === 'air') {
    const a = await loadAir(c)
    if (!a.ok) return done({ text: `I can't reach the CPCB air-quality data right now (${a.error}). I won't guess a reading. Please try again shortly.`, links: [link('air')] })
    const stations = a.stations
    const res = hasLoc ? resolveAirLocation(lq, stations) : ({ kind: 'none' } as const)

    if (hasLoc && res.kind === 'ambiguous') return done({ text: `Which station do you mean: ${stationNames(res.options)}?` })
    if (hasLoc && res.kind === 'no-station') {
      const r = track(await getAirQuality(c, q))[0]
      return done({ text: airMessage(r), links: [link('air')] })
    }

    if (TREND.test(lq) || hours !== null) {
      const hrs = hours ?? (/week/.test(lq) ? 168 : 24)
      if (res.kind !== 'station') return done({ text: `Which verified station should I show history for? ${stationNames(stations)}.`, links: [link('air')] })
      const r = track(await getHistoricalData(c, 'air', res.station.name, hrs))
      return done({ text: renderHistory(r, hrs, now), links: [link('air')] })
    }

    if (RANK.test(lq) && res.kind !== 'station') {
      const byAqi = /\baqi\b|air quality index/i.test(lq)
      const key = byAqi ? 'aqi' : pm10 && !pm25 ? 'pm10' : 'pm25'
      const metricOf = (s: LiveStation): number | null => (key === 'aqi' ? s.aqi.aqi : key === 'pm10' ? s.pm10 : s.pm25)
      const low = /lowest|cleanest|best|least/.test(lq)
      const ranked = [...stations].filter((s) => metricOf(s) !== null).sort((x, y) => ((metricOf(y) as number) - (metricOf(x) as number)) * (low ? -1 : 1))
      track(await getAirQuality(c, null))
      if (!ranked.length) return done({ text: byAqi ? 'No AQI is available for any station: it is withheld because the CPCB/data.gov.in feed does not document whether its values are concentrations or sub-indices, their unit, or their averaging period. I can rank the raw PM2.5 or PM10 feed values instead (unit unverified).' : 'No station has a usable reading right now.' })
      const label = key === 'aqi' ? 'AQI' : key === 'pm25' ? 'PM₂.₅' : 'PM₁₀'
      const unit = key === 'aqi' ? '' : ' (feed value, unit unverified)'
      const ts = ranked.map((s) => (key === 'pm10' ? s.pm10Ts : s.pm25Ts)).filter(Boolean).sort() as string[]
      const lines = [`${low ? 'Lowest' : 'Highest'} latest ${label} among ${ranked.length} verified CPCB stations: ${ranked[0].name} at ${metricOf(ranked[0])}${unit}.`, `All stations${key === 'aqi' ? ' (calculated AQI)' : ' (feed values, unit unverified)'}:`]
      for (const s of ranked) lines.push(`- ${s.name}: ${metricOf(s)}${key === 'aqi' ? ` (${s.aqi.category}, dominant ${s.aqi.dominantPollutant})` : ''}`)
      const fresh = freshnessOf(ts[ts.length - 1] ?? null, now)
      lines.push(...obsLines(ts, a, fresh, now), aqiFooter(results))
      return done({ text: lines.join('\n'), links: [link('air')] })
    }

    if (res.kind === 'station') {
      const r = track(await getAirQuality(c, q))[0]
      if (COMPARE.test(lq) || (pm25 && pm10)) {
        const p25 = r.readings.find((x) => x.metric === 'PM2.5')?.value
        const p10 = r.readings.find((x) => x.metric === 'PM10')?.value
        const cmp = typeof p25 === 'number' && typeof p10 === 'number' ? (p10 > p25 ? 'PM₁₀ is higher than PM₂.₅' : p10 < p25 ? 'PM₂.₅ is higher than PM₁₀' : 'PM₂.₅ and PM₁₀ are equal') : 'a comparison is not possible because one value is missing'
        return done({ text: `${renderAir(r, now)}\nComparison: ${cmp}. (PM₂.₅ particles are a subset of PM₁₀, so PM₁₀ is normally the larger figure.)`, links: [link('air')] })
      }
      return done({ text: renderAir(r, now), links: [link('air')] })
    }

    /* no location: show every verified station */
    const all = track(await getAirQuality(c, null))
    if (!all.length) return done({ text: 'The CPCB feed returned no usable station readings right now.' })
    const lines = [`Latest verified CPCB readings for ${all.length} Kolkata stations (feed values, unit unverified):`]
    for (const r of all) {
      const aq = r.readings.find((y) => y.metric === 'Overall AQI')
      lines.push(`- ${r.location.resolved}: ${aq?.value != null ? `AQI ${aq.value} (${aq.unit}), ` : ''}PM₂.₅ ${val(r.readings[0].value, '')}, PM₁₀ ${val(r.readings[1].value, '')}`)
    }
    const ts = all.map((r) => r.observedAt).filter(Boolean).sort() as string[]
    lines.push(...obsLines(ts, a, freshnessOf(ts[ts.length - 1] ?? null, now), now), aqiFooter(all))
    return done({ text: lines.join('\n'), links: [link('air')] })
  }

  /* ------------------ traffic / noise / green (no live provider) ------------------ */
  if (RANK.test(lq) && !zone) {
    const low = m === 'green' ? /lowest|least|worst/.test(lq) : /lowest|least|quietest|best|freest/.test(lq)
    const high = !low
    const r = track(await rankModule(c, m, high))
    const lines = [`No verified live ${m} data is connected. ${r.notes[0]}`, `For reference only, the console's illustrative (simulated) ${high ? 'highest' : 'lowest'} values are:`]
    for (const x of r.readings) lines.push(`- ${x.metric}: ${x.value} ${x.unit}`)
    lines.push(footer(r, now))
    return done({ text: lines.join('\n'), links: [link(m)] })
  }
  if (!zone) {
    return done({ text: `Which Kolkata area should I check for ${m === 'traffic' ? 'traffic' : m === 'noise' ? 'noise' : 'green space'}? Areas: ${AREAS.map((a) => a.name).join(', ')}.`, links: [link(m)] })
  }
  if (TREND.test(lq) || hours !== null) {
    const hrs = hours ?? 24
    const r = track(await getHistoricalData(c, m, q, hrs))
    return done({ text: renderHistory(r, hrs, now), links: [link(m)] })
  }
  const r = track(m === 'traffic' ? await getTrafficConditions(c, q) : m === 'noise' ? await getNoiseLevels(c, q) : await getGreenSpaceData(c, q))
  return done({ text: renderSim(r, now), links: [link(m)] })
}

function airMessage(r: ToolResult): string {
  const ex = (r.extra ?? {}) as { nearest?: { name: string; km: number } | null; stations?: string[]; options?: string[] }
  if (!r.ok && r.error) return `I can't reach the CPCB air-quality data right now (${r.error}). I won't guess a reading.`
  if (r.location.resolved && !r.location.matched) {
    const near = ex.nearest ? ` The nearest verified station is ${ex.nearest.name}, about ${ex.nearest.km} km from the area centre. Ask for "air quality at ${ex.nearest.name}" to see it; I have not substituted its readings.` : ''
    return `No verified CPCB monitoring station is named for ${r.location.resolved}.${near}${ex.stations ? ` Verified stations: ${ex.stations.join(', ')}.` : ''}`
  }
  if (ex.options) return `Which station do you mean: ${ex.options.join(', ')}?`
  return `I don't recognise that location for air quality. Verified stations: ${(ex.stations ?? []).join(', ')}.`
}
