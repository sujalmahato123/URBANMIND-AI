"use client";

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon } from "./Icon";
import { GlowButton } from "./glow-button";
import { robotBus } from "../../lib/robotBus";

export interface RobotNavItem {
  label: string;
  to: string;
  icon: string;
  /** the two glow tints of the button rim */
  accent: [string, string];
}

export interface RobotHeroProps {
  dark?: boolean;
  backgroundText?: string;
  /** Module buttons along the bottom. The robot looks down at them and walks to the one you pick. */
  navItems: RobotNavItem[];
  secondaryText: string;
  secondaryTo: string;
  ctaText: string;
  ctaTo: string;
  className?: string;
}

const PILL = "relative px-5 sm:px-6 py-2.5 rounded-full bg-white text-black hover:bg-zinc-200 text-xs sm:text-sm font-bold transition-colors shadow-[0_4px_14px_rgba(0,0,0,0.15)] inline-flex items-center gap-2";

function AntennaNavbar({ dark, secondaryText, secondaryTo, ctaText, ctaTo }: Pick<RobotHeroProps, "dark" | "secondaryText" | "secondaryTo" | "ctaText" | "ctaTo">) {
  return (
    <nav aria-label="Console" className="absolute top-0 inset-x-0 z-20 px-5 md:px-8 pt-6 md:pt-8 pointer-events-none">
      <div className="w-full max-w-[1400px] mx-auto flex flex-col pointer-events-auto">
        <div className="flex items-center justify-center lg:justify-between relative gap-4">
          <div aria-hidden="true" className="flex items-center group">
            <div className="relative flex items-center justify-center h-12 w-16">
              <div className="absolute left-2 w-1.5 h-4 bg-zinc-300 rounded-l-md transition-transform duration-300 group-hover:-translate-x-1" />
              <div className="absolute right-2 w-1.5 h-4 bg-zinc-300 rounded-r-md transition-transform duration-300 group-hover:translate-x-1" />
              <div className="z-10 w-10 h-10 bg-white/10 border-2 border-white/30 backdrop-blur-md rounded-[12px] flex items-center justify-center shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
                <div className="w-[70%] h-[60%] bg-[#0a0a0a] rounded-lg flex items-center justify-center gap-1.5 overflow-hidden shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)]">
                  <div className="w-1.5 h-3 bg-[#00ffc6] rounded-[2px] shadow-[0_0_8px_#00ffc6] transition-transform duration-200 group-hover:scale-y-[0.2]" />
                  <div className="w-1.5 h-3 bg-[#00ffc6] rounded-[2px] shadow-[0_0_8px_#00ffc6] transition-transform duration-200 group-hover:scale-y-[0.2]" />
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap justify-center items-center gap-2 sm:gap-3">
            <Link to={secondaryTo} className={PILL}>{secondaryText}</Link>
            <Link to={ctaTo} className="px-5 sm:px-6 py-2.5 rounded-full bg-[#00ffc6] text-black text-xs sm:text-sm font-black hover:bg-[#00e5b2] transition-colors inline-flex items-center gap-2 shadow-[0_0_20px_rgba(0,255,198,0.4)]">
              {ctaText}
              <Icon name="arrow_outward" size={18} />
            </Link>
          </div>
        </div>
        <div className={`w-full mt-5 border-b-2 border-dotted ${dark ? "border-white/30" : "border-black/20"}`} />
      </div>
    </nav>
  );
}

export function RobotHero({
  dark = false,
  backgroundText = "KOLKATA",
  navItems,
  secondaryText,
  secondaryTo,
  ctaText,
  ctaTo,
  className = "",
}: RobotHeroProps) {
  const ref = useRef<HTMLElement>(null);
  const [webgl] = useState(() => {
    try {
      const c = document.createElement("canvas");
      return !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      return false;
    }
  });
  const [walkingTo, setWalkingTo] = useState<string | null>(null);
  const navigate = useNavigate();
  const timer = useRef<number | null>(null);

  useEffect(() => {
    robotBus.dark = dark;
  }, [dark]);
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
    robotBus.focus = null;
  }, []);

  const aim = (el: HTMLElement) => {
    const root = ref.current;
    if (!root) return;
    const r = root.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    robotBus.focus = { x: ((b.left + b.width / 2 - r.left) / r.width) * 2 - 1 };
  };
  const release = () => {
    if (!walkingTo) robotBus.focus = null;
  };
  const go = (e: React.MouseEvent<HTMLButtonElement>, item: RobotNavItem) => {
    aim(e.currentTarget);
    if (!webgl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      navigate(item.to);
      return;
    }
    setWalkingTo(item.to);
    timer.current = window.setTimeout(() => navigate(item.to), 1100);
  };

  return (
    <section
      ref={ref}
      aria-label="Interactive UrbanMind robot"
      className={`relative w-full h-[640px] md:h-[780px] overflow-hidden ${className}`}
    >
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
        <h2
          aria-hidden="true"
          className="font-sans font-black select-none whitespace-nowrap"
          style={{ color: dark ? "#ffffff" : "#000000", opacity: dark ? 0.08 : 0.13, letterSpacing: "-0.05em", fontSize: "clamp(4rem, 15vw, 14rem)", lineHeight: 1, transform: "translate(0px, 40px)" }}
        >
          {backgroundText}
        </h2>
      </div>

      <AntennaNavbar dark={dark} secondaryText={secondaryText} secondaryTo={secondaryTo} ctaText={ctaText} ctaTo={ctaTo} />

      <div className="absolute bottom-6 md:bottom-8 inset-x-0 z-20 px-4 md:px-8 pointer-events-none">
        <ul aria-label="Modules" className="mx-auto max-w-[1000px] grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-center md:gap-5 pointer-events-auto">
          {navItems.map((item, i) => (
            <li key={item.label}>
              <GlowButton
                colors={item.accent}
                duration={[5.4, 4.2, 6.4, 4.8][i % 4]}
                className="w-full sm:w-auto"
                onClick={(e) => go(e, item)}
                onMouseEnter={(e) => aim(e.currentTarget)}
                onFocus={(e) => aim(e.currentTarget)}
                onMouseLeave={release}
                onBlur={release}
                aria-label={`Open ${item.label}`}
                style={{ fontSize: "clamp(13px, 3.6vw, 16px)", padding: "0.95em 1.5em", transform: walkingTo === item.to ? "translateY(-4px) scale(1.05)" : undefined, transition: "transform .3s" }}
              >
                <Icon name={item.icon} size={20} />
                {item.label}
              </GlowButton>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default RobotHero;

