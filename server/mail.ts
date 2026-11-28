import nodemailer from 'nodemailer'

type Env = Record<string, string | undefined>
export interface Mail {
  to: string
  subject: string
  text: string
  html: string
}

/** Tests replace this to capture outgoing mail instead of sending it. */
let override: ((m: Mail) => Promise<void>) | null = null
export const setMailer = (fn: ((m: Mail) => Promise<void>) | null) => {
  override = fn
}

/** Mail is available when SMTP credentials exist (or, in local dev only, when MAIL_DEV_LOG prints mail to the console). */
export const mailEnabled = (env: Env) => !!(env.SMTP_USER && env.SMTP_PASS) || (!!env.MAIL_DEV_LOG && !env.VERCEL)

export async function sendMail(env: Env, m: Mail): Promise<void> {
  if (override) return override(m)
  if (env.SMTP_USER && env.SMTP_PASS) {
    const port = Number(env.SMTP_PORT || 465)
    const transport = nodemailer.createTransport({ host: env.SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }, connectionTimeout: 10000, socketTimeout: 15000 })
    await transport.sendMail({ from: env.MAIL_FROM || `UrbanMind AI <${env.SMTP_USER}>`, to: m.to, subject: m.subject, text: m.text, html: m.html })
    return
  }
  if (env.MAIL_DEV_LOG && !env.VERCEL) {
    console.log(`[dev mail] to=${m.to} subject="${m.subject}"\n${m.text}`)
    return
  }
  throw new Error('Mail is not configured.')
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

/** Branded one-time-code email. The code is the only dynamic content. */
export function otpMail(to: string, otp: string, kind: 'email-verification' | 'forget-password' | 'sign-in' | 'change-email', minutes: number): Mail {
  const what = kind === 'forget-password' ? 'reset your password' : 'verify your email address'
  const subject = kind === 'forget-password' ? 'Your UrbanMind AI password reset code' : 'Your UrbanMind AI verification code'
  const text = `Use this code to ${what}: ${otp}\n\nIt expires in ${minutes} minutes. If you didn't request it, you can ignore this email.\n\nUrbanMind AI`
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:420px;margin:auto;padding:24px;background:#0d0e11;color:#e6e6e6;border-radius:12px">
<p style="letter-spacing:.12em;font-size:12px;color:#d1f031;margin:0 0 16px">URBANMIND AI</p>
<p style="margin:0 0 12px">Use this code to ${what}:</p>
<p style="font-size:34px;letter-spacing:.3em;font-weight:700;margin:12px 0;color:#d1f031">${esc(otp)}</p>
<p style="font-size:13px;color:#9a9a9a;margin:16px 0 0">It expires in ${minutes} minutes. If you didn't request it, you can ignore this email.</p></div>`
  return { to, subject, text, html }
}
