"use client";
import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/format";
import { useStore } from "@/lib/store/store";
import { dur, ease } from "@/lib/motion";

/** Counts up/down to `value` and flashes green/red briefly when it changes. */
export function AnimatedMoney({
  value,
  className = "",
  compact,
  decimals,
  sign,
  flash = true,
  duration = dur.hero,
  format,
}: {
  value: number;
  className?: string;
  compact?: boolean;
  decimals?: boolean;
  sign?: boolean;
  flash?: boolean;
  duration?: number;
  format?: (n: number) => string;
}) {
  const currency = useStore((s) => s.data.settings.currency);
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const [tone, setTone] = useState<"up" | "down" | null>(null);
  const prev = useRef<number | null>(null);
  const live = useRef(shown);

  useEffect(() => {
    const from = live.current;
    const first = prev.current === null;
    if (!first && flash && value !== prev.current) {
      setTone(value > prev.current! ? "up" : "down");
      const id = setTimeout(() => setTone(null), 700);
      prev.current = value;
      if (reduce) {
        setShown(value);
        live.current = value;
        return () => clearTimeout(id);
      }
      const c = animate(from, value, { duration: dur.hero * 0.75, ease, onUpdate: (v) => ((live.current = v), setShown(v)) });
      return () => (c.stop(), clearTimeout(id));
    }
    prev.current = value;
    if (reduce) {
      setShown(value);
      live.current = value;
      return;
    }
    const c = animate(from, value, { duration: first ? duration : dur.hero * 0.75, ease, onUpdate: (v) => ((live.current = v), setShown(v)) });
    return () => c.stop();
  }, [value, reduce, flash, duration]);

  const text = format ? format(shown) : money(decimals ? shown : Math.round(shown), currency, { compact, decimals, sign });
  return (
    <span
      className={`tnum inline-block rounded-[6px] transition-[color,background-color] duration-500 ${tone === "up" ? "text-up" : tone === "down" ? "text-down" : ""} ${className}`}
      aria-live="polite"
    >
      {text}
    </span>
  );
}

export function Money({ value, className = "", sign, compact, decimals, tone }: { value: number; className?: string; sign?: boolean; compact?: boolean; decimals?: boolean; tone?: boolean }) {
  const currency = useStore((s) => s.data.settings.currency);
  const color = tone ? (value > 0 ? "text-up" : value < 0 ? "text-down" : "") : "";
  return <span className={`tnum ${color} ${className}`}>{money(value, currency, { sign, compact, decimals })}</span>;
}

export function useMoney() {
  const currency = useStore((s) => s.data.settings.currency);
  return (n: number, o?: Parameters<typeof money>[2]) => money(n, currency, o);
}
