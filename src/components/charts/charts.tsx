"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { dur, ease, t } from "@/lib/motion";

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  return (steps.find((s) => n <= s) ?? 10) * p;
}

function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[Math.max(0, i - 1)];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const [x3, y3] = pts[Math.min(pts.length - 1, i + 2)];
    const k = 0.18;
    d += ` C${x1 + (x2 - x0) * k},${y1 + (y2 - y0) * k} ${x2 - (x3 - x1) * k},${y2 - (y3 - y1) * k} ${x2},${y2}`;
  }
  return d;
}

export interface LineSeries {
  key: string;
  label: string;
  color: string;
  values: (number | null)[];
  area?: boolean;
  dashed?: boolean;
}

/**
 * Line/area chart with crosshair + animated tooltip.
 * `band` draws a shaded confidence range for the points where it is defined (used for the forecast).
 */
export function LineChart({
  labels,
  series,
  band,
  height = 220,
  format,
  highlightLast,
  yTicks = 4,
}: {
  labels: string[];
  series: LineSeries[];
  band?: { low: (number | null)[]; high: (number | null)[]; color: string };
  height?: number;
  format: (n: number) => string;
  highlightLast?: boolean;
  yTicks?: number;
}) {
  const [ref, { w }] = useSize<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 8, r: 8, t: 12, b: 26 };
  const H = height;
  const innerW = Math.max(0, w - pad.l - pad.r);
  const innerH = H - pad.t - pad.b;
  const all = [...series.flatMap((s) => s.values), ...(band?.high ?? [])].filter((v): v is number => v != null);
  const step = niceMax((Math.max(1, ...all) * 1.05) / yTicks);
  const max = step * yTicks;
  const x = (i: number) => pad.l + (labels.length <= 1 ? innerW / 2 : (i / (labels.length - 1)) * innerW);
  const y = (v: number) => pad.t + innerH - (v / max) * innerH;

  const paths = useMemo(
    () =>
      series.map((s) => {
        const segs: [number, number][][] = [];
        let cur: [number, number][] = [];
        s.values.forEach((v, i) => {
          if (v == null) {
            if (cur.length) segs.push(cur);
            cur = [];
          } else cur.push([x(i), y(v)]);
        });
        if (cur.length) segs.push(cur);
        return { s, segs };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, w, max, labels.length],
  );

  const bandPath = useMemo(() => {
    if (!band) return "";
    const idx = band.low.map((v, i) => (v != null && band.high[i] != null ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return "";
    const top = idx.map((i) => [x(i), y(band.high[i]!)] as [number, number]);
    const bot = idx.map((i) => [x(i), y(band.low[i]!)] as [number, number]).reverse();
    return `M${top.map((p) => p.join(",")).join(" L")} L${bot.map((p) => p.join(",")).join(" L")} Z`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [band, w, max]);

  function onMove(e: React.PointerEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const px = e.clientX - rect.left - pad.l;
    const i = Math.round((px / Math.max(1, innerW)) * (labels.length - 1));
    setHover(Math.max(0, Math.min(labels.length - 1, i)));
  }

  const ticks = Array.from({ length: yTicks + 1 }, (_, i) => step * i);
  const labelEvery = Math.ceil(labels.length / Math.max(1, Math.floor(innerW / 56)));

  return (
    <div ref={ref} className="relative w-full min-w-0 select-none" style={{ height: H }} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
      {w > 0 && (
        <svg width={w} height={H} className="overflow-visible" role="img" aria-label={series.map((s) => s.label).join(", ") + " chart"}>
          <defs>
            {series.filter((s) => s.area).map((s) => (
              <linearGradient key={s.key} id={`g-${s.key}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray={v === 0 ? undefined : "2 4"} />
              {v > 0 && (
                <text x={pad.l} y={y(v) - 5} className="fill-[var(--faint)] text-[10px] tnum">
                  {format(v)}
                </text>
              )}
            </g>
          ))}
          {bandPath && <motion.path d={bandPath} fill={band!.color} initial={{ opacity: 0 }} animate={{ opacity: 0.16 }} transition={{ duration: dur.hero, delay: reduce ? 0 : 0.5 }} />}
          {paths.map(({ s, segs }) =>
            segs.map((seg, si) => {
              const d = smoothPath(seg);
              return (
                <g key={s.key + si}>
                  {s.area && seg.length > 1 && (
                    <motion.path d={`${d} L${seg.at(-1)![0]},${y(0)} L${seg[0][0]},${y(0)} Z`} fill={`url(#g-${s.key})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: dur.hero, ease, delay: reduce ? 0 : 0.3 }} />
                  )}
                  <motion.path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeDasharray={s.dashed ? "5 5" : undefined}
                    initial={s.dashed ? { opacity: 0 } : { pathLength: reduce ? 1 : 0 }}
                    animate={s.dashed ? { opacity: 1 } : { pathLength: 1 }}
                    transition={{ duration: reduce ? 0 : dur.hero, ease, delay: s.dashed ? dur.hero * 0.8 : 0 }}
                  />
                </g>
              );
            }),
          )}
          {highlightLast &&
            series.map((s) => {
              const i = s.values.length - 1;
              const v = s.values[i];
              if (v == null) return null;
              return (
                <motion.circle key={s.key} cx={x(i)} cy={y(v)} r={4} fill="var(--bg-elev)" stroke={s.color} strokeWidth={2} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...t.slow, delay: reduce ? 0 : dur.hero }} />
              );
            })}
          {labels.map((l, i) =>
            i % labelEvery === 0 || i === labels.length - 1 ? (
              <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className={`text-[10.5px] ${hover === i ? "fill-[var(--ink)]" : "fill-[var(--faint)]"}`}>
                {l}
              </text>
            ) : null,
          )}
          <AnimatePresence>
            {hover != null && (
              <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.fast}>
                <motion.line animate={{ x1: x(hover), x2: x(hover) }} transition={t.fast} y1={pad.t} y2={pad.t + innerH} stroke="var(--line-strong)" />
                {series.map((s) =>
                  s.values[hover] != null ? <motion.circle key={s.key} r={3.5} fill={s.color} stroke="var(--bg-elev)" strokeWidth={2} animate={{ cx: x(hover), cy: y(s.values[hover]!) }} transition={t.fast} /> : null,
                )}
              </motion.g>
            )}
          </AnimatePresence>
        </svg>
      )}
      <AnimatePresence>
        {hover != null && w > 0 && (
          <motion.div
            className="pointer-events-none absolute top-0 z-10 min-w-[140px] rounded-[10px] border border-line bg-bg-elev/95 px-3 py-2 text-[12px] shadow-md backdrop-blur"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, x: Math.min(Math.max(0, x(hover) - 70), w - 150) }}
            exit={{ opacity: 0 }}
            transition={t.fast}
          >
            <div className="mb-1 font-medium text-ink">{labels[hover]}</div>
            {series.map((s) =>
              s.values[hover] != null ? (
                <div key={s.key} className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5 text-muted">
                    <span className="size-2 rounded-full" style={{ background: s.color }} />
                    {s.label}
                  </span>
                  <span className="tnum font-medium text-ink">{format(s.values[hover]!)}</span>
                </div>
              ) : null,
            )}
            {band && band.low[hover] != null && (
              <div className="mt-1 border-t border-line pt-1 text-muted">
                Likely range <span className="tnum text-ink">{format(band.low[hover]!)}</span> – <span className="tnum text-ink">{format(band.high[hover]!)}</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function BarChart({
  labels,
  groups,
  height = 220,
  format,
  activeIndex,
}: {
  labels: string[];
  groups: { key: string; label: string; color: string; values: number[] }[];
  height?: number;
  format: (n: number) => string;
  activeIndex?: number;
}) {
  const [ref, { w }] = useSize<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 4, r: 4, t: 12, b: 26 };
  const innerW = Math.max(0, w - pad.l - pad.r);
  const innerH = height - pad.t - pad.b;
  const max = niceMax(Math.max(1, ...groups.flatMap((g) => g.values)) * 1.05);
  const slot = innerW / Math.max(1, labels.length);
  const gap = Math.min(4, slot * 0.06);
  const barW = Math.max(3, Math.min(22, (slot * 0.64 - gap * (groups.length - 1)) / groups.length));
  const labelEvery = Math.ceil(labels.length / Math.max(1, Math.floor(innerW / 44)));
  return (
    <div ref={ref} className="relative w-full min-w-0 select-none" style={{ height }} onPointerLeave={() => setHover(null)}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={groups.map((g) => g.label).join(" vs ") + " bar chart"}>
          {[0, 0.5, 1].map((f) => (
            <line key={f} x1={pad.l} x2={w - pad.r} y1={pad.t + innerH * (1 - f)} y2={pad.t + innerH * (1 - f)} stroke="var(--line)" strokeDasharray={f ? "2 4" : undefined} />
          ))}
          {labels.map((l, i) => {
            const cx = pad.l + slot * i + slot / 2;
            const total = groups.length * barW + (groups.length - 1) * gap;
            const dim = (hover != null && hover !== i) || (activeIndex != null && hover == null && activeIndex !== i);
            return (
              <g key={l + i} onPointerEnter={() => setHover(i)}>
                <rect x={pad.l + slot * i} y={pad.t} width={slot} height={innerH} fill={hover === i ? "var(--surface-2)" : "transparent"} rx={6} className="transition-[fill] duration-150" />
                {groups.map((g, gi) => {
                  const h = (g.values[i] / max) * innerH;
                  return (
                    <motion.rect
                      key={g.key}
                      x={cx - total / 2 + gi * (barW + gap)}
                      width={barW}
                      y={pad.t + innerH - h}
                      height={Math.max(0, h)}
                      rx={Math.min(4, barW / 2)}
                      fill={g.color}
                      style={{ originY: 1, transformBox: "fill-box" }}
                      initial={{ scaleY: reduce ? 1 : 0 }}
                      animate={{ scaleY: 1, opacity: dim ? 0.45 : 1 }}
                      transition={{ scaleY: { duration: reduce ? 0 : dur.hero, ease, delay: reduce ? 0 : i * 0.025 }, opacity: t.fast }}
                    />
                  );
                })}
                {(i % labelEvery === 0 || i === labels.length - 1) && (
                  <text x={cx} y={height - 6} textAnchor="middle" className={`text-[10.5px] ${hover === i || activeIndex === i ? "fill-[var(--ink)]" : "fill-[var(--faint)]"}`}>
                    {l}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <AnimatePresence>
        {hover != null && w > 0 && (
          <motion.div
            className="pointer-events-none absolute top-0 z-10 min-w-[150px] rounded-[10px] border border-line bg-bg-elev/95 px-3 py-2 text-[12px] shadow-md backdrop-blur"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, x: Math.min(Math.max(0, pad.l + slot * hover + slot / 2 - 75), w - 160) }}
            exit={{ opacity: 0 }}
            transition={t.fast}
          >
            <div className="mb-1 font-medium text-ink">{labels[hover]}</div>
            {groups.map((g) => (
              <div key={g.key} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-muted">
                  <span className="size-2 rounded-full" style={{ background: g.color }} />
                  {g.label}
                </span>
                <span className="tnum font-medium text-ink">{format(g.values[hover])}</span>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

/** Donut with sweeping segments; hover lifts a segment, click selects (used to filter lists). */
export function Donut({
  slices,
  size = 200,
  thickness = 22,
  selected,
  onSelect,
  center,
}: {
  slices: DonutSlice[];
  size?: number;
  thickness?: number;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  center?: (active: DonutSlice | null) => React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<string | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - thickness) / 2 - 4;
  const C = 2 * Math.PI * r;
  const gapLen = slices.length > 1 ? 3 : 0;
  let acc = 0;
  const active = slices.find((s) => s.id === (hover ?? selected)) ?? null;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label="Category breakdown">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={thickness} />
        {slices.map((s, i) => {
          const len = (s.value / total) * C;
          const offset = acc;
          acc += len;
          const isActive = active?.id === s.id;
          const dim = active && !isActive;
          return (
            <motion.circle
              key={s.id}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeLinecap="butt"
              tabIndex={onSelect ? 0 : -1}
              role={onSelect ? "button" : undefined}
              aria-label={`${s.label}: ${Math.round((s.value / total) * 100)}%`}
              aria-pressed={selected === s.id}
              className="cursor-pointer outline-none"
              strokeDasharray={`${Math.max(0, len - gapLen)} ${C}`}
              initial={{ strokeDashoffset: reduce ? -offset : -offset + len, opacity: 0 }}
              animate={{ strokeDashoffset: -offset, opacity: dim ? 0.35 : 1, strokeWidth: isActive ? thickness + 6 : thickness }}
              transition={{ strokeDashoffset: { duration: reduce ? 0 : dur.hero, ease, delay: reduce ? 0 : 0.1 + i * 0.06 }, opacity: t.fast, strokeWidth: t.base }}
              onPointerEnter={() => setHover(s.id)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(s.id)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect?.(selected === s.id ? null : s.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect?.(selected === s.id ? null : s.id))}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{center?.(active)}</div>
    </div>
  );
}

export function Sparkline({ values, color = "var(--primary)", width = 96, height = 28 }: { values: number[]; color?: string; width?: number; height?: number }) {
  const reduce = useReducedMotion();
  if (values.length < 2) return <svg width={width} height={height} />;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 4) + 2, height - 3 - ((v - min) / (max - min || 1)) * (height - 6)] as [number, number]);
  return (
    <svg width={width} height={height} aria-hidden>
      <motion.path d={smoothPath(pts)} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduce ? 0 : dur.hero, ease }} />
      <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={2.5} fill={color} />
    </svg>
  );
}
