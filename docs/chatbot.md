# Data-grounded chatbot

The assistant answers data questions from the backend, never from memory. There is **no language model** in the loop (none was ever connected, and no paid service is used): a deterministic engine picks the intent, calls approved tools, and renders every number from the tool result. `SYSTEM_RULES` in `server/chat/policy.ts` is the prompt to pass unchanged if an LLM layer is added later.

## Request flow
`ChatAssistant` (browser) → `POST /api/chat {message}` → `server/chat/handler.ts` (validation, rate limit, timeout) → `server/chat/engine.ts` (intent, location resolution) → `server/chat/tools.ts` (same services as the dashboard) → reply text + links. Messages that are not data questions return `handled:false` and the existing FAQ answers them. If `/api/chat` is unreachable, data questions get "I can't reach the data service" rather than a guess.

## Tools (all return the same structured `ToolResult`)
`get_air_quality`, `get_traffic_conditions`, `get_noise_levels`, `get_green_space_data`, `get_historical_data(module, location, hours)`, `get_available_locations(module)`. A result carries module, location (as asked and as resolved), station, readings with units, source, observation time, retrieval time, freshness (`fresh` ≤ 2 h, `delayed` ≤ 6 h, `stale` beyond, based on CPCB's hourly updates), availability, data kind (`observed` / `forecast` / `simulated`) and a `verified` flag.

## Data sources
| Module | Source | Status |
|---|---|---|
| Air | CPCB feed via `/api/air` code path, stored copy if the feed is unreachable; history from Neon (`air_observations`) | verified |
| Traffic, Noise, Green | only the console's illustrative model (same `demoProvider` as the dashboard) | `verified:false`, always labelled simulated, with the integration that is needed |

Overall AQI is currently **withheld**: the feed does not document whether its values are concentrations or sub-indices, their unit, or their averaging period (see `docs/aqi.md`). Replies say so, show the pollutant values as "feed value, unit unverified", and never rank by AQI or call anything an official AQI.

## Safeguards
Numbers come from results only (tests check this); no silent location substitution (a nearby station is offered, not used); forecasts are refused; external text (station names) is whitelisted and implausible values dropped; chat database access is `SELECT`-only with fixed parameterised queries (`readOnly()`); input ≤ 500 chars; 20 requests/min/IP per instance (also add a Vercel WAF rate-limit rule because serverless instances do not share memory); 60 s cache on the CPCB read; 25 s overall timeout.

## Tests
`npm run test:chat` (and `npm run test:aqi` for the AQI engine and the real feed): fixture cases (clearly TEST data) for accuracy, dashboard consistency, history windows, missing/stale/partial/failed data, unsupported places, cross-module questions, fabrication and injection attempts, read-only DB, endpoint validation and rate limiting; plus a section that talks to the real CPCB feed and Neon (read-only) when the keys are in `.env.local`.
