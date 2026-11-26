"use client";

import * as React from "react";
import { Link } from "react-router-dom";

type FooterProps = React.ComponentProps<"footer">;

export type FooterLink = { label: string; href?: string };
export type FooterColumn = { title: string; links: FooterLink[] };
export type FooterOffice = { city: string; timeZone: string };
export type FooterStatus = { label: string; tone?: "ok" | "warn" | "down" };

export type WordmarkRevealFooterProps = FooterProps & {
  wordmark: string;
  brand?: { name: string; mark?: React.ReactNode; blurb: string };
  columns: FooterColumn[];
  status?: FooterStatus;
  offices?: FooterOffice[];
  legal?: FooterLink[];
  reflection?: boolean;
  reveal?: "mount" | "inView" | "manual";
  revealed?: boolean;
  defaultRevealed?: boolean;
  onRevealEnd?: () => void;
};

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const EASE_IN = "cubic-bezier(0.55, 0, 0.8, 0.4)";
export const WORDMARK_TIMING = { lead: 300, stagger: 70, letter: 620, reflection: 400, drop: 400, statusAfter: 500, clocksAfter: 300 } as const;
const BASE_FONT = "clamp(40px, 8vw, 128px)";
const TONE = { ok: "bg-[rgb(var(--status-optimal))]", warn: "bg-[rgb(var(--status-watch))]", down: "bg-[rgb(var(--status-critical))]" } as const;
const LINK = "inline-block rounded-sm text-sm text-on-surface-variant outline-none transition-colors motion-reduce:transition-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary-container";

function useReducedMotion() {
  const [reduced, setReduced] = React.useState(true);
  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function formatOfficeTime(date: Date, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(date);
  } catch {
    return "--:--";
  }
}

function canAnimate(node: Element | null): node is HTMLElement {
  return !!node && typeof (node as HTMLElement).animate === "function";
}

function FooterAnchor({ link }: { link: FooterLink }) {
  if (!link.href) return <span className="inline-block text-sm text-on-surface-variant">{link.label}</span>;
  if (link.href.startsWith("/")) return <Link to={link.href} className={LINK}>{link.label}</Link>;
  const external = /^https?:/.test(link.href);
  return <a href={link.href} {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})} className={LINK}>{link.label}</a>;
}

export function WordmarkRevealFooter({
  wordmark, brand, columns, status, offices, legal, reflection = true, reveal = "inView", revealed, defaultRevealed = false, onRevealEnd, className = "", ...rest
}: WordmarkRevealFooterProps) {
  const reduced = useReducedMotion();
  const [localRevealed, setLocalRevealed] = React.useState(defaultRevealed);
  const isRevealed = revealed ?? localRevealed;
  const controlled = revealed !== undefined;
  const [lit, setLit] = React.useState(false);
  const [hover, setHover] = React.useState(-1);
  const [metrics, setMetrics] = React.useState({ descent: 0, fit: 0 });
  const [now, setNow] = React.useState(0);
  const rootRef = React.useRef<HTMLElement | null>(null);
  const wordmarkRef = React.useRef<HTMLDivElement | null>(null);
  const rowRef = React.useRef<HTMLDivElement | null>(null);
  const probeRef = React.useRef<HTMLSpanElement | null>(null);
  const reflectionRef = React.useRef<HTMLDivElement | null>(null);
  const letterRefs = React.useRef<(HTMLSpanElement | null)[]>([]);
  const dotRef = React.useRef<HTMLSpanElement | null>(null);
  const haloRef = React.useRef<HTMLSpanElement | null>(null);
  const labelRef = React.useRef<HTMLSpanElement | null>(null);
  const officeRefs = React.useRef<(HTMLSpanElement | null)[]>([]);
  const animations = React.useRef<Animation[]>([]);
  const timers = React.useRef<number[]>([]);
  const wasRevealed = React.useRef<boolean | null>(null);
  const onRevealEndRef = React.useRef(onRevealEnd);
  onRevealEndRef.current = onRevealEnd;

  const letters = React.useMemo(() => [...wordmark], [wordmark]);
  const lettersEnd = WORDMARK_TIMING.lead + Math.max(0, letters.length - 1) * WORDMARK_TIMING.stagger + WORDMARK_TIMING.letter;

  React.useEffect(() => {
    if (controlled || reveal === "manual") return;
    if (reveal === "mount") { setLocalRevealed(true); return; }
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") { setLocalRevealed(true); return; }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const viewport = entry.rootBounds?.height ?? window.innerHeight;
        if (entry.isIntersecting && (entry.intersectionRatio >= 0.5 || entry.intersectionRect.height >= viewport * 0.5)) {
          setLocalRevealed(true);
          observer.disconnect();
        }
      }
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    observer.observe(root);
    return () => observer.disconnect();
  }, [controlled, reveal]);

  // Shrink long wordmarks to the container and find the baseline so the floor line and reflection meet the glyphs.
  React.useLayoutEffect(() => {
    const wrapper = wordmarkRef.current;
    const row = rowRef.current;
    const probe = probeRef.current;
    if (!wrapper || !row || !probe) return;
    const measure = () => {
      wrapper.style.fontSize = BASE_FONT;
      const available = wrapper.clientWidth;
      const needed = row.scrollWidth;
      const basePx = Number.parseFloat(getComputedStyle(wrapper).fontSize) || 72;
      const fit = available > 0 && needed > available ? Math.max(24, Math.floor(basePx * (available / needed) * 10) / 10) : 0;
      if (fit) wrapper.style.fontSize = `${fit}px`;
      const rowBox = row.getBoundingClientRect();
      const probeBox = probe.getBoundingClientRect();
      const descent = Math.max(0, Math.round((rowBox.bottom - probeBox.top) * 10) / 10);
      setMetrics((previous) => (previous.descent === descent && previous.fit === fit ? previous : { descent, fit }));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(wrapper, { box: "border-box" });
    return () => observer.disconnect();
  }, [wordmark]);

  // Reveal sequence: letters rise through the floor line, the reflection switches on, then the status band lights up.
  React.useLayoutEffect(() => {
    const previous = wasRevealed.current;
    wasRevealed.current = isRevealed;
    if (previous === isRevealed) return;
    for (const animation of animations.current) animation.cancel();
    animations.current = [];
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
    const nodes = letterRefs.current.slice(0, letters.length);
    const mirror = reflectionRef.current;
    const motion = !reduced && nodes.every((node) => canAnimate(node));
    if (isRevealed) {
      if (!motion) {
        setLit(true);
        timers.current.push(window.setTimeout(() => onRevealEndRef.current?.(), 0));
        return;
      }
      const risers = nodes.map((node, i) => (node as HTMLElement).animate(
        [{ transform: "translateY(110%)" }, { transform: "translateY(0%)" }],
        { duration: WORDMARK_TIMING.letter, delay: WORDMARK_TIMING.lead + i * WORDMARK_TIMING.stagger, easing: EASE, fill: "backwards" },
      ));
      animations.current.push(...risers);
      if (canAnimate(mirror)) {
        const target = getComputedStyle(mirror).opacity;
        animations.current.push(mirror.animate([{ opacity: 0 }, { opacity: target }], { duration: WORDMARK_TIMING.reflection, delay: lettersEnd + 100, easing: "ease-out", fill: "backwards" }));
      }
      Promise.all(risers.map((animation) => animation.finished)).then(() => onRevealEndRef.current?.(), () => undefined);
      timers.current.push(window.setTimeout(() => setLit(true), lettersEnd + WORDMARK_TIMING.statusAfter));
      return;
    }
    if (previous === null || !motion) return;
    const last = nodes.length - 1;
    nodes.forEach((node, i) => {
      animations.current.push((node as HTMLElement).animate(
        [{ transform: "translateY(0%)" }, { transform: "translateY(110%)" }],
        { duration: WORDMARK_TIMING.drop, delay: (last - i) * 20, easing: EASE_IN, fill: "backwards" },
      ));
    });
  }, [isRevealed, reduced, letters.length, lettersEnd]);

  React.useLayoutEffect(() => {
    if (!lit) return;
    const dot = dotRef.current;
    const halo = haloRef.current;
    const label = labelRef.current;
    const clocks = officeRefs.current.filter((node): node is HTMLSpanElement => !!node);
    if (reduced || !canAnimate(dot)) return;
    const local: Animation[] = [];
    local.push(dot.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 200, easing: EASE, fill: "backwards" }));
    if (canAnimate(label)) local.push(label.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 120, easing: "ease-out", fill: "backwards" }));
    clocks.forEach((clock, i) => {
      if (!canAnimate(clock)) return;
      local.push(clock.animate([{ transform: "translateY(100%)" }, { transform: "translateY(0%)" }], { duration: 380, delay: WORDMARK_TIMING.clocksAfter + i * 120, easing: EASE, fill: "backwards" }));
    });
    if (canAnimate(halo)) {
      local.push(halo.animate([{ transform: "scale(1)", opacity: 0.55 }, { transform: "scale(2.1)", opacity: 0 }], { duration: 2400, delay: 400, iterations: Number.POSITIVE_INFINITY, easing: "ease-out" }));
    }
    return () => { for (const animation of local) animation.cancel(); };
  }, [lit, reduced]);

  const officeKey = (offices ?? []).map((office) => office.timeZone).join("|");
  React.useEffect(() => {
    if (!officeKey) return;
    let timer = 0;
    const tick = () => {
      setNow(Date.now());
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 20);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [officeKey]);

  React.useEffect(() => () => {
    for (const animation of animations.current) animation.cancel();
    for (const timer of timers.current) window.clearTimeout(timer);
  }, []);

  const glint = (index: number) => {
    setHover(index);
    const glyph = letterRefs.current[index]?.firstElementChild ?? null;
    if (reduced || !canAnimate(glyph) || glyph.getAnimations().length) return;
    glyph.animate([{ backgroundPosition: "0% 0%" }, { backgroundPosition: "100% 0%" }], { duration: 640, easing: "cubic-bezier(0.4, 0, 0.2, 1)" });
  };

  const tone = status?.tone ?? "ok";
  const descent = metrics.descent;
  const fontSize = metrics.fit ? `${metrics.fit}px` : BASE_FONT;
  const date = now ? new Date(now) : null;

  return (
    <footer
      {...rest}
      ref={rootRef}
      data-slot="wordmark-reveal-footer"
      className={`relative flex w-full flex-col text-on-surface ${className}`}
    >
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-6 pt-8 md:px-10 md:pt-10">
        <div className="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-10">
          {brand && (
            <div className="max-w-[360px]">
              <div className="flex items-center gap-2.5">
                {brand.mark && <span aria-hidden="true" className="inline-flex size-7 items-center justify-center text-primary-container">{brand.mark}</span>}
                <span className="font-headline-sm text-headline-sm uppercase tracking-wider text-primary font-bold">{brand.name}</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">{brand.blurb}</p>
            </div>
          )}
          <div className={`grid gap-6 ${columns.length >= 3 ? "grid-cols-2 sm:grid-cols-3" : columns.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
            {columns.map((column) => (
              <nav key={column.title} aria-label={column.title}>
                <p className="font-label-badge text-label-badge uppercase tracking-wide text-outline">{column.title}</p>
                <ul className="mt-3 space-y-2">
                  {column.links.map((link) => (
                    <li key={link.label}><FooterAnchor link={link} /></li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {(status || (offices && offices.length > 0)) && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-outline-variant/40 py-3 text-xs md:mt-10">
            {status && (
              <p role="status" className="flex items-center gap-2.5 text-on-surface-variant">
                <span className="relative inline-flex size-2.5 items-center justify-center">
                  <span ref={haloRef} aria-hidden="true" className={`absolute inset-0 rounded-full ${TONE[tone]} ${lit && !reduced ? "" : "opacity-0"}`} />
                  <span ref={dotRef} className={`relative size-2.5 rounded-full ${TONE[tone]}`} style={{ transform: lit ? "scale(1)" : "scale(0)" }} />
                </span>
                <span ref={labelRef} className="font-label-code text-label-code uppercase" style={{ opacity: lit ? 1 : 0 }}>{lit ? status.label : ""}</span>
              </p>
            )}
            {offices && offices.length > 0 && (
              <ul aria-label="Local time" className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums text-on-surface-variant">
                {offices.map((office, i) => (
                  <li key={office.timeZone + office.city} className="overflow-hidden leading-5">
                    <span ref={(node) => { officeRefs.current[i] = node; }} className="inline-flex items-baseline gap-1.5 will-change-transform font-label-code text-label-code uppercase" style={{ transform: lit ? "translateY(0%)" : "translateY(100%)" }}>
                      <span>{office.city}</span>
                      <span className="font-semibold text-primary">{date ? formatOfficeTime(date, office.timeZone) : ""}</span>
                      <span>IST</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div
          ref={wordmarkRef}
          role="img"
          aria-label={wordmark}
          onPointerLeave={() => setHover(-1)}
          className="relative mt-auto select-none pt-8 font-extrabold md:pt-12 leading-none tracking-[-0.04em] [--glint:rgb(var(--c-primary-container))] [--wm:rgb(var(--c-primary))]"
          style={{ fontSize }}
        >
          <div ref={rowRef} className="relative whitespace-nowrap" style={{ clipPath: `inset(-100% 0 ${descent}px 0)`, marginBottom: `${-descent}px` }}>
            {letters.map((letter, i) => (
              <span
                key={`${i}-${letter}`}
                ref={(node) => { letterRefs.current[i] = node; }}
                aria-hidden="true"
                onPointerEnter={() => glint(i)}
                className="inline-block will-change-transform"
                style={{ transform: isRevealed ? "translateY(0%)" : "translateY(110%)" }}
              >
                <span
                  className="inline-block transition-transform duration-200 ease-out will-change-transform motion-reduce:transition-none"
                  style={{
                    transform: hover === i ? "translateY(-0.22em)" : "translateY(0px)",
                    color: "var(--wm)",
                    backgroundImage: "linear-gradient(105deg, var(--wm) 0%, var(--wm) 46%, var(--glint) 50%, var(--wm) 54%, var(--wm) 100%)",
                    backgroundSize: "250% 100%",
                    backgroundPosition: "0% 0%",
                    backgroundClip: "text",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  {letter === " " ? " " : letter}
                </span>
              </span>
            ))}
            <span ref={probeRef} aria-hidden="true" className="inline-block h-0 w-0 align-baseline" />
          </div>
          <div aria-hidden="true" className="relative h-px w-full bg-outline-variant/60" />
          {reflection && (
            <div
              ref={reflectionRef}
              aria-hidden="true"
              className="relative overflow-hidden opacity-[0.16]"
              style={{ height: "0.42em", maskImage: "linear-gradient(to bottom, black 0%, transparent 92%)", WebkitMaskImage: "linear-gradient(to bottom, black 0%, transparent 92%)", opacity: isRevealed ? undefined : 0 }}
            >
              <div className="whitespace-nowrap" style={{ transform: "scaleY(-1)", marginTop: `${-descent - 1}px` }}>
                {letters.map((letter, i) => (
                  <span
                    key={`${i}-${letter}`}
                    className="inline-block transition-transform duration-200 ease-out will-change-transform motion-reduce:transition-none"
                    style={{ transform: hover === i ? "translateY(-0.22em)" : "translateY(0px)", color: "var(--wm)", filter: "blur(1px)" }}
                  >
                    {letter === " " ? " " : letter}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4 text-xs text-on-surface-variant">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-label-code text-label-code uppercase">
            {brand && <span>© {new Date().getFullYear()} {brand.name}</span>}
            {legal?.map((link) => (
              <FooterAnchor key={link.label} link={link} />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

export default WordmarkRevealFooter;
