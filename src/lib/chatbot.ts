import { AREAS } from '../data/fixtures'
import { aqiCategory, trafficBand } from './scales'
import type { AreaSnapshot } from '../services/types'

export interface BotLink {
  label: string
  to: string
}
export interface BotReply {
  text: string
  links?: BotLink[]
}

export const GREETING: BotReply = {
  text: 'Hi, I am the UrbanMind site assistant. I answer from the backend data: live CPCB air-quality readings for six Kolkata stations, and I say clearly when data is unavailable or only illustrative.',
  links: [{ label: 'Open console', to: '/dashboard' }],
}

export const SUGGESTIONS = ['What is UrbanMind AI?', 'Air quality in Ballygunge', 'Highest PM2.5 station', 'Traffic in Sector V', 'Is this real data?']

/** Rough check used only when the data service is unreachable: such questions must not be answered from local guesses. */
export const looksLikeDataQuestion = (q: string) => /\b(air|aqi|pm ?\d|pollut|traffic|congest|noise|sound|decibel|green|ndvi|vegetat|ballygunge|jadavpur|victoria|bidhannagar|rabindra|sector ?v|nalban|salt ?lake|esplanade|howrah|dum ?dum|new ?town|amri|highest|lowest|trend)\b/i.test(q)

const MODULE_LINKS: Record<string, BotLink> = {
  traffic: { label: 'Open Traffic', to: '/dashboard/traffic' },
  air: { label: 'Open Air Quality', to: '/dashboard/air' },
  noise: { label: 'Open Noise Mapping', to: '/dashboard/noise' },
  green: { label: 'Open Green Space', to: '/dashboard/green' },
}

type Metric = 'traffic' | 'air' | 'noise' | 'green'
const METRIC_WORDS: Record<Metric, RegExp> = {
  traffic: /traffic|congest|jam|road|corridor|speed|vehicle/,
  air: /\bair\b|aqi|pm ?2|pm ?10|pollut|particulate|smog|breath/,
  noise: /noise|sound|db\b|decibel|loud|quiet/,
  green: /green|ndvi|vegetat|tree|canopy|park|satellite|cover/,
}

const AREA_WORDS: [string, RegExp][] = [
  ['sector-v', /sector ?v\b|sector 5|\bit hub/],
  ['nalban', /nalban|wetland/],
  ['amri', /amri|hospital/],
  ['salt-lake', /salt ?lake|bidhannagar/],
  ['esplanade', /esplanade|park street|chowringhee|central/],
  ['ballygunge', /ballygunge|bally|gariahat/],
  ['jadavpur', /jadavpur/],
  ['howrah', /howrah|bridge/],
  ['dum-dum', /dum ?dum|airport/],
  ['new-town', /new ?town|rajarhat/],
]

const has = (q: string, re: RegExp) => re.test(q)

function describe(row: AreaSnapshot, m: Metric): string {
  const n = row.area.name
  if (m === 'traffic') return row.traffic === null ? `${n}: no traffic reading (detector offline).` : `${n}: congestion index ${row.traffic}/100 (${trafficBand(row.traffic)}).`
  if (m === 'air') return row.aqi === null ? `${n}: no air-quality reading (station offline).` : `${n}: AQI ${row.aqi} (${aqiCategory(row.aqi)}).`
  if (m === 'noise') return row.noiseDb === null ? `${n}: no sound-level reading (sensor offline).` : `${n}: day Leq ${row.noiseDb} dB(A).`
  return row.coveragePct === null ? `${n}: vegetation coverage not available.` : `${n}: ${row.coveragePct}% vegetation coverage.`
}

const val = (r: AreaSnapshot, m: Metric) => (m === 'traffic' ? r.traffic : m === 'air' ? r.aqi : m === 'noise' ? r.noiseDb : r.coveragePct)

/**
 * Rule-based answers about this website. It is not a language model: it matches keywords and, for
 * area questions, reads the same snapshot the console shows.
 */
export function answer(question: string, rows: AreaSnapshot[] | null): BotReply {
  const q = question.toLowerCase().trim()
  if (!q) return GREETING

  const areaId = AREA_WORDS.find(([, re]) => re.test(q))?.[0]
  const metric = (Object.keys(METRIC_WORDS) as Metric[]).find((m) => METRIC_WORDS[m].test(q))
  const row = areaId ? rows?.find((r) => r.area.id === areaId) : undefined

  // Data questions: read values.
  if (rows && (areaId || (metric && /(most|worst|highest|best|lowest|cleanest|quietest|greenest|compare|which)/.test(q)))) {
    if (row && metric) {
      return { text: `${describe(row, metric)} As of the latest timestamp (IST).`, links: [MODULE_LINKS[metric]] }
    }
    if (row) {
      return {
        text: `${row.area.name} :\n- ${describe(row, 'traffic')}\n- ${describe(row, 'air')}\n- ${describe(row, 'noise')}\n- ${describe(row, 'green')}`,
        links: [{ label: 'Open overview map', to: '/dashboard' }],
      }
    }
    if (metric) {
      const ranked = rows.filter((r) => val(r, metric) !== null).sort((a, b) => (val(b, metric) as number) - (val(a, metric) as number))
      const low = /(lowest|least|cleanest|quietest|freest)/.test(q) || (/best/.test(q) && metric !== 'green')
      const flip = low ? ranked[ranked.length - 1] : ranked[0]
      return { text: `${describe(flip, metric)} Compare every area on the map.`, links: [MODULE_LINKS[metric]] }
    }
  }

  if (has(q, /^(hi|hello|hey|namaste|hola)\b/)) return GREETING

  if (has(q, /real|live|actual|accurate|fake|simulat|demo|trust/))
    return { text: 'Air Quality shows live CPCB readings (PM2.5 and PM10) for six Kolkata stations, tagged "Live · CPCB". The other figures in the console are illustrative for now: no other live sensor feed, satellite feed or trained model is connected yet. Forecast segments are dashed.' }

  if (has(q, /what is|about|urbanmind|who are you|purpose|what do you do/))
    return {
      text: 'UrbanMind AI is a Kolkata-focused urban planning platform with four workflows: traffic congestion prediction, air pollution forecasting, noise level prediction and satellite-based vegetation analysis.',
      links: [{ label: 'Open console', to: '/dashboard' }],
    }

  if (has(q, /how|use|start|navigate|console|dashboard|begin|guide|help/))
    return {
      text: 'Open the console, then pick an area from the Area selector or from any map or list. The same area is used on every page. Use the 12h / 24h / 48h buttons to change the time window, and the layer tabs on the overview map to switch between Traffic, Air, Noise and Green.',
      links: [{ label: 'Open console', to: '/dashboard' }, MODULE_LINKS.traffic],
    }

  if (has(q, /area|where|location|kolkata|neighbo|place|cover/) && !metric)
    return { text: `The console covers ${AREAS.length} Kolkata areas: ${AREAS.map((a) => a.name).join(', ')}.`, links: [{ label: 'Open overview map', to: '/dashboard' }] }

  if (metric === 'traffic')
    return { text: 'Traffic Intelligence shows a congestion index from 0 (free flow) to 100 (standstill) for one corridor per area, hourly, with a 6-hour forecast. Under 40 is free flow, 40–69 moderate, 70 and above heavy.', links: [MODULE_LINKS.traffic] }
  if (metric === 'air')
    return { text: 'Air Quality shows AQI (India NAQI), PM2.5 and PM10 in µg/m³ for each station, with the latest reading, a historical chart and a forecast. Gaps in the chart are missing readings.', links: [MODULE_LINKS.air] }
  if (metric === 'noise')
    return { text: 'Noise Mapping shows hourly sound levels in dB(A), a day versus evening comparison against the area limit, and an illustrative prediction for the next hours.', links: [MODULE_LINKS.noise] }
  if (metric === 'green')
    return { text: 'Green Space shows vegetation coverage, monthly NDVI (6, 12 or 24 months) and an illustrative NDVI overlay on the map. Satellite imagery dates are sample values.', links: [MODULE_LINKS.green] }

  if (has(q, /time|timezone|ist|hour|window|forecast|predict|future/))
    return { text: 'All timestamps are in Asia/Kolkata (IST). Observed values end at the latest timestamp; the next 6 hours are a forecast, drawn as a dashed line. Time windows are 12h, 24h and 48h (6M, 12M and 24M for vegetation).' }

  if (has(q, /map|layer|marker|legend|tile/))
    return { text: 'The overview map has a layer switch for Traffic, Air, Noise and Green, and the legend changes with the layer. Clicking a marker or a row in the list selects that area everywhere.', links: [{ label: 'Open overview map', to: '/dashboard' }] }

  if (has(q, /api|backend|data source|integrat|developer|database|model|ai\b/))
    return { text: 'This phase is frontend only. Pages call a small async data provider, so a real backend can replace the data provider later without changing the pages. The README lists the expected fields.' }

  if (has(q, /price|pricing|cost|buy|plan|contact|login|sign/))
    return { text: 'There is no pricing or contact form. You can explore the console freely, and the profile button lets you sign in.', links: [{ label: 'Open console', to: '/dashboard' }] }

  if (has(q, /thank|thanks|ok\b|great|nice|cool/)) return { text: 'Happy to help. Ask me about any module or Kolkata area whenever you like.' }

  return {
    text: 'I can only answer questions about this website: what UrbanMind is, how to use the console, what each module shows, and values for Kolkata areas. Try one of the suggestions below.',
  }
}
