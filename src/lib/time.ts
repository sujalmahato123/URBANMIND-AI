const TZ = 'Asia/Kolkata'

const full = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
const axisDay = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
const axisHour = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false })
const dateOnly = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' })
const monthYear = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, month: 'short', year: '2-digit' })

const withSeconds = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
/** Current moment with seconds, e.g. "29 Nov 2026, 14:23:05 IST". */
export const fmtNowIST = (d: Date) => `${withSeconds.format(d)} IST`
/** "27 Nov 2026, 18:00 IST" */
export const fmtIST = (ts: string) => `${full.format(new Date(ts))} IST`
export const fmtDateIST = (ts: string) => dateOnly.format(new Date(ts))
export const fmtMonthIST = (ts: string) => monthYear.format(new Date(ts))
/** Axis label: time only for ≤24h windows, otherwise day + time. */
export const fmtAxis = (ts: string, longWindow: boolean) => (longWindow ? axisDay : axisHour).format(new Date(ts))
