"use client";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { Card } from "@/lib/types";

function NetworkMark({ network }: { network: Card["network"] }) {
  if (network === "mastercard")
    return (
      <svg viewBox="0 0 40 24" className="h-6 w-10" aria-label="Mastercard">
        <circle cx="15" cy="12" r="10" fill="#EB001B" opacity="0.9" />
        <circle cx="25" cy="12" r="10" fill="#F79E1B" opacity="0.9" style={{ mixBlendMode: "screen" }} />
      </svg>
    );
  const label = network === "visa" ? "VISA" : network === "rupay" ? "RuPay" : "AMEX";
  return (
    <span className={`text-[15px] font-bold tracking-wide text-white/90 ${network === "visa" ? "italic" : ""}`} aria-label={label}>
      {label}
    </span>
  );
}

/** Realistic card with a 3D tilt + moving sheen on hover. Only transform/opacity animate. */
export function CardVisual({ card, utilisation, className = "" }: { card: Pick<Card, "name" | "last4" | "network" | "color" | "kind">; utilisation: number | null; className?: string }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const cfg = { stiffness: 220, damping: 22, mass: 0.6 };
  const rx = useSpring(useTransform(my, [0, 1], [8, -8]), cfg);
  const ry = useSpring(useTransform(mx, [0, 1], [-10, 10]), cfg);
  const sheenX = useSpring(useTransform(mx, [0, 1], ["-30%", "30%"]), cfg);
  const sheenO = useSpring(0, cfg);

  return (
    <div className={`[perspective:900px] ${className}`}>
      <motion.div
        onPointerMove={(e) => {
          if (reduce) return;
          const r = e.currentTarget.getBoundingClientRect();
          mx.set((e.clientX - r.left) / r.width);
          my.set((e.clientY - r.top) / r.height);
          sheenO.set(1);
        }}
        onPointerLeave={() => {
          mx.set(0.5);
          my.set(0.5);
          sheenO.set(0);
        }}
        style={{ rotateX: reduce ? 0 : rx, rotateY: reduce ? 0 : ry, background: `linear-gradient(135deg, color-mix(in oklab, ${card.color} 100%, white 8%), color-mix(in oklab, ${card.color} 80%, black 30%))` }}
        className="relative aspect-[1.586] w-full overflow-hidden rounded-[16px] p-5 text-white shadow-[0_18px_40px_-18px_rgb(0_0_0/0.55),inset_0_1px_0_rgb(255_255_255/0.12)] [transform-style:preserve-3d]"
      >
        {/* fine guilloche pattern */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.09]" aria-hidden>
          <defs>
            <pattern id={`p-${card.last4}`} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
              <circle cx="11" cy="11" r="10" fill="none" stroke="white" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#p-${card.last4})`} />
        </svg>
        <motion.div className="pointer-events-none absolute -inset-1/2" style={{ x: sheenX, opacity: sheenO, background: "linear-gradient(115deg, transparent 40%, rgb(255 255 255 / 0.16) 50%, transparent 60%)" }} />
        <div className="relative flex h-full flex-col justify-between" style={{ transform: "translateZ(30px)" }}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-white/60">{card.kind === "credit" ? "Credit" : "Debit"}</p>
              <p className="display-sm mt-0.5 text-[17px] leading-tight">{card.name}</p>
            </div>
            <NetworkMark network={card.network} />
          </div>
          <div className="flex items-end justify-between">
            <div>
              <div className="mb-3 h-7 w-9 rounded-[6px] bg-[linear-gradient(135deg,#e9d39a,#b8954a)] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)]">
                <div className="mx-auto mt-[9px] h-px w-6 bg-black/20" />
                <div className="mx-auto mt-[5px] h-px w-6 bg-black/20" />
              </div>
              <p className="tnum font-mono text-[15px] tracking-[0.18em] text-white/90">•••• •••• •••• {card.last4}</p>
            </div>
          </div>
        </div>
        {utilisation != null && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/25">
            <motion.div className="h-full origin-left" style={{ background: utilisation > 0.8 ? "#f07a62" : utilisation > 0.5 ? "#f5b451" : "#6fdcbe" }} initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, utilisation) }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
          </div>
        )}
      </motion.div>
    </div>
  );
}
