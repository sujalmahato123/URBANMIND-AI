export type ChatModule = 'air' | 'traffic' | 'noise' | 'green'
export type Freshness = 'fresh' | 'delayed' | 'stale' | 'unknown'
/** available = verified data; partial = some fields missing; simulated_only = only the console's illustrative values exist; unavailable = nothing. */
export type Availability = 'available' | 'partial' | 'simulated_only' | 'unavailable'
export type DataKind = 'observed' | 'forecast' | 'simulated'

export interface ToolReading {
  metric: string
  value: number | string | null
  unit: string
}

/** Every backend tool answers in this shape. The reply text is rendered from it, never from model memory. */
export interface ToolResult {
  tool: string
  ok: boolean
  module: ChatModule
  /** What the user asked for and how it was resolved (never silently substituted). */
  location: { query: string | null; resolved: string | null; matched: boolean }
  station: string | null
  readings: ToolReading[]
  source: string
  /** ISO-8601 with +05:30 offset. */
  observedAt: string | null
  retrievedAt: string
  freshness: Freshness
  availability: Availability
  dataKind: DataKind
  /** True only for data that came from a real measurement source we have actually tested. */
  verified: boolean
  notes: string[]
  /** Free-form structured extras (history stats, ranked stations, nearby station, ...). */
  extra?: Record<string, unknown>
  error?: string
}

export interface ChatReply {
  text: string
  links?: { label: string; to: string }[]
}
export interface ChatOutcome {
  handled: boolean
  reply?: ChatReply
  /** For tests and logs: which tools ran. */
  tools?: string[]
  results?: ToolResult[]
}
