-- Real CPCB observations only. Simulated/demo values must never be inserted here.
CREATE TABLE IF NOT EXISTS air_observations (
  id            BIGSERIAL PRIMARY KEY,
  station_id    TEXT             NOT NULL,
  station_name  TEXT             NOT NULL,
  city          TEXT             NOT NULL,
  latitude      DOUBLE PRECISION,
  longitude     DOUBLE PRECISION,
  pollutant     TEXT             NOT NULL,
  value         DOUBLE PRECISION NOT NULL CHECK (value >= 0),
  min_value     DOUBLE PRECISION,
  max_value     DOUBLE PRECISION,
  unit          TEXT             NOT NULL,
  source        TEXT             NOT NULL,
  observed_at   TIMESTAMPTZ      NOT NULL, -- upstream observation time
  collected_at  TIMESTAMPTZ      NOT NULL DEFAULT now(), -- when we stored it
  CONSTRAINT air_observations_unique UNIQUE (station_id, pollutant, observed_at)
);
-- Historical window queries: one station + pollutant(s), newest first.
CREATE INDEX IF NOT EXISTS air_observations_station_time_idx ON air_observations (station_id, observed_at DESC);
