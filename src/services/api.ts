import { demoProvider } from './demoProvider'
import type { UrbanMindApi } from './types'

/**
 * Single entry point for data. Today it always returns the in-browser demo provider.
 * For a backend phase, implement `UrbanMindApi` over HTTP (see README "Backend integration")
 * and return it here, e.g. when `import.meta.env.VITE_API_BASE_URL` is set.
 * Pages only call `api.*` and never import fixtures or the demo provider directly.
 */
export const api: UrbanMindApi = demoProvider
export * from './types'
