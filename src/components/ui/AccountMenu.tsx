import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { authClient, type AuthConfig } from '../../lib/auth-client'
import { Icon } from './Icon'

type Mode = 'signin' | 'signup'

const field =
  'w-full h-10 rounded-lg px-3 bg-surface-container-lowest border border-outline-variant text-on-surface font-body-sm text-body-sm placeholder:text-outline focus:outline-none focus:border-primary-container'

/** Profile button for the landing header: sign in / create account (email or Google), then a small account menu. */
export function AccountMenu() {
  const { data: session, isPending } = authClient.useSession()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('signin')
  const [cfg, setCfg] = useState<AuthConfig | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/auth/config')
      .then((r) => r.json() as Promise<AuthConfig>)
      .then(setCfg)
      .catch(() => setCfg({ configured: false, google: false }))
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = mode === 'signup' ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password }) : await authClient.signIn.email({ email: email.trim(), password })
    setBusy(false)
    if (res.error) {
      setError(res.error.status === 429 ? 'Too many attempts. Please wait a minute and try again.' : res.error.message || 'Something went wrong. Please try again.')
      return
    }
    setPassword('')
    setOpen(false)
  }

  async function google() {
    setBusy(true)
    setError(null)
    const res = await authClient.signIn.social({ provider: 'google', callbackURL: window.location.href })
    if (res?.error) {
      setBusy(false)
      setError(res.error.message || 'Google sign-in failed.')
    }
  }

  const initial = (session?.user.name || session?.user.email || '?').trim().charAt(0).toUpperCase()

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={session ? 'Account menu' : 'Sign in'}
        aria-expanded={open}
        className="w-8 h-8 rounded-full bg-primary flex items-center justify-center overflow-hidden"
      >
        {session ? (
          session.user.image ? (
            <img src={session.user.image} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <span className="font-label-code text-label-code font-semibold text-on-primary">{initial}</span>
          )
        ) : (
          <Icon name="person" size={18} className="text-on-primary" />
        )}
      </button>

      {open && (
        <div role="dialog" aria-label={session ? 'Account' : 'Sign in'} className="absolute right-0 top-11 w-[19rem] max-w-[calc(100vw-2rem)] rounded-xl bg-surface-container-low border border-outline-variant p-space-md shadow-xl">
          {isPending ? (
            <p className="font-body-sm text-body-sm text-on-surface-variant">Loading…</p>
          ) : session ? (
            <div className="flex flex-col gap-space-sm">
              <div>
                <p className="font-body-md text-body-md text-on-surface font-semibold truncate">{session.user.name}</p>
                <p className="font-body-sm text-body-sm text-on-surface-variant truncate">{session.user.email}</p>
              </div>
              <Link to="/dashboard" onClick={() => setOpen(false)} className="h-10 rounded-full inline-flex items-center justify-center bg-primary-container text-on-primary-container font-label-code text-label-code uppercase font-semibold">
                Open console
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await authClient.signOut()
                  setOpen(false)
                }}
                className="h-10 rounded-full border border-outline-variant text-on-surface font-label-code text-label-code uppercase"
              >
                Sign out
              </button>
            </div>
          ) : cfg && !cfg.configured ? (
            <p className="font-body-sm text-body-sm text-on-surface-variant">Sign-in is not available on this server yet.</p>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-space-sm">
              <p className="font-label-code text-label-code uppercase text-on-surface">{mode === 'signin' ? 'Sign in' : 'Create account'}</p>
              {cfg?.google && (
                <>
                  <button type="button" onClick={google} disabled={busy} className="h-10 rounded-full border border-outline-variant text-on-surface font-label-code text-label-code uppercase disabled:opacity-60">
                    Continue with Google
                  </button>
                  <p className="text-center font-label-badge text-label-badge text-outline uppercase">or</p>
                </>
              )}
              {mode === 'signup' && <input className={field} type="text" autoComplete="name" required maxLength={80} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />}
              <input className={field} type="email" autoComplete="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <input
                className={field}
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={8}
                maxLength={128}
                placeholder={mode === 'signup' ? 'Password (8+ characters)' : 'Password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {error && (
                <p role="alert" className="font-body-sm text-body-sm text-error">
                  {error}
                </p>
              )}
              <button type="submit" disabled={busy} className="h-10 rounded-full bg-primary-container text-on-primary-container font-label-code text-label-code uppercase font-semibold disabled:opacity-60">
                {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin')
                  setError(null)
                }}
                className="font-body-sm text-body-sm text-on-surface-variant underline"
              >
                {mode === 'signin' ? 'New here? Create an account' : 'Have an account? Sign in'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
