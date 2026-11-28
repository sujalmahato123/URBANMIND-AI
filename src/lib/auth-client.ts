import { createAuthClient } from 'better-auth/react'

/** Same-origin client: talks to /api/auth/* (server/auth-handler.ts). */
export const authClient = createAuthClient()

export interface AuthConfig {
  configured: boolean
  google: boolean
}
