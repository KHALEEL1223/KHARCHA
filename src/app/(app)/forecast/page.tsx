"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { ChevronDown, Info, Sparkles, TriangleAlert } from "lucide-react";
import { useStore } from "@/lib/store/store";
import { useInsights, useLookups } from "@/lib/store/selectors";
import { monthLabel } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/page";
import { LineChart } from "@/components/charts/charts";
import { IconTile } from "@/components/ui/icon";
import { AnimatedMoney, Money, useMoney } from "@/components/ui/number";
import { Meter } from "@/components/ui/progress";
import { EmptyState, Skeleton } from "@/components/ui/empty";
import { t } from "@/lib/motion";

export default function ForecastPage() {
  const status = useStore((s) => s.status);
  const mode = useStore((s) => s.mode);
  const hasServer = useStore((s) => !!s.serverForecast);
  const { forecast: f, safe, warnings } = useInsights();
  const L = useLookups();
  const fmt = useMoney();
  const [how, setHow] = useState(false);
  if (status !== "ready") return <Skeleton className="h-[480px] rounded-[16px]" />;

  const hist = f.history.slice(-12);
  // history (complete months) → this month (projected) → next month (forecast)
  const labels = [...hist.map((h) => monthLabel(h.key)), `${monthLabel(f.thisMonth.key)}*`, monthLabel(f.targetMonth)];
  const n = hist.length;
  const at = (i: number, v: number) => (i === n - 1 ? v : null);
  const proj = f.thisMonth.projected;
  const p = f.components;
  const maxCat = Math.max(1, ...f.categories.map((c) => c.high));

  if (f.monthsOfHistory === 0 && f.thisMonth.spent === 0)
    return (
      <div>
        <PageHeader title="Forecast" />
        <EmptyState art="chart" title="Not enough to forecast yet" body="Add a few expenses. Kharcha starts with your daily pace and gets sharper after each month." />
      </div>
    );

  return (
    <div>
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-accent" /> Forecast for {monthLabel(f.targetMonth, "long")}
          </span>
        }
        title={<AnimatedMoney value={f.total} className="display" />}
        sub={
          <>
            Likely between <Money value={f.low} className="text-ink" /> and <Money value={f.high} className="text-ink" /> (80% range). Method: <span className="font-medium text-ink">{f.methodLabel}</span>
            {mode === "server" && hasServer ? ", computed on the server." : "."}
          </>
        }
      />

      {f.lowData && (
        <div className="mb-5 flex gap-3 rounded-[12px] border border-warn/25 bg-warn-soft px-4 py-3 text-[13px]">
          <Info className="mt-0.5 size-4 shrink-0 text-warn" />
          <p>
            Only {f.monthsOfHistory} full month{f.monthsOfHistory === 1 ? "" : "s"} of history, so this falls back to {f.method === "run-rate" ? "your daily pace" : "a simple average"} and the range is wider. It switches to a trend model after 3 months.
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-8" title="History and forecast">
          <LineChart
            labels={labels}
            height={320}
            format={(v) => fmt(v, { compact: true })}
            series={[
              { key: "actual", label: "Spent", color: "var(--primary)", values: [...hist.map((h) => h.total), null, null], area: true },
              { key: "fc", label: "Projected / forecast", color: "var(--accent)", values: [...hist.map((h, i) => at(i, h.total)), proj, f.total], dashed: true },
            ]}
            band={{ low: [...hist.map(() => null), proj, f.low], high: [...hist.map(() => null), proj, f.high], color: "var(--accent)" }}
          />
          <div className="mt-3 flex flex-wrap gap-4 text-[12px] text-muted">
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-primary" /> Actual spending</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded border-t-2 border-dashed border-accent" /> Forecast</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-accent/20" /> Likely range</span>
            <span>* this month, projected from your pace</span>
          </div>
        </Panel>

        <Panel className="lg:col-span-4" title="Why this number" delay={0.05}>
          <ol className="space-y-3">
            {f.why.map((w, i) => (
              <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ ...t.slow, delay: 0.15 + i * 0.08 }} className="flex gap-3 text-[13px] leading-relaxed">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-surface-2 text-[11px] font-semibold text-muted">{i + 1}</span>
                <span className="text-ink-2">{w}</span>
              </motion.li>
            ))}
          </ol>
          <div className="mt-5 rounded-[12px] bg-surface-2/70 p-3 font-mono text-[12px] leading-6 text-ink-2">
            {p.wma != null && <div className="flex justify-between"><span>weighted average</span><span className="tnum">{fmt(p.wma)}</span></div>}
            {p.trend != null && <div className="flex justify-between"><span>+ damped trend</span><span className="tnum">{fmt(p.trend)}</span></div>}
            {p.seasonal != null && <div className="flex justify-between"><span>× season</span><span className="tnum">{p.seasonal.toFixed(2)}</span></div>}
            {p.average != null && <div className="flex justify-between"><span>average</span><span className="tnum">{fmt(p.average)}</span></div>}
            {p.runRate != null && <div className="flex justify-between"><span>daily pace × 30</span><span className="tnum">{fmt(p.runRate * 30)}</span></div>}
            <div className="flex justify-between"><span>+ known bills</span><span className="tnum">{fmt(f.recurring)}</span></div>
            <div className="mt-1 flex justify-between border-t border-line pt-1 font-semibold text-ink"><span>= forecast</span><span className="tnum">{fmt(f.total)}</span></div>
          </div>
        </Panel>

        <Panel className="lg:col-span-7" title="By category" delay={0.05}>
          <div className="mb-2 grid grid-cols-[1fr_80px_90px] gap-3 px-1 text-[11px] uppercase tracking-[0.06em] text-faint sm:grid-cols-[1fr_90px_160px_90px]">
            <span>Category</span>
            <span className="text-right">Last month</span>
            <span className="hidden sm:block">Range</span>
            <span className="text-right">Forecast</span>
          </div>
          <ul>
            {f.categories.filter((c) => c.forecast > 0 || c.lastMonth > 0).slice(0, 10).map((c, i) => {
              const cat = L.cat.get(c.categoryId);
              const delta = c.lastMonth ? (c.forecast - c.lastMonth) / c.lastMonth : 0;
              return (
                <motion.li key={c.categoryId} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...t.slow, delay: i * 0.04 }} className="grid grid-cols-[1fr_80px_90px] items-center gap-3 rounded-[10px] px-1 py-2 hover:bg-surface-2 sm:grid-cols-[1fr_90px_160px_90px]">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <IconTile name={cat?.icon} color={cat?.color ?? "#8B908A"} size={30} />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium">{cat?.name ?? "Uncategorised"}</span>
                      {c.recurring > 0 && <span className="block text-[11px] text-faint">incl. {fmt(c.recurring)} bills</span>}
                    </span>
                  </span>
                  <Money value={c.lastMonth} className="text-right text-[12.5px] text-muted" />
                  <span className="relative hidden h-2 rounded-full bg-surface-2 sm:block" aria-hidden>
                    <motion.span className="absolute inset-y-0 rounded-full bg-accent/35" style={{ left: `${(c.low / maxCat) * 100}%`, width: `${((c.high - c.low) / maxCat) * 100}%`, originX: 0 }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...t.hero, delay: 0.1 + i * 0.04 }} />
                    <motion.span className="absolute -top-0.5 size-3 -translate-x-1/2 rounded-full border-2 border-surface bg-accent" style={{ left: `${(c.forecast / maxCat) * 100}%` }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...t.slow, delay: 0.5 + i * 0.04 }} />
                  </span>
                  <span className="text-right">
                    <Money value={c.forecast} className="text-[13px] font-medium" />
                    {Math.abs(delta) >= 0.05 && <span className={`block text-[11px] ${delta > 0 ? "text-down" : "text-up"}`}>{delta > 0 ? "▲" : "▼"} {Math.abs(Math.round(delta * 100))}%</span>}
                  </span>
                </motion.li>
              );
            })}
          </ul>
        </Panel>

        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          <Panel title={`Rest of ${monthLabel(f.thisMonth.key, "long")}`} delay={0.1}>
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[12px] text-muted">Spent so far</p>
                <AnimatedMoney value={f.thisMonth.spent} className="text-[22px] font-semibold" />
              </div>
              <div className="text-right">
                <p className="text-[12px] text-muted">On track to finish at</p>
                <AnimatedMoney value={f.thisMonth.projected} className="text-[22px] font-semibold" />
              </div>
            </div>
            <Meter value={f.thisMonth.spent / Math.max(1, f.thisMonth.projected)} color="var(--primary)" marker={f.thisMonth.dayOfMonth / f.thisMonth.daysInMonth} className="mt-3" height={8} />
            <p className="mt-2 text-[12px] text-muted">
              Day {f.thisMonth.dayOfMonth} of {f.thisMonth.daysInMonth}. Projection = spent so far + your daily pace for the days left + bills still due.
            </p>
            {safe.hasBudget && (
              <div className="mt-4 rounded-[12px] bg-primary-soft p-3">
                <p className="text-[12px] text-muted">Safe to spend each day</p>
                <p className="text-[18px] font-semibold text-primary">
                  <Money value={Math.max(0, safe.perDay)} />
                </p>
                <p className="text-[12px] text-muted">
                  ({fmt(safe.budget)} budget − {fmt(safe.spent - safe.spentToday)} spent before today − {fmt(safe.bills)} bills) ÷ {safe.daysLeft} days
                </p>
              </div>
            )}
          </Panel>
          <Panel title="Early warnings" delay={0.15}>
            {warnings.length ? (
              <ul className="space-y-2.5">
                {warnings.map((w) => (
                  <li key={w.id} className="flex gap-2.5 text-[13px]">
                    <TriangleAlert className={`mt-0.5 size-4 shrink-0 ${w.severity === "danger" ? "text-down" : "text-warn"}`} />
                    <div>
                      <p className="font-medium">{w.title}</p>
                      <p className="text-[12px] text-muted">{w.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-muted">Every budget is on pace. Nice.</p>
            )}
          </Panel>
        </div>

        <Panel className="lg:col-span-12" pad={false} delay={0.05}>
          <button onClick={() => setHow(!how)} aria-expanded={how} className="flex w-full items-center justify-between p-5 text-left">
            <span className="text-[14px] font-semibold">How the forecast works</span>
            <motion.span animate={{ rotate: how ? 180 : 0 }} transition={t.base}>
              <ChevronDown className="size-4 text-muted" />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {how && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={t.slow} className="overflow-hidden">
                <div className="grid gap-6 px-5 pb-6 text-[13px] leading-relaxed text-ink-2 md:grid-cols-4">
                  <div>
                    <p className="mb-1 font-semibold text-ink">1. Split known from unknown</p>
                    Bills linked to a recurring item (rent, EMIs, subscriptions) are taken out and added back exactly, using their due dates next month.
                  </div>
                  <div>
                    <p className="mb-1 font-semibold text-ink">2. Weighted moving average</p>
                    The last 3 months of day-to-day spending, weighted 3:2:1 so recent months count more.
                  </div>
                  <div>
                    <p className="mb-1 font-semibold text-ink">3. Trend and season</p>
                    A least-squares trend over 6 months, halved to avoid overreacting. With 13+ months, a seasonal factor from the same month last year.
                  </div>
                  <div>
                    <p className="mb-1 font-semibold text-ink">4. Honest range</p>
                    The model is back-tested on your own history. The 80% range is ±1.28 × the typical error, and widens when data is thin.
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Panel>
      </div>
    </div>
  );
}
