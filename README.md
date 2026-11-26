# UrbanMind AI (frontend)

React + Vite + TypeScript frontend for the UrbanMind AI urban-planning platform. Frontend only: all data is
typed, deterministic, in-browser demo data labelled **Demo data · Simulated**. No backend, no model, no secrets.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build to dist/
npm run preview
```

Node 20+. Map tiles come from OpenStreetMap, so the map panels need internet access.

## Scope

UrbanMind AI is focused on Kolkata and has four workflows: traffic congestion prediction, air pollution
forecasting, noise level prediction and satellite-based vegetation analysis. Everything shown is simulated:
no live sensors, no trained model, no backend. Timestamps are shown in Asia/Kolkata (IST). The latest
"observed" timestamp of the demo dataset is 27 Nov 2026 22:00 IST; the 6 hours after it are a simulated forecast.

## Routes

| Route | Page |
|---|---|
| `/` | Landing |
| `/dashboard` | Overview: Kolkata map with Traffic / Air / Noise / Green layer switch, location list, selected-area summary |
| `/dashboard/traffic` | Corridors, congestion index (0-100), hourly trend, 12h / 24h / 48h window |
| `/dashboard/air` | Stations, AQI, PM2.5 / PM10 (µg/m³), observed + simulated forecast, 12h / 24h / 48h window |
| `/dashboard/noise` | Areas, dB(A), day vs evening Leq, illustrative prediction, 12h / 24h / 48h window |
| `/dashboard/green` | Areas, vegetation coverage, monthly NDVI (6M / 12M / 24M), illustrative NDVI overlay or coverage layer |

One selected area (`CityContext`, kept in `sessionStorage`) is shared by the header selector, every list, every
map marker and every chart, so they always agree. Unknown dashboard URLs redirect to `/dashboard`.

## Structure

- `src/data/fixtures.ts` typed fixtures: 10 Kolkata areas and the corridor / station / noise site / green site definitions
- `src/services/types.ts` the API contract (`UrbanMindApi`) and all response types
- `src/services/demoProvider.ts` async demo implementation, deterministic (same output on every load, overlapping windows agree)
- `src/services/api.ts` the single swap point pages import from
- `src/lib/scales.ts` congestion / AQI / noise / NDVI thresholds and legends; `lib/time.ts` IST formatting; `lib/series.ts` chart helpers
- `src/components/landing/` landing sections; `components/dashboard/` layout, `PointMap`, shared UI
- `reference/` original Stitch export and `AUDIT.md`

## Data fields

Every response carries `meta`: `{ demo, label, provider, source, timezone: 'Asia/Kolkata', asOf }`.
A real backend returns `demo: false` and its own `provider` / `source`.

| Entity | Stable id | Fields |
|---|---|---|
| Area (`Zone`) | `sector-v`, `esplanade`, ... | `name`, `code`, `kind`, `lat`, `lng`, `noiseClass` |
| Corridor | `<areaId>-corridor` | `areaId`, `name`, `path` (lat/lng pairs), `congestion` 0-100 or `null`, `speedKph` or `null`, `status` |
| Air station | `<areaId>-aq` | `areaId`, `name`, `lat`, `lng`, `latestAqi` or `null`, `status` |
| Noise site | `<areaId>-noise` | `areaId`, `name`, `lat`, `lng`, `noiseClass`, `limitDay`, `limitNight`, `dayDb`, `eveningDb` (dB(A)) or `null` |
| Green area | `<areaId>-green` | `areaId`, `name`, `lat`, `lng`, `coveragePct` or `null`, `ndvi`, `imageryDate` |
| Reading | | `ts` (ISO-8601, `+05:30`), `kind` (`observed` or `forecast`), `values` (map of metric to number or `null`) |

A `null` value is a missing reading, never zero. Units: AQI (India NAQI), PM2.5 / PM10 in µg/m³, noise in dB(A),
congestion index 0-100, NDVI 0-1, coverage in percent of area. Reading keys: traffic `congestion`, `speed`;
air `pm25`, `pm10`, `aqi`; noise `db`; green `ndvi`. Hourly interval for traffic, air and noise; monthly for green.

## Backend integration

Implement `UrbanMindApi` over HTTP and return it from `src/services/api.ts` (for example when
`VITE_API_BASE_URL` is set). Pages only call `api.*`. Worked example: **Air Quality station selection -> latest
readings -> historical chart**, which `src/pages/Air.tsx` already performs in three calls:

| UI step | `UrbanMindApi` method | Suggested endpoint |
|---|---|---|
| Station list and map markers | `listAirStations()` | `GET /air/stations` |
| User selects a station; summary cards | `getAirLatest(stationId)` | `GET /air/stations/{id}/latest` |
| Time window chosen; chart | `getAirHistory(stationId, windowHours)` | `GET /air/stations/{id}/readings?hours=24` |

`getAirLatest` returns `{ stationId, ts, aqi, category, pm25, pm10 }` with `null` fields when the station has no
current reading. `getAirHistory` returns `Reading[]` with `values: { pm25, pm10, aqi }`; forecast rows must have
`kind: 'forecast'`. Out of scope for this phase: backend services, databases, live ingestion, authentication, ML inference.

## Notes

- There is no lint script in `package.json`; `npm run build` runs `tsc -b` (strict, no unused locals) and `vite build`.
- Map tiles come from OpenStreetMap and need internet access. If tiles fail, a notice appears, markers still render and the location lists still work. Attribution stays visible.
- Landing copy still contains illustrative marketing figures (for example the Kolkata site cards); they are tagged as demo scenarios.
