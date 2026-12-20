"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Plus, Sparkles, TriangleAlert, X } from "lucide-react";
import { useStore } from "@/lib/store/store";
import { useInsights, useLookups } from "@/lib/store/selectors";
import { accountBalances, budgetSpent, cardOutstanding, goalSaved, monthlySeries, netBalance, spendByCategory, spendInMonth } from "@/lib/finance/balances";
import { dayLabel, monthKey, monthLabel, shiftMonthKey, today } from "@/lib/format";
import { upcomingBills } from "@/lib/prediction";
import { AnimatedMoney, Money, useMoney } from "@/components/ui/number";
import { Meter, ProgressRing, levelColor } from "@/components/ui/progress";
import { Donut, LineChart, Sparkline } from "@/components/charts/charts";
import { Panel } from "@/components/ui/page";
import { IconTile } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { TxRow } from "@/components/features/tx-row";
import { EmptyState, Skeleton } from "@/components/ui/empty";
import { spring, t } from "@/lib/motion";

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function Dashboard() {
  const status = useStore((s) => s.status);
  if (status !== "ready") return <DashboardSkeleton />;
  return <DashboardView />;
}

function DashboardView() {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const L = useLookups();
  const fmt = useMoney();
  const { forecast, safe, warnings } = useInsights();
  const [selCat, setSelCat] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);

  const cur = monthKey(today());
  const prev = shiftMonthKey(cur, -1);
  const nb = useMemo(() => netBalance(data), [data]);
  const balances = useMemo(() => accountBalances(data), [data]);
  const series = useMemo(() => monthlySeries(data.transactions, 12), [data.transactions]);
  const spent = useMemo(() => spendInMonth(data.transactions, cur), [data.transactions, cur]);
  const spentPrevSamePoint = useMemo(() => {
    const dom = new Date().getDate();
    return data.transactions.filter((t) => t.type === "expense" && monthKey(t.date) === prev && Number(t.date.slice(8)) <= dom).reduce((s, t) => s + t.amount, 0);
  }, [data.transactions, prev]);
  const overall = data.budgets.find((b) => b.scope === "overall");
  const catSpend = useMemo(() => spendByCategory(data.transactions, data.categories, cur), [data.transactions, data.categories, cur]);
  const slices = useMemo(
    () =>
      [...catSpend.entries()]
        .map(([id, v]) => ({ id, value: v, label: L.cat.get(id)?.name ?? "Uncategorised", color: L.cat.get(id)?.color ?? "#8B908A" }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 7),
    [catSpend, L],
  );
  const recent = useMemo(() => {
    const list = selCat ? data.transactions.filter((t) => t.type === "expense" && monthKey(t.date) === cur && L.rootOf(t.categoryId)?.id === selCat) : data.transactions;
    return list.slice(0, 7);
  }, [data.transactions, selCat, L, cur]);
  const bills = useMemo(() => upcomingBills(data.recurring, today(), 21).slice(0, 5), [data.recurring]);
  const netHistory = useMemo(() => {
    // net position at the end of each of the last 8 months (from cash-flow)
    let running = nb.net;
    const out: number[] = [running];
    for (let i = series.length - 1; i > series.length - 8; i--) {
      running -= series[i].income - series[i].spend;
      out.unshift(running);
    }
    return out;
  }, [series, nb.net]);
  const vsPrev = spent - spentPrevSamePoint;
  const activeWarnings = warnings.filter((w) => !dismissed.includes(w.id));

  if (data.accounts.length === 0 && data.transactions.length === 0) {
    return (
      <EmptyState
        art="wallet"
        title="Let's set up your money"
        body="Add the accounts you use, like your bank account, UPI wallet and cash. Then every expense lands in the right place."
        action={
          <Button variant="primary" onClick={() => openSheet({ kind: "accounts" })}>
            <Plus className="size-4" /> Add your first account
          </Button>
        }
      />
    );
  }

  return (
    <div>
      {/* Hero: bare, asymmetric */}
      <section className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-end">
        <div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={t.slow} className="text-[13px] text-muted">
            {greeting()}, {data.settings.name || "there"} · {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          </motion.p>
          <p className="mt-5 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Net balance</p>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <AnimatedMoney value={nb.net} className="display text-[52px] leading-[1] md:text-[68px]" />
            <div className="mb-2 hidden sm:block">
              <Sparkline values={netHistory} width={120} height={36} />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-[13px]">
            <div>
              <p className="text-muted">In accounts</p>
              <AnimatedMoney value={nb.assets} className="text-[16px] font-medium" />
            </div>
            <div>
              <p className="text-muted">Card dues</p>
              <AnimatedMoney value={nb.debt} className="text-[16px] font-medium" />
            </div>
            <div>
              <p className="text-muted">Spent this month</p>
              <span className="flex items-center gap-2">
                <AnimatedMoney value={spent} className="text-[16px] font-medium" />
                {spentPrevSamePoint > 0 && (
                  <span className={`flex items-center text-[12px] ${vsPrev > 0 ? "text-down" : "text-up"}`} title="Compared with the same point last month">
                    {vsPrev > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                    {Math.abs(Math.round((vsPrev / spentPrevSamePoint) * 100))}%
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Safe to spend */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...t.slow, delay: 0.1 }} className="relative overflow-hidden rounded-[18px] border border-white/5 bg-hero p-5 text-hero-ink shadow-md">
          <svg className="pointer-events-none absolute -right-10 -top-10 size-48 opacity-[0.12]" viewBox="0 0 100 100" aria-hidden>
            {[18, 30, 42].map((r) => (
              <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="1" />
            ))}
          </svg>
          {safe.hasBudget ? (
            <div className="relative">
              <p className="text-[12px] font-medium uppercase tracking-[0.1em] opacity-75">Safe to spend today</p>
              <AnimatedMoney value={Math.max(0, safe.leftToday ?? 0)} className="display mt-1 text-[40px] leading-none" />
              <p className="mt-2 text-[12.5px] leading-relaxed opacity-80">
                {(safe.leftToday ?? 0) < 0
                  ? `You've gone ${fmt(Math.abs(safe.leftToday ?? 0))} past today's share. Tomorrow's amount adjusts for it.`
                  : `${fmt(safe.perDay)} a day for the next ${safe.daysLeft} days, after ${fmt(safe.bills)} in bills still due this month.`}
              </p>
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-[11.5px] opacity-80">
                  <span>{fmt(safe.spent)} spent</span>
                  <span>{fmt(safe.budget)} budget</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-black/20">
                  <motion.div className="h-full origin-left rounded-full bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, safe.spent / safe.budget) }} transition={{ ...t.hero, delay: 0.3 }} />
                </div>
              </div>
            </div>
          ) : (
            <div className="relative">
              <p className="text-[12px] font-medium uppercase tracking-[0.1em] opacity-75">Safe to spend today</p>
              <p className="mt-2 text-[14px] leading-relaxed opacity-90">Set a monthly budget and Kharcha will tell you how much you can spend each day, after bills.</p>
              <Button variant="accent" size="sm" className="mt-4" onClick={() => openSheet({ kind: "budgets" })}>
                Set a budget
              </Button>
            </div>
          )}
        </motion.div>
      </section>

      {/* Warnings */}
      <div className="mt-6 flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {activeWarnings.slice(0, 2).map((w) => (
            <motion.div
              key={w.id}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 24, transition: t.base }}
              transition={spring}
              className={`flex items-start gap-3 rounded-[12px] border px-4 py-3 ${w.severity === "danger" ? "border-down/25 bg-down-soft" : "border-warn/25 bg-warn-soft"}`}
              role="status"
            >
              <TriangleAlert className={`mt-0.5 size-4 shrink-0 ${w.severity === "danger" ? "text-down" : "text-warn"}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium">{w.title}</p>
                <p className="text-[12.5px] text-muted">{w.detail}</p>
              </div>
              <Link href="/budgets" className="hidden shrink-0 self-center sm:block rounded-[8px] px-2 py-1 text-[12.5px] font-medium text-ink-2 hover:bg-black/5 dark:hover:bg-white/5">
                Review
              </Link>
              <button onClick={() => setDismissed((d) => [...d, w.id])} aria-label="Dismiss" className="grid size-7 shrink-0 place-items-center self-center rounded-[8px] text-faint hover:bg-black/5 hover:text-ink dark:hover:bg-white/5">
                <X className="size-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-12">
        {/* Cash flow */}
        <Panel
          className="lg:col-span-8"
          title={
            <div>
              <h2 className="text-[14px] font-semibold">Cash flow</h2>
              <p className="text-[12px] text-muted">Money in and out, last 12 months</p>
            </div>
          }
          href="/reports"
        >
          <LineChart
            labels={series.map((s) => monthLabel(s.key))}
            format={(n) => fmt(n, { compact: true })}
            highlightLast
            series={[
              { key: "in", label: "Income", color: "var(--primary)", values: series.map((s) => s.income), area: true },
              { key: "out", label: "Spending", color: "var(--accent)", values: series.map((s) => s.spend) },
            ]}
          />
        </Panel>

        {/* Forecast */}
        <Panel className="lg:col-span-4" pad={false} delay={0.05}>
          <Link href="/forecast" className="group flex h-full flex-col p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[14px] font-semibold">
                <Sparkles className="size-4 text-accent" /> {monthLabel(forecast.targetMonth, "long")} forecast
              </span>
              <ChevronRight className="size-4 text-faint transition-transform group-hover:translate-x-0.5" />
            </div>
            <AnimatedMoney value={forecast.total} className="display mt-4 text-[38px] leading-none" />
            <p className="mt-1.5 text-[12.5px] text-muted">
              Likely <Money value={forecast.low} className="text-ink" /> to <Money value={forecast.high} className="text-ink" />
            </p>
            <RangeBar low={forecast.low} high={forecast.high} point={forecast.total} last={forecast.history.at(-1)?.total} />
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
              <div>
                <p className="flex items-center gap-1.5 text-[11.5px] text-muted">
                  <span className="size-2 rounded-full bg-accent" /> Day-to-day
                </p>
                <Money value={forecast.discretionary} className="text-[15px] font-medium" />
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[11.5px] text-muted">
                  <span className="size-2 rounded-full bg-primary" /> Known bills
                </p>
                <Money value={forecast.recurring} className="text-[15px] font-medium" />
              </div>
            </div>
            <p className="mt-auto pt-4 text-[12.5px] leading-relaxed text-muted">
              <span className="font-medium text-ink-2">{forecast.methodLabel}.</span> {forecast.lowData ? "Limited history, so the range is wider." : `Based on ${forecast.monthsOfHistory} months, plus ${fmt(forecast.recurring)} in known bills.`}
            </p>
          </Link>
        </Panel>

        {/* Category donut */}
        <Panel className="lg:col-span-5" title={`Where it went in ${monthLabel(cur, "short")}`} delay={0.05}>
          {slices.length ? (
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
              <Donut
                slices={slices}
                size={176}
                selected={selCat}
                onSelect={setSelCat}
                center={(a) => (
                  <div>
                    <p className="text-[11px] text-muted">{a ? a.label : "Total"}</p>
                    <p className="tnum text-[17px] font-semibold">{fmt(a ? a.value : spent, { compact: true })}</p>
                    {a && <p className="text-[11px] text-faint">{Math.round((a.value / spent) * 100)}%</p>}
                  </div>
                )}
              />
              <ul className="w-full flex-1 space-y-1">
                {slices.map((s) => {
                  const on = selCat === s.id;
                  return (
                    <li key={s.id}>
                      <button onClick={() => setSelCat(on ? null : s.id)} className={`flex w-full items-center gap-2 rounded-[8px] px-2 py-1.5 text-left text-[12.5px] transition-colors ${on ? "bg-surface-2" : "hover:bg-surface-2"} ${selCat && !on ? "opacity-50" : ""}`}>
                        <span className="size-2 rounded-full" style={{ background: s.color }} />
                        <span className="flex-1 truncate">{s.label}</span>
                        <Money value={s.value} className="text-muted" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <EmptyState compact art="chart" title="No spending yet this month" body="Add an expense and the breakdown appears here." />
          )}
        </Panel>

        {/* Recent */}
        <Panel
          className="lg:col-span-7"
          delay={0.1}
          title={
            <div className="flex items-center gap-2">
              <h2 className="text-[14px] font-semibold">{selCat ? "In this category" : "Recent activity"}</h2>
              <AnimatePresence>
                {selCat && (
                  <motion.button initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring} onClick={() => setSelCat(null)} className="flex h-6 items-center gap-1 rounded-full bg-surface-2 pl-2 pr-1 text-[11.5px]">
                    {L.cat.get(selCat)?.name}
                    <X className="size-3" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          }
          href={selCat ? `/transactions?category=${selCat}` : "/transactions"}
        >
          <motion.ul layout className="-mx-2">
            <AnimatePresence initial={false} mode="popLayout">
              {recent.map((tx) => (
                <motion.li key={tx.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={t.base}>
                  <TxRow tx={tx} compact onClick={() => openSheet({ kind: "transactions", id: tx.id })} />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
          {recent.length === 0 && <EmptyState compact art="list" title="Nothing here yet" body="Press N to add your first expense." />}
        </Panel>

        {/* Budgets */}
        <Panel className="lg:col-span-4" title="Budgets" href="/budgets">
          {data.budgets.length ? (
            <ul className="space-y-4">
              {data.budgets.slice(0, 5).map((b, i) => {
                const s = budgetSpent(b, data, cur);
                const pct = s / b.amount;
                const label = b.scope === "category" ? L.cat.get(b.categoryId ?? "")?.name : b.scope === "account" ? L.acc.get(b.accountId ?? "")?.name : b.name;
                const day = new Date().getDate() / new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
                return (
                  <li key={b.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
                      <span className="truncate font-medium">{label}</span>
                      <span className="tnum shrink-0 text-[12px] text-muted">
                        <span style={{ color: levelColor(pct, b.alertAt) }}>{fmt(s, { compact: true })}</span> / {fmt(b.amount, { compact: true })}
                      </span>
                    </div>
                    <Meter value={pct} warnAt={b.alertAt} marker={day} delay={i * 0.06} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState compact art="chart" title="No budgets yet" body="Budgets warn you before you overspend." action={<Button size="sm" onClick={() => openSheet({ kind: "budgets" })}>Create a budget</Button>} />
          )}
        </Panel>

        {/* Upcoming bills */}
        <Panel className="lg:col-span-4" title="Coming up" href="/recurring" delay={0.05}>
          {bills.length ? (
            <ol className="relative space-y-3 before:absolute before:bottom-2 before:left-[17px] before:top-2 before:w-px before:bg-line">
              {bills.map(({ item, date }, i) => (
                <motion.li key={item.id + date} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ ...t.slow, delay: 0.1 + i * 0.05 }} className="relative flex items-center gap-3">
                  <IconTile name={L.cat.get(item.categoryId ?? "")?.icon ?? "Receipt"} color={L.rootOf(item.categoryId)?.color ?? "#8B908A"} size={36} className="ring-4 ring-surface" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{item.name}</p>
                    <p className="text-[12px] text-muted">{dayLabel(date)}</p>
                  </div>
                  <Money value={item.amount} className="text-[13px] font-medium" />
                </motion.li>
              ))}
            </ol>
          ) : (
            <EmptyState compact art="calendar" title="No bills in the next 3 weeks" body="Add rent, subscriptions and EMIs to see them here." />
          )}
        </Panel>

        {/* Goals */}
        <Panel className="lg:col-span-4" title="Goals" href="/goals" delay={0.1}>
          {data.goals.length ? (
            <ul className="space-y-3">
              {data.goals.slice(0, 3).map((g, i) => {
                const saved = goalSaved(g);
                const pct = saved / g.target;
                return (
                  <li key={g.id} className="flex items-center gap-3">
                    <ProgressRing value={pct} size={44} stroke={4} color={pct >= 1 ? "var(--up)" : g.color} delay={i * 0.08}>
                      <span className="tnum text-[10.5px] font-semibold">{Math.round(pct * 100)}%</span>
                    </ProgressRing>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{g.name}</p>
                      <p className="tnum text-[12px] text-muted">
                        {fmt(saved, { compact: true })} of {fmt(g.target, { compact: true })}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState compact art="goal" title="No goals yet" body="Save towards something specific." action={<Button size="sm" onClick={() => openSheet({ kind: "goals" })}>Start a goal</Button>} />
          )}
        </Panel>

        {/* Accounts strip */}
        <Panel className="lg:col-span-12" title="Accounts & cards" href="/accounts" delay={0.05}>
          <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 scrollbar-none">
            {data.accounts.map((a) => (
              <Link key={a.id} href="/accounts" className="flex min-w-[190px] items-center gap-3 rounded-[12px] border border-line p-3 transition-colors hover:border-line-strong hover:bg-surface-2">
                <IconTile name={a.icon} color={a.color} />
                <div>
                  <p className="text-[12.5px] text-muted">{a.name}</p>
                  <AnimatedMoney value={balances.get(a.id) ?? 0} className="text-[15px] font-medium" />
                </div>
              </Link>
            ))}
            {data.cards
              .filter((c) => c.kind === "credit")
              .map((c) => {
                const out = cardOutstanding(c, data.transactions);
                return (
                  <Link key={c.id} href="/accounts" className="flex min-w-[210px] items-center gap-3 rounded-[12px] border border-line p-3 transition-colors hover:border-line-strong hover:bg-surface-2">
                    <span className="h-7 w-10 shrink-0 rounded-[5px]" style={{ background: c.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] text-muted">
                        {c.name} •• {c.last4}
                      </p>
                      <p className="tnum text-[15px] font-medium">{fmt(out)} due</p>
                      <Meter value={out / c.creditLimit} height={3} className="mt-1.5" warnAt={0.5} />
                    </div>
                  </Link>
                );
              })}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function RangeBar({ low, high, point, last }: { low: number; high: number; point: number; last?: number }) {
  const min = Math.min(low, last ?? low) * 0.92;
  const max = Math.max(high, last ?? high) * 1.04;
  const x = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <div className="relative mt-5 h-10" aria-hidden>
      <div className="absolute inset-x-0 top-3 h-1.5 rounded-full bg-surface-2" />
      <motion.div className="absolute top-3 h-1.5 rounded-full bg-accent/40" style={{ left: `${x(low)}%`, width: `${x(high) - x(low)}%`, originX: 0 }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...t.hero, delay: 0.2 }} />
      <motion.div className="absolute top-[7px] size-3.5 -translate-x-1/2 rounded-full border-2 border-surface bg-accent shadow-sm" style={{ left: `${x(point)}%` }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 0.6 }} />
      {last != null && (
        <div className="absolute top-1.5 -translate-x-1/2 text-center" style={{ left: `${x(last)}%` }}>
          <div className="mx-auto h-4 w-px bg-ink/40" />
          <p className="mt-0.5 whitespace-nowrap text-[10px] text-faint">last month</p>
        </div>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-end">
        <div>
          <Skeleton className="h-4 w-64" />
          <Skeleton className="mt-6 h-3 w-24" />
          <Skeleton className="mt-3 h-16 w-80" />
          <div className="mt-5 flex gap-8">
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-28" />
          </div>
        </div>
        <Skeleton className="h-[190px] rounded-[18px]" />
      </div>
      <div className="mt-8 grid gap-5 lg:grid-cols-12">
        <Skeleton className="h-[300px] rounded-[16px] lg:col-span-8" />
        <Skeleton className="h-[300px] rounded-[16px] lg:col-span-4" />
        <Skeleton className="h-[280px] rounded-[16px] lg:col-span-5" />
        <Skeleton className="h-[280px] rounded-[16px] lg:col-span-7" />
      </div>
    </div>
  );
}
