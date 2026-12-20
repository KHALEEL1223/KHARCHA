"use client";
import { motion, useReducedMotion } from "motion/react";
import { dur, ease } from "@/lib/motion";

/** Colour shifts from jade -> marigold -> red as it nears/exceeds the limit. */
export function levelColor(pct: number, warnAt = 0.8) {
  if (pct >= 1) return "var(--down)";
  if (pct >= warnAt) return "var(--warn)";
  return "var(--primary)";
}

export function ProgressRing({
  value,
  size = 64,
  stroke = 6,
  color,
  track = "var(--surface-3)",
  children,
  delay = 0,
}: {
  value: number; // 0..1+
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: React.ReactNode;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c, stroke: color ?? levelColor(value) }}
          animate={{ strokeDashoffset: c * (1 - v), stroke: color ?? levelColor(value) }}
          transition={{ duration: reduce ? 0 : dur.hero, ease, delay }}
        />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}

export function Meter({ value, warnAt = 0.8, color, height = 6, marker, delay = 0, className = "" }: { value: number; warnAt?: number; color?: string; height?: number; marker?: number; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className={`relative w-full overflow-hidden rounded-full bg-surface-3 ${className}`} style={{ height }}>
      <motion.div
        className="absolute inset-y-0 left-0 w-full origin-left rounded-full"
        initial={{ scaleX: 0, backgroundColor: color ?? levelColor(value, warnAt) }}
        animate={{ scaleX: v, backgroundColor: color ?? levelColor(value, warnAt) }}
        transition={{ duration: reduce ? 0 : dur.hero, ease, delay }}
      />
      {marker !== undefined && marker > 0 && marker < 1 && <div className="absolute inset-y-0 w-px bg-ink/40" style={{ left: `${marker * 100}%` }} />}
    </div>
  );
}
