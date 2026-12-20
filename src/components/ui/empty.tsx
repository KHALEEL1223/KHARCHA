"use client";
import { motion, useReducedMotion } from "motion/react";
import { t } from "@/lib/motion";

type Art = "wallet" | "cards" | "list" | "calendar" | "goal" | "people" | "chart" | "tags" | "search";

const S = { stroke: "var(--line-strong)", strokeWidth: 1.5, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function Floating({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.g animate={reduce ? undefined : { y: [0, -3, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut", delay }}>
      {children}
    </motion.g>
  );
}

function Illustration({ art }: { art: Art }) {
  switch (art) {
    case "wallet":
      return (
        <svg viewBox="0 0 160 110" className="h-[110px] w-[160px]">
          <rect x="26" y="34" width="100" height="62" rx="12" {...S} fill="var(--surface)" />
          <path d="M26 50h100" {...S} />
          <rect x="96" y="58" width="38" height="22" rx="8" fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth={1.5} />
          <circle cx="108" cy="69" r="3.5" fill="var(--primary)" />
          <Floating>
            <circle cx="62" cy="22" r="11" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1.5} />
            <path d="M58 22h8M62 18v8" stroke="var(--accent)" strokeWidth={1.5} strokeLinecap="round" />
          </Floating>
        </svg>
      );
    case "cards":
      return (
        <svg viewBox="0 0 160 110" className="h-[110px] w-[160px]">
          <g transform="rotate(-10 80 60)">
            <rect x="30" y="34" width="96" height="60" rx="10" {...S} fill="var(--surface-2)" />
          </g>
          <Floating>
            <rect x="38" y="30" width="96" height="60" rx="10" {...S} fill="var(--surface)" />
            <rect x="50" y="44" width="16" height="12" rx="3" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1.2} />
            <path d="M50 74h28M84 74h12" {...S} />
            <circle cx="114" cy="74" r="6" fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth={1.2} />
          </Floating>
        </svg>
      );
    case "list":
    case "search":
      return (
        <svg viewBox="0 0 160 110" className="h-[110px] w-[160px]">
          <rect x="34" y="14" width="80" height="86" rx="10" {...S} fill="var(--surface)" />
          {[34, 52, 70].map((y, i) => (
            <g key={y}>
              <circle cx="50" cy={y} r="5" fill={i === 0 ? "var(--primary-soft)" : "var(--surface-2)"} stroke={i === 0 ? "var(--primary)" : "var(--line-strong)"} strokeWidth={1.2} />
              <path d={`M62 ${y}h26`} {...S} />
              <path d={`M94 ${y}h8`} {...S} />
            </g>
          ))}
          <Floating>
            {art === "search" ? (
              <g>
                <circle cx="116" cy="70" r="14" fill="var(--bg-elev)" stroke="var(--accent)" strokeWidth={1.8} />
                <path d="M126 80l10 10" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <circle cx="118" cy="84" r="13" fill="var(--accent)" />
                <path d="M113 84h10M118 79v10" stroke="var(--accent-ink)" strokeWidth={1.8} strokeLinecap="round" />
              </g>
            )}
          </Floating>
        </svg>
      );
    case "calendar":
      return (
        <svg viewBox="0 0 160 110" className="h-[110px] w-[160px]">
          <rect x="34" y="22" width="92" height="78" rx="12" {...S} fill="var(--surface)" />
          <path d="M34 42h92M56 14v14M104 14v14" {...S} />
          {[0, 1, 2, 3].map((c) => [0, 1, 2].map((r) => <rect key={`${c}${r}`} x={46 + c * 18} y={52 + r * 14} width="10" height="8" rx="2" fill={c === 2 && r === 1 ? "var(--accent)" : "var(--surface-2)"} />))}
          <Floating delay={0.4}>
            <path d="M118 18a12 12 0 1 1 0 .1" fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth={1.5} />
            <path d="M118 12v7l4 3" stroke="var(--primary)" strokeWidth={1.5} strokeLinecap="round" fill="none" />
          </Floating>
        </svg>
      );
    case "goal":
      return (
        <svg viewBox="0 0 160 110" className="h-[110px] w-[160px]">
          <path d="M52 40h56l-6 58H58z" {...S} fill="var(--surface)" />
          <path d="M48 40h64" {...S} />
          <path d="M60 78h40l-2 20H62z" fill="var(--primary-soft)" />
          <Floating>
            <circle cx="80" cy="22" r="10" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1.5} />
            <path d="M77 22h6" stroke="var(--accent)" strokeWidth={1.5} strokeLinecap="round" />
          </Floating>
          <Floating delay={0.8}>
            <circle cx="104" cy="28" r="6" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1.2} />
          </Floating>
        </svg>
      );
    case "people":
      return (
        <svg viewBox="0 0 160 110" className="h-[110px] w-[160px]">
          <circle cx="58" cy="44" r="14" {...S} fill="var(--surface)" />
          <path d="M34 92c2-16 12-24 24-24s22 8 24 24" {...S} fill="var(--surface)" />
          <circle cx="104" cy="44" r="14" fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth={1.5} />
          <path d="M80 92c2-16 12-24 24-24s22 8 24 24" fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth={1.5} />
          <Floating>
            <rect x="68" y="10" width="26" height="16" rx="8" fill="var(--accent)" />
            <path d="M76 18h10" stroke="var(--accent-ink)" strokeWidth={1.6} strokeLinecap="round" />
          </Floating>
        </svg>
      );
    case "tags":
      return (
        <svg viewBox="0 0 160 110" className="h-[110px] w-[160px]">
          <path d="M40 40h50l22 22-22 22H40z" {...S} fill="var(--surface)" />
          <circle cx="54" cy="62" r="5" {...S} />
          <Floating>
            <path d="M78 22h40l18 18-18 18H78z" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1.5} />
          </Floating>
        </svg>
      );
    case "chart":
    default:
      return (
        <svg viewBox="0 0 160 110" className="h-[110px] w-[160px]">
          <path d="M28 96h108" {...S} />
          {[38, 58, 78, 98].map((x, i) => (
            <rect key={x} x={x} y={96 - [24, 40, 30, 52][i]} width="12" height={[24, 40, 30, 52][i]} rx="3" fill={i === 3 ? "var(--primary-soft)" : "var(--surface-2)"} stroke={i === 3 ? "var(--primary)" : "var(--line-strong)"} strokeWidth={1.2} />
          ))}
          <Floating>
            <path d="M112 40l10-14 10 8" stroke="var(--accent)" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Floating>
        </svg>
      );
  }
}

export function EmptyState({ art, title, body, action, compact }: { art: Art; title: string; body: string; action?: React.ReactNode; compact?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={t.slow} className={`flex flex-col items-center text-center ${compact ? "py-8" : "py-14"}`}>
      <Illustration art={art} />
      <h3 className="display-sm mt-4 text-lg">{title}</h3>
      <p className="mt-1 max-w-[320px] text-[13px] text-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}
