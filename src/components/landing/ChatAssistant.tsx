import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { answer, GREETING, looksLikeDataQuestion, SUGGESTIONS, type BotReply } from '../../lib/chatbot'
import { CHAT_OPEN_EVENT, robotBus } from '../../lib/robotBus'
import { ChatBubble, ChatBubbleAction, ChatBubbleActionWrapper, ChatBubbleAvatar, ChatBubbleMessage } from '../ui/chat-bubble'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { Icon } from '../ui/Icon'

const loadScene = () => import('../ui/robot-scene')
const RobotScene = lazy(loadScene)
const OPEN_EVENT = CHAT_OPEN_EVENT

interface Msg {
  id: number
  role: 'user' | 'bot'
  reply: BotReply
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * Floating site assistant. The robot slides in from the right edge once the visitor scrolls past the
 * big robot section; clicking it (or the big robot) opens a chat. Answers are rule-based, not an AI model.
 */
export function ChatAssistant() {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, role: 'bot', reply: GREETING }])
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const nextId = useRef(1)
  const timer = useRef<number | null>(null)
  const abort = useRef<AbortController | null>(null)

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [])

  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 150)
  }, [open])

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
  }, [msgs, typing, reduce])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); abort.current?.abort() }, [])

  /** Data questions go to the backend (/api/chat), which reads the same services as the dashboard. */
  async function reply(q: string): Promise<BotReply> {
    const ctl = new AbortController()
    abort.current = ctl
    const t = window.setTimeout(() => ctl.abort(), 28_000)
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: q }), signal: ctl.signal })
      const j = (await r.json().catch(() => null)) as { ok?: boolean; handled?: boolean; reply?: BotReply; error?: string } | null
      if (r.ok && j?.ok && j.handled && j.reply) return j.reply
      if (r.ok && j?.ok && !j.handled) return answer(q, null)
      if (r.status === 429) return { text: 'You are sending messages too quickly. Please wait a minute and try again.' }
    } catch {
      /* fall through to the unavailable message */
    } finally {
      window.clearTimeout(t)
    }
    // The data service did not answer: never fall back to guessed numbers.
    return looksLikeDataQuestion(q) ? { text: 'I can\'t reach the data service right now, so I can\'t give you a reading. Please try again in a moment.' } : answer(q, null)
  }

  const ask = (text: string) => {
    const q = text.trim()
    if (!q || typing) return
    setMsgs((m) => [...m, { id: nextId.current++, role: 'user', reply: { text: q } }])
    setDraft('')
    setTyping(true)
    void reply(q).then((r) => {
      setMsgs((m) => [...m, { id: nextId.current++, role: 'bot', reply: r }])
      setTyping(false)
    })
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="UrbanMind assistant"
            initial={reduce ? false : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.25 }}
            className="fixed z-[60] right-3 bottom-3 sm:right-5 sm:bottom-5 w-[calc(100vw-1.5rem)] sm:w-[380px] h-[min(560px,calc(100dvh-1.5rem))] flex flex-col rounded-xl bg-surface-container border border-outline-variant/50 shadow-2xl overflow-hidden"
          >
            <header className="flex items-center justify-between gap-3 px-4 py-3 bg-surface-container-high">
              <div className="min-w-0 flex items-center gap-3">
                <ChatBubbleAvatar fallback="AI" icon="smart_toy" className="h-10 w-10" />
                <div className="min-w-0">
                <p className="font-headline-sm text-body-lg uppercase text-primary font-bold leading-tight">UrbanMind Assistant</p>
                <p className="font-label-badge text-label-badge uppercase text-outline">Answers from backend data</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close chat" className="w-8 h-8 shrink-0 rounded-full bg-surface-container hover:bg-surface-bright flex items-center justify-center text-on-surface">
                <Icon name="close" size={18} />
              </button>
            </header>

            <div ref={log} role="log" aria-live="polite" className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {msgs.map((m) => {
                const sent = m.role === 'user'
                return (
                  <ChatBubble key={m.id} variant={sent ? 'sent' : 'received'} className="mb-0">
                    <ChatBubbleAvatar fallback={sent ? 'YOU' : 'AI'} icon={sent ? undefined : 'smart_toy'} />
                    <ChatBubbleMessage variant={sent ? 'sent' : 'received'} className="whitespace-pre-line">
                      {m.reply.text}
                      {m.reply.links && (
                        <span className="mt-2 flex flex-wrap gap-1.5">
                          {m.reply.links.map((l) => (
                            <Link key={l.to + l.label} to={l.to} onClick={() => setOpen(false)} className="px-2.5 py-1 rounded-full bg-surface-container-high hover:bg-surface-bright text-primary font-label-code text-label-code uppercase">
                              {l.label}
                            </Link>
                          ))}
                        </span>
                      )}
                      {!sent && m.id !== 0 && (
                        <ChatBubbleActionWrapper>
                          <ChatBubbleAction icon="content_copy" label="Copy answer" onClick={() => navigator.clipboard?.writeText(m.reply.text)} />
                        </ChatBubbleActionWrapper>
                      )}
                    </ChatBubbleMessage>
                  </ChatBubble>
                )
              })}
              {typing && (
                <ChatBubble variant="received" className="mb-0">
                  <ChatBubbleAvatar fallback="AI" icon="smart_toy" />
                  <ChatBubbleMessage isLoading />
                </ChatBubble>
              )}
            </div>

            <div className="px-4 pt-1 pb-2 flex gap-1.5 overflow-x-auto">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => ask(s)} className="shrink-0 px-3 py-1.5 rounded-full border border-outline-variant/50 hover:border-primary-container/60 text-on-surface-variant hover:text-primary font-label-code text-label-code">
                  {s}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                ask(draft)
              }}
              className="flex items-center gap-2 px-3 pb-3"
            >
              <label htmlFor="um-chat-input" className="sr-only">Ask about UrbanMind</label>
              <input
                id="um-chat-input"
                ref={input}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask me anything about this site…"
                autoComplete="off"
                className="flex-1 h-11 rounded-full bg-surface-container-lowest border border-outline-variant/50 focus:border-primary-container px-4 text-on-surface font-body-sm text-body-sm outline-none"
              />
              <button type="submit" disabled={!draft.trim() || typing} aria-label="Send" className="w-11 h-11 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center disabled:opacity-40">
                <Icon name="arrow_upward" size={20} />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      <RobotFloater onOpen={() => setOpen(true)} chatOpen={open} />
    </>
  )
}

const DOCK = { w: 124, h: 156, gap: 14 }
const ease = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * One 3D robot for the whole page. The canvas keeps a fixed size and is moved and scaled with a CSS
 * transform, so it glides smoothly (no canvas resizing). While the hero section is on screen it sits over
 * it; scrolling on eases it into the bottom right corner, and scrolling back eases it out again.
 */
function RobotFloater({ onOpen, chatOpen }: { onOpen: () => void; chatOpen: boolean }) {
  const reduce = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const [webgl] = useState(hasWebGL)
  const [active, setActive] = useState(false)

  // Start fetching the 3D chunk as soon as the browser is idle so the robot is ready when you reach it.
  useEffect(() => {
    if (!webgl) return
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number }
    const id = w.requestIdleCallback ? w.requestIdleCallback(() => void loadScene()) : window.setTimeout(() => void loadScene(), 800)
    return () => {
      if (!w.requestIdleCallback) window.clearTimeout(id)
    }
  }, [webgl])
  const [docked, setDocked] = useState(false)
  const flags = useRef({ active: false, docked: false })
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null)

  useEffect(() => {
    let raf = 0
    let cur = 0 // smoothed progress that follows the scroll target
    let last = 0
    let size = { w: 0, h: 0 }

    const frame = (now: number) => {
      raf = 0
      const el = box.current
      const stage = document.getElementById('robot-stage')
      if (!el) return
      const vw = window.innerWidth
      const vh = window.innerHeight
      const dt = Math.min(0.25, (now - (last || now)) / 1000)
      last = now
      const dockCx = vw - DOCK.gap - DOCK.w / 2
      const dockCy = vh - DOCK.gap - DOCK.h / 2

      let target = 1
      let visible = true
      let cx = dockCx
      let cy = dockCy
      let sc = 1
      let stageCx = dockCx
      let stageCy = dockCy
      if (stage) {
        const r = stage.getBoundingClientRect()
        if (r.width !== size.w || r.height !== size.h) {
          size = { w: r.width, h: r.height }
          setDims({ w: Math.round(r.width), h: Math.round(r.height) })
        }
        visible = r.top < vh
        target = Math.min(1, Math.max(0, -r.top / (r.height * 0.5)))
        stageCx = r.left + r.width / 2
        stageCy = r.top + r.height / 2
      }
      // critically damped follow: smooth in both directions, never overshoots
      cur = reduce ? target : cur + (target - cur) * (1 - Math.exp(-dt * 9))
      if (Math.abs(target - cur) < 0.0005) cur = target
      const e = ease(cur)
      const dockScale = size.h ? 112 / (size.h * 0.45) : 0.3
      cx = lerp(stageCx, dockCx, e)
      cy = lerp(stageCy, dockCy, e)
      sc = lerp(1, dockScale, e)
      if (size.w) el.style.transform = `translate3d(${cx - size.w / 2}px, ${cy - size.h / 2}px, 0) scale(${sc})`
      el.style.visibility = visible ? 'visible' : 'hidden'
      robotBus.progress = cur
      const isDocked = cur > 0.985
      if (flags.current.active !== visible) {
        flags.current.active = visible
        setActive(visible)
      }
      if (flags.current.docked !== isDocked) {
        flags.current.docked = isDocked
        setDocked(isDocked)
      }
      if (cur !== target) raf = requestAnimationFrame(frame)
    }
    const queue = () => {
      if (!raf) {
        last = 0
        raf = requestAnimationFrame(frame)
      }
    }
    queue()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    const late = window.setTimeout(queue, 600) // layout settles after the lazy sections load
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(late)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
    }
  }, [reduce])

  return (
    <>
      <div ref={box} className="fixed left-0 top-0 z-30 pointer-events-none will-change-transform" style={{ visibility: 'hidden', transformOrigin: 'center center', width: dims?.w, height: dims?.h }}>
        {webgl && dims && (
          <ErrorBoundary>
            <Suspense fallback={null}>
              <RobotScene active={active} onActivate={onOpen} />
            </Suspense>
          </ErrorBoundary>
        )}
      </div>
      {docked && !chatOpen && (
        <div className="fixed z-30" style={{ right: DOCK.gap, bottom: DOCK.gap, width: DOCK.w, height: DOCK.h }}>
          {!webgl && (
            <span className="absolute inset-x-6 bottom-2 top-14 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container">
              <Icon name="smart_toy" size={32} />
            </span>
          )}
          <button onClick={onOpen} aria-label="Open UrbanMind assistant chat" className="absolute inset-0 cursor-pointer" />
          <motion.span
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute -top-1 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/50 text-on-surface font-label-badge text-label-badge uppercase shadow-lg pointer-events-none"
          >
            Ask me?
          </motion.span>
        </div>
      )}
    </>
  )
}
