"use client"

import * as React from "react"
import { Icon } from "./Icon"

// Chat bubble set (avatar + message + actions), adapted to the UrbanMind tokens and without the
// shadcn / radix dependencies, which this project does not use.
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ")

export function ChatBubble({ variant = "received", className, children }: { variant?: "sent" | "received"; className?: string; children: React.ReactNode }) {
  return <div className={cx("flex items-start gap-2.5 mb-4", variant === "sent" && "flex-row-reverse", className)}>{children}</div>
}

export function MessageLoading() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" className="text-on-surface-variant" role="img" aria-label="Assistant is typing">
      <circle cx="4" cy="12" r="2" fill="currentColor">
        <animate id="spinner_qFRN" begin="0;spinner_OcgL.end+0.25s" attributeName="cy" calcMode="spline" dur="0.6s" values="12;6;12" keySplines=".33,.66,.66,1;.33,0,.66,.33" />
      </circle>
      <circle cx="12" cy="12" r="2" fill="currentColor">
        <animate begin="spinner_qFRN.begin+0.1s" attributeName="cy" calcMode="spline" dur="0.6s" values="12;6;12" keySplines=".33,.66,.66,1;.33,0,.66,.33" />
      </circle>
      <circle cx="20" cy="12" r="2" fill="currentColor">
        <animate id="spinner_OcgL" begin="spinner_qFRN.begin+0.2s" attributeName="cy" calcMode="spline" dur="0.6s" values="12;6;12" keySplines=".33,.66,.66,1;.33,0,.66,.33" />
      </circle>
    </svg>
  )
}

export function ChatBubbleMessage({ variant = "received", isLoading, className, children }: { variant?: "sent" | "received"; isLoading?: boolean; className?: string; children?: React.ReactNode }) {
  return (
    <div
      className={cx(
        "rounded-2xl px-3.5 py-2.5 max-w-[calc(100%-2.75rem)] font-body-sm text-body-sm",
        variant === "sent" ? "bg-primary-container text-on-primary-container rounded-tr-sm" : "bg-surface-container-lowest text-on-surface rounded-tl-sm",
        className,
      )}
    >
      {isLoading ? <MessageLoading /> : children}
    </div>
  )
}

export function ChatBubbleAvatar({ fallback = "AI", icon, className }: { fallback?: string; icon?: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx("h-8 w-8 shrink-0 rounded-full flex items-center justify-center font-label-badge text-label-badge uppercase", fallback === "AI" ? "bg-[#0a0a0a] text-[#00ffc6] ring-1 ring-[#00ffc6]/40" : "bg-surface-container-high text-on-surface", className)}
    >
      {icon ? <Icon name={icon} size={18} /> : fallback}
    </span>
  )
}

export function ChatBubbleActionWrapper({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("flex items-center gap-1 mt-2", className)}>{children}</div>
}

export function ChatBubbleAction({ icon, label, onClick, className }: { icon: string; label: string; onClick?: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cx("h-6 w-6 rounded-md flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors", className)}>
      <Icon name={icon} size={14} />
    </button>
  )
}
