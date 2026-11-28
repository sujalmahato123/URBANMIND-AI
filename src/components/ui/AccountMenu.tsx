import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { authClient, type AuthConfig } from '../../lib/auth-client'
import { Icon } from './Icon'

type View = 'signin' | 'signup' | 'verify' | 'forgot' | 'reset'

const input =
  'w-full h-11 rounded-lg px-3 bg-surface-container-lowest border border-outline-variant text-on-surface font-body-sm text-body-sm placeholder:text-outline transition-shadow focus:outline-none focus:border-[#22d3ee] focus:shadow-[0_0_0_4px_rgba(34,211,238,0.18)]'
const primaryBtn =
  'h-11 w-full rounded-full bg-[linear-gradient(120deg,#22d3ee,#0ea5e9_50%,#2563eb)] text-white font-label-code text-label-code uppercase font-semibold shadow-[0_12px_28px_-12px_rgba(34,211,238,0.75)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-12px_rgba(34,211,238,0.9)] active:translate-y-0 active:scale-[0.97] disabled:opacity-60 disabled:hover:translate-y-0'
const ghostBtn = 'h-11 w-full rounded-full border border-outline-variant text-on-surface font-label-code text-label-code uppercase transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface-container active:scale-[0.97] disabled:opacity-60'

const COOLDOWN = 60

function friendly(e: { status?: number; code?: string; message?: string } | null | undefined): string {
  if (!e) return ''
  if (e.status === 429) return 'Too many attempts. Please wait a minute and try again.'
  const code = e.code ?? ''
  if (code.includes('OTP_EXPIRED') || code.includes('INVALID_OTP')) return 'That code is incorrect or has expired.'
  if (code.includes('TOO_MANY_ATTEMPTS')) return 'Too many wrong codes. Request a new code.'
  if (code === 'INVALID_EMAIL_OR_PASSWORD') return 'Incorrect email or password.'
  if (code === 'USER_ALREADY_EXISTS' || code.startsWith('USER_ALREADY_EXISTS')) return 'An account with this email already exists. Try signing in.'
  if (code === 'PASSWORD_TOO_SHORT') return 'Password must be at least 8 characters.'
  return e.message || 'Something went wrong. Please try again.'
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-label-badge text-label-badge uppercase text-on-surface-variant">{label}</span>
      {children}
    </label>
  )
}

function PasswordInput({ value, onChange, autoComplete, placeholder }: { value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input className={`${input} pr-11`} type={show ? 'text' : 'password'} autoComplete={autoComplete} required minLength={8} maxLength={128} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-on-surface-variant">
        <Icon name={show ? 'visibility_off' : 'visibility'} size={18} />
      </button>
    </div>
  )
}

/** Profile button for the landing header. Signed out: a sign in / sign up dialog (email codes, Google). Signed in: a small account menu. */
export function AccountMenu() {
  const { data: session, isPending } = authClient.useSession()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<View>('signin')
  const [cfg, setCfg] = useState<AuthConfig | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)
  const [outBusy, setOutBusy] = useState(false)
  const [outError, setOutError] = useState<string | null>(null)
  const menu = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const dlg = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  // 3D card: tilts toward the pointer and a soft light follows the cursor (disabled for reduced motion).
  const reduce = useReducedMotion()
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [7, -7]), { stiffness: 120, damping: 18 })
  const ry = useSpring(useTransform(mx, [0, 1], [-9, 9]), { stiffness: 120, damping: 18 })
  const px = useMotionValue(-300)
  const py = useMotionValue(-300)
  const glow = useMotionTemplate`radial-gradient(280px circle at ${px}px ${py}px, rgba(34,211,238,0.14), transparent 70%)`
  const [pos, setPos] = useState<{ top: number; right: number }>({ top: 56, right: 16 })

  useEffect(() => {
    fetch('/api/auth/config')
      .then((r) => r.json() as Promise<AuthConfig>)
      .then(setCfg)
      .catch(() => setCfg({ configured: false, google: false, mail: false }))
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onDown = (e: MouseEvent) => session && !menu.current?.contains(e.target as Node) && !panel.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    const prev = document.body.style.overflow
    if (!session) document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      document.body.style.overflow = prev
    }
  }, [open, session])

  // Keyboard users: focus the first field when the dialog (or a new step) appears, and give focus back to the profile button on close.
  useEffect(() => {
    if (!open || session) return
    const t = setTimeout(() => dlg.current?.querySelector<HTMLElement>('input, button[type=submit]')?.focus(), 60)
    return () => clearTimeout(t)
  }, [open, session, view])
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open) trigger.current?.focus()
    wasOpen.current = open
  }, [open])

  const trapTab = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !dlg.current) return
    const items = [...dlg.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null)
    if (!items.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const go = (v: View, keepNotice = false) => {
    setView(v)
    setError(null)
    if (!keepNotice) setNotice(null)
    setCode('')
  }
  const close = () => {
    setOpen(false)
    setView('signin')
    setPassword('')
    setConfirm('')
    setCode('')
    setError(null)
    setNotice(null)
  }

  async function sendCode(type: 'email-verification' | 'forget-password') {
    const r = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type })
    if (!r.error) setCooldown(COOLDOWN)
    return r
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch {
      setError('Network error. Please check your connection and try again.')
    }
    setBusy(false)
  }

  const onSignIn = (e: React.FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const r = await authClient.signIn.email({ email: email.trim(), password })
      if (r.error) {
        if (r.error.status === 403) {
          // Account exists but the address is not verified yet: send a fresh code and continue there.
          await sendCode('email-verification')
          setNotice('Please verify your email first. We sent you a code.')
          go('verify', true)
          return
        }
        setError(friendly(r.error))
        return
      }
      close()
    })
  }

  const onSignUp = (e: React.FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const r = await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
      if (r.error) return setError(friendly(r.error))
      if (cfg?.mail) {
        setCooldown(COOLDOWN)
        setNotice(`We sent a 6-digit code to ${email.trim()}.`)
        go('verify', true)
      } else close()
    })
  }

  const onVerify = (e: React.FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const r = await authClient.emailOtp.verifyEmail({ email: email.trim(), otp: code.trim() })
      if (r.error) return setError(friendly(r.error))
      close()
    })
  }

  const onForgot = (e: React.FormEvent) => {
    e.preventDefault()
    if (!cfg?.mail) return setError('Password reset by email is not enabled on this site yet. Please contact the site owner.')
    void run(async () => {
      const r = await sendCode('forget-password')
      if (r.error) return setError(friendly(r.error))
      // Same message whether or not the account exists, so addresses cannot be probed.
      setNotice(`If an account exists for ${email.trim()}, we sent a 6-digit code.`)
      go('reset', true)
    })
  }

  const onReset = (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) return setError('Passwords do not match.')
    void run(async () => {
      const r = await authClient.emailOtp.resetPassword({ email: email.trim(), otp: code.trim(), password })
      if (r.error) return setError(friendly(r.error))
      setPassword('')
      setConfirm('')
      setNotice('Password updated. Sign in with your new password.')
      go('signin', true)
    })
  }

  async function resend() {
    await run(async () => {
      const r = await sendCode(view === 'reset' ? 'forget-password' : 'email-verification')
      if (r.error) return setError(friendly(r.error))
      setNotice('A new code is on its way.')
    })
  }

  async function signOut() {
    setOutBusy(true)
    setOutError(null)
    try {
      const r = await authClient.signOut()
      if (r.error) throw new Error(r.error.message)
      // Reload so every part of the page drops the old session, whatever state the client cache was in.
      window.location.reload()
    } catch {
      setOutBusy(false)
      setOutError('Could not sign out. Please check your connection and try again.')
    }
  }

  async function google() {
    setBusy(true)
    setError(null)
    const r = await authClient.signIn.social({ provider: 'google', callbackURL: window.location.href })
    if (r?.error) {
      setBusy(false)
      setError(friendly(r.error))
    }
  }

  const initial = (session?.user.name || session?.user.email || '?').trim().charAt(0).toUpperCase()
  const tab = view === 'signup' ? 'signup' : 'signin'
  const showTabs = view === 'signin' || view === 'signup'

  return (
    <div ref={menu} className="relative">
      <button
        ref={trigger}
        type="button"
        onClick={() => {
          if (open) return close()
          const r = menu.current?.getBoundingClientRect()
          if (r) setPos({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) })
          setOpen(true)
        }}
        aria-label={session ? 'Account menu' : 'Sign in'}
        aria-haspopup="dialog"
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

      {open &&
        session &&
        // Portal + fixed position: the header is only 80px tall and the page content below it would otherwise cover (and block clicks on) the lower part of the menu.
        createPortal(
          <div ref={panel} role="dialog" aria-label="Account" style={{ top: pos.top, right: pos.right }} className="fixed z-[70] w-[19rem] max-w-[calc(100vw-1rem)] rounded-xl bg-surface-container-low border border-outline-variant p-space-md shadow-xl flex flex-col gap-space-sm">
          <div>
            <p className="font-body-md text-body-md text-on-surface font-semibold truncate">{session.user.name}</p>
            <p className="font-body-sm text-body-sm text-on-surface-variant truncate">{session.user.email}</p>
          </div>
          <Link to="/dashboard" onClick={close} className="h-10 rounded-full inline-flex items-center justify-center bg-[linear-gradient(120deg,#22d3ee,#0ea5e9_50%,#2563eb)] text-white font-label-code text-label-code uppercase font-semibold">
            Open console
          </Link>
          {outError && (
            <p role="alert" className="font-body-sm text-body-sm text-error">
              {outError}
            </p>
          )}
          <button type="button" onClick={signOut} disabled={outBusy} className="h-10 rounded-full border border-outline-variant text-on-surface font-label-code text-label-code uppercase disabled:opacity-60">
            {outBusy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      ,
          document.body,
        )}

      {open &&
        !session &&
        // Portal: the header has a transform/backdrop-filter, which would otherwise trap a `fixed` overlay inside the header bar.
        createPortal(
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/60 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div className="flex min-h-full items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && close()}>
            <div className="relative w-full max-w-md" style={{ perspective: 900 }}>
              {/* pop-in: the whole card springs up out of the page with a little overshoot */}
              <motion.div
                className="relative"
                style={{ transformStyle: 'preserve-3d' }}
                initial={{ opacity: 0, y: reduce ? 0 : 80, scale: reduce ? 1 : 0.74, rotateX: reduce ? 0 : 30 }}
                animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
                transition={{ type: 'spring', stiffness: 170, damping: 12, mass: 0.9 }}
              >
              <motion.div
                aria-hidden
                style={{ transform: 'translateZ(-90px) scale(1.12)' }}
                className="pointer-events-none absolute -inset-4 rounded-[2.2rem] bg-[conic-gradient(from_20deg,#22d3ee,#2563eb,#6366f1,#22d3ee)] blur-2xl"
                animate={reduce ? { opacity: 0.22 } : { opacity: [0.16, 0.4, 0.16] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              />
              {/* soft floor shadow that makes the card look like it is floating above the page */}
              <div aria-hidden style={{ transform: 'translateZ(-60px)' }} className="pointer-events-none absolute left-6 right-6 -bottom-9 h-8 rounded-[50%] bg-black/70 blur-xl" />
              <motion.div
                ref={dlg}
                onKeyDown={trapTab}
                role="dialog"
                aria-modal="true"
                aria-label="Sign in or create an account"
                onPointerMove={(e) => {
                  const bx = e.currentTarget.getBoundingClientRect()
                  mx.set((e.clientX - bx.left) / bx.width)
                  my.set((e.clientY - bx.top) / bx.height)
                  px.set(e.clientX - bx.left)
                  py.set(e.clientY - bx.top)
                }}
                onPointerLeave={() => {
                  mx.set(0.5)
                  my.set(0.5)
                }}
                style={{ rotateX: reduce ? 0 : rx, rotateY: reduce ? 0 : ry, transformStyle: 'preserve-3d' }}
                className="relative rounded-2xl bg-surface-container-low border border-[#22d3ee]/30 p-space-lg shadow-[0_60px_90px_-40px_rgba(34,211,238,0.4),0_40px_70px_-35px_rgba(0,0,0,0.95)]"
              >
                {!reduce && <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl" style={{ background: glow }} />}
                <button type="button" onClick={close} aria-label="Close" style={{ transform: 'translateZ(50px)' }} className="absolute right-3 top-3 w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container">
                  <Icon name="close" size={20} />
                </button>
                <p style={{ transform: 'translateZ(40px)' }} className="relative font-label-code text-label-code uppercase tracking-wider text-primary font-bold mb-space-md">
                  URBANMIND <span className="text-[#22d3ee]">AI</span>
                </p>

                <div className="relative" style={{ transform: 'translateZ(24px)' }}>
            {isPending || !cfg ? (
              <p className="font-body-sm text-body-sm text-on-surface-variant">Loading…</p>
            ) : !cfg.configured ? (
              <p className="font-body-md text-body-md text-on-surface-variant">Sign-in is not available on this server yet.</p>
            ) : (
              <>
                {showTabs && (
                  <>
                    <h2 className="font-headline-sm text-headline-sm text-on-surface mb-1">{tab === 'signin' ? 'Welcome back' : 'Create your account'}</h2>
                    <p className="font-body-sm text-body-sm text-on-surface-variant mb-space-md">{tab === 'signin' ? 'Sign in to continue to the console.' : 'Join UrbanMind AI to save your view of Kolkata.'}</p>
                    <div role="tablist" aria-label="Sign in or sign up" className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-container-lowest border border-outline-variant mb-space-md">
                      {(['signin', 'signup'] as const).map((t) => (
                        <button
                          key={t}
                          role="tab"
                          type="button"
                          aria-selected={tab === t}
                          onClick={() => go(t)}
                          className={`relative h-9 rounded-full font-label-code text-label-code uppercase transition-colors ${tab === t ? 'text-white font-semibold' : 'text-on-surface-variant'}`}
                        >
                          {tab === t && <motion.span layoutId="auth-tab" className="absolute inset-0 rounded-full bg-[linear-gradient(120deg,#22d3ee,#0ea5e9_50%,#2563eb)] shadow-[0_8px_20px_-10px_rgba(34,211,238,0.8)]" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }} />}
                          <span className="relative">{t === 'signin' ? 'Sign in' : 'Sign up'}</span>
                        </button>
                      ))}
                    </div>
                    {cfg.google && (
                      <>
                        <button type="button" onClick={google} disabled={busy} className={`${ghostBtn} inline-flex items-center justify-center gap-2`}>
                          <GoogleLogo /> Continue with Google
                        </button>
                        <div className="flex items-center gap-3 my-space-md">
                          <span className="h-px flex-1 bg-outline-variant" />
                          <span className="font-label-badge text-label-badge uppercase text-outline">or with email</span>
                          <span className="h-px flex-1 bg-outline-variant" />
                        </div>
                      </>
                    )}
                  </>
                )}

                {notice && (
                  <p role="status" className="mb-space-sm rounded-lg bg-[#22d3ee]/10 border border-[#22d3ee]/30 text-on-surface font-body-sm text-body-sm px-3 py-2">
                    {notice}
                  </p>
                )}

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={view} initial={{ opacity: 0, x: reduce ? 0 : 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduce ? 0 : -18 }} transition={{ duration: 0.16 }}>
                {view === 'signin' && (
                  <form onSubmit={onSignIn} className="flex flex-col gap-space-sm">
                    <Field label="Email">
                      <input className={input} type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                    </Field>
                    <Field label="Password">
                      <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" placeholder="Your password" />
                    </Field>
                    <button type="button" onClick={() => go('forgot')} className="self-end font-body-sm text-body-sm text-on-surface-variant underline">
                      Forgot password?
                    </button>
                    {error && <p role="alert" className="font-body-sm text-body-sm text-error">{error}</p>}
                    <button type="submit" disabled={busy} className={primaryBtn}>{busy ? 'Please wait…' : 'Sign in'}</button>
                  </form>
                )}

                {view === 'signup' && (
                  <form onSubmit={onSignUp} className="flex flex-col gap-space-sm">
                    <Field label="Full name">
                      <input className={input} type="text" autoComplete="name" required maxLength={80} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
                    </Field>
                    <Field label="Email">
                      <input className={input} type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                    </Field>
                    <Field label="Password">
                      <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" placeholder="At least 8 characters" />
                    </Field>
                    {error && <p role="alert" className="font-body-sm text-body-sm text-error">{error}</p>}
                    <button type="submit" disabled={busy} className={primaryBtn}>{busy ? 'Please wait…' : 'Create account'}</button>
                    {cfg.mail && <p className="font-body-sm text-body-sm text-on-surface-variant text-center">We will email you a 6-digit code to verify your address.</p>}
                  </form>
                )}

                {view === 'verify' && (
                  <form onSubmit={onVerify} className="flex flex-col gap-space-sm">
                    <h2 className="font-headline-sm text-headline-sm text-on-surface">Verify your email</h2>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">Enter the 6-digit code sent to {email.trim() || 'your email'}.</p>
                    <Field label="Verification code">
                      <input className={`${input} tracking-[0.5em] text-center text-lg`} inputMode="numeric" autoComplete="one-time-code" required pattern="\d{6}" maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                    </Field>
                    {error && <p role="alert" className="font-body-sm text-body-sm text-error">{error}</p>}
                    <button type="submit" disabled={busy || code.length !== 6} className={primaryBtn}>{busy ? 'Please wait…' : 'Verify and continue'}</button>
                    <button type="button" onClick={resend} disabled={busy || cooldown > 0} className="font-body-sm text-body-sm text-on-surface-variant underline disabled:no-underline disabled:opacity-60">
                      {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                    </button>
                    <button type="button" onClick={() => go('signin')} className="font-body-sm text-body-sm text-on-surface-variant underline">Back to sign in</button>
                  </form>
                )}

                {view === 'forgot' && (
                  <form onSubmit={onForgot} className="flex flex-col gap-space-sm">
                    <h2 className="font-headline-sm text-headline-sm text-on-surface">Reset your password</h2>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">Enter your email and we will send you a 6-digit code.</p>
                    <Field label="Email">
                      <input className={input} type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                    </Field>
                    {error && <p role="alert" className="font-body-sm text-body-sm text-error">{error}</p>}
                    <button type="submit" disabled={busy} className={primaryBtn}>{busy ? 'Please wait…' : 'Send code'}</button>
                    <button type="button" onClick={() => go('signin')} className="font-body-sm text-body-sm text-on-surface-variant underline">Back to sign in</button>
                  </form>
                )}

                {view === 'reset' && (
                  <form onSubmit={onReset} className="flex flex-col gap-space-sm">
                    <h2 className="font-headline-sm text-headline-sm text-on-surface">Choose a new password</h2>
                    <Field label="6-digit code">
                      <input className={`${input} tracking-[0.5em] text-center text-lg`} inputMode="numeric" autoComplete="one-time-code" required pattern="\d{6}" maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                    </Field>
                    <Field label="New password">
                      <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" placeholder="At least 8 characters" />
                    </Field>
                    <Field label="Confirm new password">
                      <PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" placeholder="Repeat the password" />
                    </Field>
                    {error && <p role="alert" className="font-body-sm text-body-sm text-error">{error}</p>}
                    <button type="submit" disabled={busy || code.length !== 6} className={primaryBtn}>{busy ? 'Please wait…' : 'Update password'}</button>
                    <button type="button" onClick={resend} disabled={busy || cooldown > 0} className="font-body-sm text-body-sm text-on-surface-variant underline disabled:no-underline disabled:opacity-60">
                      {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                    </button>
                    <button type="button" onClick={() => go('signin')} className="font-body-sm text-body-sm text-on-surface-variant underline">Back to sign in</button>
                  </form>
                )}
                  </motion.div>
                </AnimatePresence>
              </>
            )}
                </div>
              </motion.div>
              </motion.div>
            </div>
          </div>
        </div>
      ,
          document.body,
        )}
    </div>
  )
}
