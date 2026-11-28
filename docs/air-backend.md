# Air Quality backend

Real CPCB readings for Kolkata (data.gov.in resource `3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`), stored in Postgres so the Air page can show real history. Simulated demo values are never written to the database; stations marked "Simulated" in the UI are fixtures.

## Environment variables (names only; see `.env.example`)
| Name | Where | Purpose |
|---|---|---|
| `DATA_GOV_IN_API_KEY` | `.env.local`, Vercel | data.gov.in key (`DATA_GOV_IN_API` is also accepted) |
| `DATABASE_URL` | `.env.local`, Vercel | Postgres connection string (use the provider's pooled URL) |
| `CRON_SECRET` | `.env.local`, Vercel, GitHub secret | Guards `/api/ingest`. If unset, ingestion is disabled (503) |
| `PGLITE_DIR` | local only | On-disk PGlite database for development (ignored on Vercel) |

## Database
Neon (free tier) or Supabase work; any Postgres does. Create the database in their dashboard, copy the pooled connection string into `DATABASE_URL`, then:
```bash
npm run db:migrate        # applies db/migrations/*.sql, tracked in schema_migrations
```
Table `air_observations`: `id, station_id, station_name, city, latitude, longitude, pollutant, value, min_value, max_value, unit, source, observed_at (upstream time), collected_at`. `UNIQUE (station_id, pollutant, observed_at)` makes ingestion idempotent; index on `(station_id, observed_at DESC)` serves window queries. Only `PM2.5` and `PM10` are stored (µg/m³; the feed does not state units, CPCB publishes PM in µg/m³).

## Endpoints
| Endpoint | Auth | Description |
|---|---|---|
| `GET /api/air` | none | Latest real PM2.5/PM10 per Kolkata station, live from the feed. `aqi` is always `null` |
| `GET /api/air/history?station=<id>&hours=12\|24\|48` | none | Stored real observations only (gaps stay gaps), plus `naqi` and `forecast` availability flags |
| `GET /api/ingest` | `Authorization: Bearer $CRON_SECRET` | Fetch the feed, validate, insert new rows, report `{fetched, inserted, duplicates, skippedInvalid}` |

Station ids are `cpcb-<slug of CPCB station name>`, e.g. `cpcb-ballygunge-kolkata-wbpcb`. Stations are discovered from the feed on every request; coordinates outside the Kolkata region are stored as NULL.

## Scheduling
The feed updates hourly. Vercel Cron on the **Hobby plan runs at most once per day**; hourly needs Pro ([docs](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)). No cron is configured in `vercel.json`, so nothing runs silently at a lower frequency. Free hourly alternative: a GitHub Actions schedule calling the endpoint:
```yaml
# .github/workflows/ingest.yml
on: { schedule: [{ cron: '7 * * * *' }], workflow_dispatch: {} }
jobs:
  ingest:
    runs-on: ubuntu-latest
    steps:
      - run: curl -fsS -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" https://urbanmind-ai-kdkj.vercel.app/api/ingest
```
(add `CRON_SECRET` as a repository secret with the same value as in Vercel). On Pro, add `"crons": [{ "path": "/api/ingest", "schedule": "7 * * * *" }]` to `vercel.json`; Vercel sends the secret automatically.

## AQI and forecasting
- Overall NAQI is **unavailable** by design (`server/readiness.ts`): it needs the official pollutant set and averaging rules, and only PM is collected. A PM sub-index is not labelled as AQI.
- Forecasting is a readiness flag only. After 336 hourly observations (a project threshold) a model can be trained with chronological validation against a persistence baseline; until then the UI says forecasting is unavailable.

## Tests
`npm run test:air` runs migrations, idempotent ingestion, window filters, validation, auth and error sanitising against a throwaway PGlite database, plus a real-feed ingest when the key is in `.env.local`.
