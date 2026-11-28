/**
 * Honest availability flags for derived products. Nothing here fabricates a value.
 *
 * NAQI: the CPCB index needs several pollutants (24-hour averages for most, 8-hour for CO/O3) and a minimum number of
 * valid hours. This backend stores only PM2.5 and PM10 and has no verified copy of the official rules/breakpoints in
 * the repo, so overall AQI (and PM sub-indices) are reported as unavailable instead of being estimated.
 */
export const NAQI_UNAVAILABLE = {
  available: false as const,
  reason: 'Overall NAQI is not derived: it requires the official CPCB pollutant set and averaging rules, and only PM2.5/PM10 are collected.',
}

/** Project choice (not a CPCB rule): two weeks of hourly data before a model is worth training and validating. */
export const FORECAST_MIN_HOURS = 14 * 24

export function forecastReadiness(observedHours: number) {
  return {
    available: false as const,
    state: observedHours >= FORECAST_MIN_HOURS ? ('ready-for-training' as const) : ('insufficient-history' as const),
    observedHours,
    requiredHours: FORECAST_MIN_HOURS,
    reason:
      observedHours >= FORECAST_MIN_HOURS
        ? 'Enough history to train and validate a model chronologically against a baseline. No model is trained or served yet.'
        : `Forecasting is not operational: ${observedHours} of ${FORECAST_MIN_HOURS} hourly observations collected so far.`,
  }
}
