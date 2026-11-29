<div align="center">

<img src="public/images/twin.jpg" alt="Kolkata skyline over the Nalban wetlands" width="100%" />

# UrbanMind AI

**Urban planning intelligence for Kolkata.**
Traffic, air, noise and vegetation in one console, on clearly labeled demo data.

<br />

<a href="https://urbanmind-ai-kdkj.vercel.app">
  <img src="https://img.shields.io/badge/%E2%96%B6%20%20LIVE%20DEMO-urbanmind--ai--kdkj.vercel.app-d1f031?style=for-the-badge&labelColor=0d0e11" alt="Open the live demo" height="46" />
</a>

<br /><br />

![React](https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white)
![Vercel](https://img.shields.io/badge/Hosted_on-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

`Demo data · Simulated` &nbsp;·&nbsp; `Frontend only` &nbsp;·&nbsp; `API-ready` &nbsp;·&nbsp; `Asia/Kolkata (IST)`

<br />

[**Live demo**](https://urbanmind-ai-kdkj.vercel.app) &nbsp;·&nbsp; [Console](https://urbanmind-ai-kdkj.vercel.app/dashboard) &nbsp;·&nbsp; [Traffic](https://urbanmind-ai-kdkj.vercel.app/dashboard/traffic) &nbsp;·&nbsp; [Air](https://urbanmind-ai-kdkj.vercel.app/dashboard/air) &nbsp;·&nbsp; [Noise](https://urbanmind-ai-kdkj.vercel.app/dashboard/noise) &nbsp;·&nbsp; [Green](https://urbanmind-ai-kdkj.vercel.app/dashboard/green)

</div>

---

## What it does

| | Module | What you get |
|---|---|---|
| 🚦 | **Traffic Intelligence** | Corridor congestion index (0–100), hourly trend, speed, simulated 6-hour forecast |
| 🌫️ | **Air Quality** | AQI (India NAQI), PM₂.₅ and PM₁₀ in µg/m³, latest reading, history and forecast |
| 🔊 | **Noise Mapping** | dB(A) by area, day vs evening Leq against the area limit, illustrative prediction |
| 🌳 | **Green Space** | Vegetation coverage, monthly NDVI, illustrative NDVI overlay on the map |

One selected area is shared across the header selector, every list, every map marker and every chart, so they
always agree. Time filters (12h / 24h / 48h, or 6M / 12M / 24M) change the series on screen.

## Try it in 30 seconds

> **Open the [live demo](https://urbanmind-ai-kdkj.vercel.app)** and follow the robot.

1. **Scroll to the robot.** Move your mouse and it looks at you; click it and its eyes turn to hearts.
2. **Pick a module** (Traffic, Air Quality, Noise or Green Space). The robot walks to the button, then opens the page.
3. **Pick an area** on the map or in the list, then change the time window. Charts, map and cards all update together.
4. **Scroll on.** The robot glides to the corner and becomes the assistant. Click it and ask, for example, *"AQI in Esplanade"*.

## Highlights

- **Interactive 3D robot** on the landing page follows your cursor, walks to the module you pick, then glides to the corner and becomes the site assistant on scroll.
- **Site assistant chat** answers questions about the website and reads out demo values for any Kolkata area. It is rule-based, not an AI model, and says so.
- **Kolkata map** with a Traffic / Air / Noise / Green layer switch, a legend that follows the layer, and a location list that keeps working if map tiles fail.
- **Honest data**: every analytics page is labeled `Demo data · Simulated`, forecasts are dashed, missing readings are explicit gaps, never zero.
- **Light and dark** themes, a responsive layout from phone to desktop, and reduced-motion support.
- **Backend-ready**: pages talk to a small async provider, so a real API can replace the demo data without touching the UI.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build to dist/
npm run preview    # serve the production build
```

Node 20+. Map tiles come from OpenStreetMap, so the map panels need internet access.

## Deploy to Vercel

Live at **https://urbanmind-ai-kdkj.vercel.app**. To deploy your own copy:

1. Push this repo to GitHub.
2. In Vercel choose **Add New → Project** and import the repo.
3. Keep the defaults: framework **Vite**, build command `npm run build`, output directory `dist`.

`vercel.json` rewrites page paths to `index.html` (so `/dashboard/air` works after a refresh), routes `/api/auth/*` to one function, and sets basic security headers.

## Scope

UrbanMind AI is focused on Kolkata. Traffic, noise and green space are simulated demo data. **Air Quality has a real
backend**: live CPCB PM2.5/PM10 readings for six Kolkata stations (clearly tagged "Live · CPCB"), stored in Postgres so the
chart shows real history; the other Air stations are tagged "Simulated". Overall AQI is withheld until the feed's semantics are verified (see `docs/aqi.md`); live values are shown as source observations, unit unverified.
rather than estimated. Login (email + Google) is available from the profile button. Timestamps are shown in Asia/Kolkata (IST).
The simulated demo dataset's latest "observed" timestamp is 27 Nov 2026 22:00 IST; the 6 hours after it are a simulated forecast.

## Backend and login (summary)

- Air data: `server/air.ts` (CPCB feed), `server/store.ts` + `db/migrations/` (Postgres), `/api/air`, `/api/air/history`, `/api/ingest`. Setup, scheduling and limits: [docs/air-backend.md](docs/air-backend.md).
- Chatbot: answers data questions from the backend via `POST /api/chat` (verified CPCB air data, stored history; other modules clearly labelled as illustrative). See [docs/chatbot.md](docs/chatbot.md).
- Login: Better Auth on the same database, `/api/auth/*`. Email codes (verify address, forgot password) need SMTP; Google needs OAuth keys. Setup: [docs/auth.md](docs/auth.md).
- Environment variable names: `.env.example`. Real values live only in `.env.local` (git-ignored) and Vercel.
- Checks: `npm run test:air`, `npm run test:auth`, `npm run test:chat`, `npm run test:aqi`, `npm run typecheck:all`, `npm run build`.
- Note: data.gov.in refuses connections from cloud servers, so hourly ingestion runs from a local machine (`npm run ingest`); see the air docs.

## Routes

| Route | Page |
|---|---|
| `/` | Landing: hero robot, modules, Kolkata sites, footer, assistant |
| `/dashboard` | Overview: Kolkata map with layer switch, location list, selected-area summary |
| `/dashboard/traffic` | Corridors, congestion index, hourly trend |
| `/dashboard/air` | Stations, AQI, PM₂.₅ / PM₁₀, observed and simulated forecast |
| `/dashboard/noise` | Areas, dB(A), day vs evening Leq, illustrative prediction |
| `/dashboard/green` | Areas, coverage, monthly NDVI, overlay or coverage layer |

The selected area persists for the session (`sessionStorage`). Unknown dashboard URLs redirect to `/dashboard`.

## Project structure

```text
src/
├─ data/fixtures.ts          typed fixtures: 10 Kolkata areas and their corridors, stations, sites
├─ services/
│  ├─ types.ts               API contract (UrbanMindApi) and response types
│  ├─ demoProvider.ts        deterministic async demo implementation
│  └─ api.ts                 the single swap point pages import from
├─ lib/                      scales (AQI, congestion, noise, NDVI), IST time, chart helpers, chatbot, robotBus
├─ pages/                    Overview, Traffic, Air, Noise, Green, Landing
├─ components/
│  ├─ landing/               hero, disciplines, landmarks, footer, chat assistant
│  ├─ dashboard/             layout, PointMap, shared UI
│  └─ ui/                    robot scene, glow button, soft aurora, wordmark footer, chat bubble
reference/                   original Stitch export and AUDIT.md
```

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
`kind: 'forecast'`. The Air page already merges real stations from `/api/air` and `/api/air/history` on top of this demo provider; the other modules are still demo-only.

## Notes

- There is no lint script in `package.json`; `npm run build` runs `tsc -b` (strict, no unused locals) and `vite build`.
- Map tiles come from OpenStreetMap and need internet access. If tiles fail, a notice appears, markers still render and the location lists still work. Attribution stays visible.
- Landing copy still contains illustrative marketing figures (for example the Kolkata site cards); they are tagged as demo scenarios.

## Credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- Kolkata photographs are from Wikimedia Commons under CC BY and CC BY-SA licences. Authors and licences are listed in `src/data/photoCredits.ts`.
- Aurora background from [React Bits](https://reactbits.dev); glow button by Louis Studios.

---

<div align="center">

Built for Kolkata. All figures are simulated demo data.

</div>
