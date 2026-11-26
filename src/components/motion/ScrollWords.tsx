import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { useRef } from 'react'

export interface Line {
  text: string
  className?: string
}

function Word({ word, i, n, progress, className }: { word: string; i: number; n: number; progress: MotionValue<number>; className?: string }) {
  const start = i / n
  const end = Math.min(1, start + 1.6 / n)
  const opacity = useTransform(progress, [start, end], [0.18, 1])
  return (
    <motion.span style={{ opacity }} className={`inline-block mr-[0.25em] ${className ?? ''}`}>
      {word}
    </motion.span>
  )
}

/** Words brighten one by one as the heading scrolls through the viewport (reference "statement" behaviour). Final state equals the static Stitch heading. */
export function ScrollWords({ lines, as: Tag = 'h2', className }: { lines: Line[]; as?: 'h1' | 'h2'; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.95', 'end 0.8'] })
  const total = lines.reduce((a, l) => a + l.text.split(' ').length, 0)
  let idx = 0
  return (
    <Tag ref={ref} className={className} aria-label={lines.map((l) => l.text).join(' ')}>
      {lines.map((l, li) => (
        <span key={li} className="block" aria-hidden="true">
          {l.text.split(' ').map((w) => {
            const node = reduce ? (
              <span key={idx++} className={`inline-block mr-[0.25em] ${l.className ?? ''}`}>
                {w}
              </span>
            ) : (
              <Word key={idx} word={w} i={idx++} n={total} progress={scrollYProgress} className={l.className} />
            )
            return node
          })}
        </span>
      ))}
    </Tag>
  )
}
