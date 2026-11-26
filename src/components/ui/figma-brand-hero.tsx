"use client";
import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

const EASE = [0.16, 1, 0.3, 1] as const;

export interface HeroCursor {
    name: string;
    note: string;
    color: "indigo" | "emerald";
}

export interface FigmaBrandHeroProps {
    pill?: string;
    lines?: [string, string];
    highlight?: string;
    trailing?: [string, string];
    badge?: string;
    cursors?: [HeroCursor, HeroCursor];
    className?: string;
    children?: ReactNode;
}

const CURSOR_STYLE = {
    indigo: { icon: "text-indigo-600 fill-indigo-600", tag: "bg-indigo-600" },
    emerald: { icon: "text-emerald-500 fill-emerald-500", tag: "bg-emerald-500" },
} as const;

const POINTER_PATH =
    "M5.653 3.125a1 1 0 0 1 1.34-1.34l14.5 9.5a1 1 0 0 1 .046 1.705l-6.046 4.031-2.915 5.83a1 1 0 0 1-1.745.18l-3.5-5.5-5.228-2.614a1 1 0 0 1-.107-1.792l14.002-9.335z";

export default function FigmaBrandHero({
    pill = "Websites + Branding Studio",
    lines = ["YOUR BRAND", "DESERVES A"],
    highlight = "WORLD-CLASS",
    trailing = ["DIGITAL", "PRESENCE."],
    badge = "DESIGN. BUILD. GROW. ⟳",
    cursors = [
        { name: "Sarah", note: "Editing copy", color: "indigo" },
        { name: "Alex", note: "Targeted Ads", color: "emerald" },
    ],
    className = "max-w-4xl",
    children,
}: FigmaBrandHeroProps) {
    // State to trigger an instant re-render/replay of all animations on click
    const [animationKey, setAnimationKey] = useState(0);
    const reduce = useReducedMotion();

    const handleReplay = () => setAnimationKey((prev) => prev + 1);

    const rise = (delay: number) => ({
        initial: reduce ? false : { y: 25, opacity: 0 },
        animate: { y: 0, opacity: 1 },
        transition: { duration: 0.7, delay, ease: EASE },
    });

    const drift = (xs: number[], ys: number[], dur: number, delay: number, enterX: number, enterDelay: number) => ({
        initial: reduce ? false : { opacity: 0, scale: 0.8, x: enterX },
        animate: reduce ? { opacity: 1 } : { opacity: 1, scale: 1, x: xs, y: ys },
        transition: {
            opacity: { duration: 0.8, delay: enterDelay, ease: EASE },
            x: { duration: dur, repeat: Infinity, ease: "easeInOut", delay },
            y: { duration: dur, repeat: Infinity, ease: "easeInOut", delay },
        },
    });

    return (
        <div
            key={animationKey}
            className={`relative w-full mx-auto flex flex-col items-center justify-center py-12 px-6 sm:px-12 bg-[#f8f9f5] dark:bg-neutral-950 bg-[linear-gradient(to_right,#e5e7eb_1px,transparent_1px),linear-gradient(to_bottom,#e5e7eb_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#262626_1px,transparent_1px),linear-gradient(to_bottom,#262626_1px,transparent_1px)] bg-[size:24px_24px] rounded-3xl overflow-hidden border border-neutral-200 dark:border-neutral-800 transition-colors duration-300 shadow-xl my-auto ${className}`}
        >
            {/* Ambient Background Glow */}
            <div className="absolute w-56 h-56 bg-[#b8ff3c]/20 dark:bg-[#b8ff3c]/10 rounded-full blur-3xl pointer-events-none" />

            {/* Top Pill */}
            <motion.div
                initial={reduce ? false : { y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.8, ease: EASE }}
                className="mb-4 flex items-center gap-2 px-3.5 py-1 rounded-full border border-neutral-300 dark:border-neutral-700 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md text-[11px] font-semibold text-neutral-900 dark:text-neutral-100 shadow-xs"
            >
                <span className="w-2 h-2 rounded-full bg-[#b8ff3c] animate-pulse" />
                {pill}
            </motion.div>

            {/* Main Bold Stack */}
            <h1 className="flex flex-col items-center font-display-hero font-black tracking-tighter text-4xl sm:text-6xl md:text-7xl text-neutral-950 dark:text-white leading-[0.9] text-center select-none z-10 uppercase">
                <motion.span className="block" {...rise(0.15)}>
                    {lines[0]}
                </motion.span>
                <motion.span className="block" {...rise(0.25)}>
                    {lines[1]}
                </motion.span>

                {/* Highlighted Bounding Box Row */}
                <span className="relative block my-1.5 px-3 py-1">
                    <motion.span
                        aria-hidden="true"
                        initial={reduce ? false : { scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 1.0, ease: EASE, delay: 0.35 }}
                        className="absolute inset-0 bg-[#c8ff29] dark:bg-[#b8ff3c] origin-left border border-neutral-900 dark:border-neutral-900 shadow-xs"
                    />

                    {/* 4 Figma-style Corner Handles */}
                    {["-top-1 -left-1", "-top-1 -right-1", "-bottom-1 -left-1", "-bottom-1 -right-1"].map((pos, i) => (
                        <motion.span
                            aria-hidden="true"
                            key={i}
                            initial={reduce ? false : { scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ duration: 0.4, delay: 0.7 + i * 0.08, ease: EASE }}
                            className={`absolute ${pos} w-2 h-2 bg-white dark:bg-neutral-900 border border-neutral-900 dark:border-neutral-100 z-20`}
                        />
                    ))}
                    <span className="relative z-10 text-neutral-950">{highlight}</span>
                </span>

                <motion.span className="block" {...rise(0.45)}>
                    {trailing[0]}
                </motion.span>
                <motion.span className="block" {...rise(0.55)}>
                    {trailing[1]}
                </motion.span>
            </h1>

            {children}

            {/* Multiplayer Cursor 1 (Top Right) */}
            <motion.div
                aria-hidden="true"
                {...drift([0, 8, -4, 0], [0, -6, 3, 0], 6, 0, 20, 0.6)}
                className="absolute right-4 sm:right-8 top-10 sm:top-12 z-30 flex items-center pointer-events-none scale-90 sm:scale-100"
            >
                <svg className={`w-4 h-4 ${CURSOR_STYLE[cursors[0].color].icon} drop-shadow -rotate-12`} viewBox="0 0 24 24">
                    <path d={POINTER_PATH} />
                </svg>
                <div className={`ml-1 px-2.5 py-0.5 rounded-md rounded-tl-none ${CURSOR_STYLE[cursors[0].color].tag} text-white text-[10px] font-bold shadow-md flex items-center gap-1 whitespace-nowrap`}>
                    <span>{cursors[0].name}</span>
                    <span className="text-[8px] opacity-75 font-normal">{cursors[0].note}</span>
                </div>
            </motion.div>

            {/* Multiplayer Cursor 2 (Bottom Left) */}
            <motion.div
                aria-hidden="true"
                {...drift([0, -8, 6, 0], [0, 8, -4, 0], 7, 0.8, -20, 0.7)}
                className="absolute left-4 sm:left-8 bottom-10 sm:bottom-14 z-30 flex items-center pointer-events-none scale-90 sm:scale-100"
            >
                <svg className={`w-4 h-4 ${CURSOR_STYLE[cursors[1].color].icon} drop-shadow -rotate-12`} viewBox="0 0 24 24">
                    <path d={POINTER_PATH} />
                </svg>
                <div className={`ml-1 px-2.5 py-0.5 rounded-md rounded-tl-none ${CURSOR_STYLE[cursors[1].color].tag} text-white text-[10px] font-bold shadow-md flex items-center gap-1 whitespace-nowrap`}>
                    <span>{cursors[1].name}</span>
                    <span className="text-[8px] opacity-75 font-normal">{cursors[1].note}</span>
                </div>
            </motion.div>

            {/* Bottom Action Badge (Triggers Replay) */}
            <motion.button
                type="button"
                initial={reduce ? false : { y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.7, delay: 0.65, ease: EASE }}
                onClick={handleReplay}
                className="mt-6 px-5 py-1.5 rounded-full bg-[#c8ff29] dark:bg-[#b8ff3c] text-[10px] font-black tracking-widest uppercase text-neutral-950 shadow-sm hover:scale-105 active:scale-95 transition-all cursor-pointer select-none"
                title="Click to replay animation"
            >
                {badge}
            </motion.button>
        </div>
    );
}
