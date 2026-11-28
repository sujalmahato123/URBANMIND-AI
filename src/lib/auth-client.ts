import { createAuthClient } from 'better-auth/react'
import { emailOTPClient } from 'better-auth/client/plugins'

/** Same-origin client: talks to /api/auth/* (server/auth-handler.ts). */
export const authClient = createAuthClient({ plugins: [emailOTPClient()] })

export interface AuthConfig {
  configured: boolean
  google: boolean
  /** Email codes (verify address, reset password) are available. */
  mail: boolean
}
