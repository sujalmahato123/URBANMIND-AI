"use client";

import { motion, useReducedMotion, type Transition } from "framer-motion";
import { useEffect, useState } from "react";

interface RandomLetterSwapProps {
  label: string;
  className?: string;
  /** Delay between letters, in seconds. */
  staggerDuration?: number;
  transition?: Transition;
  /** Drive the swap from a parent (e.g. hover/focus on a link). When omitted the label reacts to its own hover. */
  active?: boolean;
}

function shuffled(n: number) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Each letter rolls up and is replaced by a copy from below; letters go in a fresh random order on every hover. */
export function RandomLetterSwap({
  label,
  className = "",
  staggerDuration = 0.025,
  transition = { duration: 0.6, type: "spring" },
  active,
}: RandomLetterSwapProps) {
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const on = active ?? hovered;
  const letters = Array.from(label);
  const [order, setOrder] = useState(() => shuffled(letters.length));

  useEffect(() => {
    if (on) setOrder(shuffled(letters.length));
  }, [on, letters.length]);

  if (reduce) return <span className={className}>{label}</span>;

  return (
    <span
      className={`inline-flex whitespace-pre ${className}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span className="sr-only">{label}</span>
      {letters.map((ch, i) => {
        const t: Transition = { ...transition, delay: (order[i] ?? i) * staggerDuration };
        const glyph = ch === " " ? " " : ch;
        return (
          <span key={`${ch}-${i}`} aria-hidden="true" className="relative inline-block overflow-hidden align-bottom">
            <motion.span className="inline-block" initial={false} animate={{ y: on ? "-115%" : "0%" }} transition={t}>
              {glyph}
            </motion.span>
            <motion.span className="absolute left-0 top-0 inline-block" initial={false} animate={{ y: on ? "0%" : "115%" }} transition={t}>
              {glyph}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

export default RandomLetterSwap;
