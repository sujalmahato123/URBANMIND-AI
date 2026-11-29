-- Store every pollutant in the CPCB feed (PM2.5, PM10, NO2, SO2, CO, O3, NH3; Pb when present).
-- The feed's value is an aggregate over a rolling window (min/max persist for many hours), not an instantaneous reading.
ALTER TABLE air_observations ADD COLUMN IF NOT EXISTS averaging_basis TEXT NOT NULL DEFAULT 'feed-rolling-window';
CREATE INDEX IF NOT EXISTS air_observations_pollutant_time_idx ON air_observations (station_id, pollutant, observed_at DESC);
