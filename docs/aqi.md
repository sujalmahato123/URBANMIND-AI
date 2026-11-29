# AQI: what is verified, what is not

## Status (read this first)

| Item | State |
|---|---|
| Official CPCB AQI published in the data.gov.in feed | **No.** The feed publishes per-pollutant min/max/avg only. |
| UrbanMind-calculated AQI | **Withheld** (`FEED_SEMANTICS_VERIFIED = false` in `server/aqi.ts`). |
| Pollutant values shown | **Source observations as published**, unit unverified, not labelled µg/m³. |
| Stored data | Labelled stored/stale; never presented as live. |

## Why the AQI is withheld

The feed (`api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`, title "Real time Air Quality Index from various locations") documents only field names (`pollutant_min`, `pollutant_max`, `pollutant_avg`). It does **not** state:

1. whether `avg_value` is a concentration or a per-pollutant sub-index,
2. its unit,
3. its averaging window or how many valid measurements sit behind it.

Evidence that the question is real, not pedantic (66 stored PM2.5/PM10 pairs):

- Read as concentrations, PM2.5 > PM10 in 17 % of pairs (physically implausible; ratio up to 1.23).
- Read as sub-indices and inverted with the CPCB breakpoints, there are 0 % violations and a PM2.5/PM10 ratio of 0.21-0.69.
- CO feed values of 18-59 are implausible as mg/m³ or µg/m³ but plausible as sub-indices.
- The two readings give very different AQIs for the same station (for Victoria about 173 vs about 82), so no single value is defensible.

Repeated hourly snapshots (min constant for hours, max stepping down) show the feed repeats a rolling aggregate. That is **not** evidence of 16 or 24 hours of valid underlying measurements, and nothing in the code relies on it.

The AQI is shown again only when CPCB/NIC confirms the semantics in writing and `FEED_SEMANTICS_VERIFIED` is set to `true` (the engine, eligibility rules and tests are already in place).

## Method (engine, used once semantics are verified)

Indian National AQI per the Government of India's IES Arthapedia page (https://ies.gov.in/arthapedia/concept/national-air-quality-index): sub-index by linear interpolation inside the breakpoint band, overall AQI = highest sub-index, at least 3 valid pollutants including PM2.5 or PM10, categories 0-50 Good ... 401-500 Severe, rounding half up, values above the last breakpoint capped at 500 and flagged. PM2.5, PM10, NO2, SO2, NH3, Pb use 24-hour averages; O3 and CO use 8-hour averages and are excluded because the feed cannot supply them. A pollutant whose timestamp is more than 1 hour older than the station's latest update is excluded.

The CPCB PDF (`cpcb.nic.in/displaypdf.php?id=...QUlfTkFNUF9SZXBfU2VwdGVtYmVyMjAxNg...`) could not be read: the server's certificate chain ends in an eMudhra root that this machine does not trust, and verification was not bypassed. The breakpoint table is therefore cross-checked against the IES page only, not against the CPCB primary document. This must be closed before the AQI is enabled.

## Connectivity (observed vs. unconfirmed)

`api.data.gov.in` resolves to one IPv4 address (164.100.61.198, NIC), no IPv6.

- Observed: from a home Airtel connection the host answers (HTTP 404/405 for `/`, API responds).
- Observed: fetches from Vercel functions and GitHub Actions failed with `ECONNREFUSED` at the application level.
- Not confirmed: that this is an intentional block (by NIC or the ISP). The cause could be an IP allow/deny rule, rate limiting, or something else. `/api/diag` (token-protected) records DNS, TCP and HTTP results from Vercel so the failing layer can be measured once deployed.

Production consequence: the live feed may be unreachable from Vercel, so the site serves the latest stored copy (clearly labelled) which is filled by an ingestion job on the owner's machine.

## `/api/diag`

Requires `Authorization: Bearer $CRON_SECRET` (constant-time compare, fails closed with 503 if the secret is unset or shorter than 16 characters, 401 otherwise, `no-store`). Returns only host, time, Vercel region, egress IP, DNS answers, TCP 443 result per address and the HTTP status of an unauthenticated GET. No environment values, keys or connection strings. Covered by `npm run test:diag`.
