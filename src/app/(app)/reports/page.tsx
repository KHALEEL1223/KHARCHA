"use client";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store/store";
import { useLookups } from "@/lib/store/selectors";
import { monthKey, monthLabel, shiftMonthKey, today } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/page";
import { BarChart, Donut, LineChart } from "@/components/charts/charts";
import { Segmented } from "@/components/ui/field";
import { IconTile } from "@/components/ui/icon";
import { Money, useMoney } from "@/components/ui/number";
import { EmptyState, Skeleton } from "@/components/ui/empty";
import { t } from "@/lib/motion";

type Period = "6" | "12" | "years";

export default function ReportsPage() {
  const status = useStore((s) => s.status);
  const data = useStore((s) => s.data);
  const L = useLookups();
  const fmt = useMoney();
  const [period, setPeriod] = useState<Period>("12");
  const [hidden, setHidden] = useState<string[]>([]);

  const buckets = useMemo(() => {
    if (period === "years") {
      const years = [...new Set(data.transactions.map((t) => t.date.slice(0, 4)))].sort();
      return years.map((y) => ({ key: y, label: y, match: (d: string) => d.startsWith(y) }));
    }
    const n = Number(period);
    const end = monthKey(today());
    return Array.from({ length: n }, (_, i) => shiftMonthKey(end, i - n + 1)).map((k) => ({ key: k, label: monthLabel(k), match: (d: string) => d.startsWith(k) }));
  }, [period, data.transactions]);

  const agg = useMemo(() => {
    const idx = new Map(buckets.map((b, i) => [b.key, i]));
    const keyOf = (d: string) => (period === "years" ? d.slice(0, 4) : d.slice(0, 7));
    const spend = buckets.map(() => 0);
    const income = buckets.map(() => 0);
    const byCat = new Map<string, number[]>();
    const byAcc = new Map<string, number>();
    const byPayee = new Map<string, { total: number; count: number }>();
    for (const t of data.transactions) {
      const i = idx.get(keyOf(t.date));
      if (i === undefined) continue;
      if (t.type === "income") income[i] += t.amount;
      if (t.type !== "expense") continue;
      spend[i] += t.amount;
      const c = L.rootOf(t.categoryId)?.id ?? "uncategorised";
      if (!byCat.has(c)) byCat.set(c, buckets.map(() => 0));
      byCat.get(c)![i] += t.amount;
      const a = t.cardId ?? t.accountId ?? "unknown";
      byAcc.set(a, (byAcc.get(a) ?? 0) + t.amount);
      const p = t.payeeId ? L.payee.get(t.payeeId)?.name : t.note || null;
      if (p) {
        const e = byPayee.get(p) ?? { total: 0, count: 0 };
        e.total += t.amount;
        e.count++;
        byPayee.set(p, e);
      }
    }
    const cats = [...byCat.entries()].map(([id, vals]) => ({ id, vals, total: vals.reduce((a, b) => a + b, 0) })).sort((a, b) => b.total - a.total);
    return { spend, income, cats, byAcc: [...byAcc.entries()].sort((a, b) => b[1] - a[1]), payees: [...byPayee.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 8) };
  }, [buckets, data.transactions, L, period]);

  if (status !== "ready") return <Skeleton className="h-[480px] rounded-[16px]" />;
  if (!data.transactions.length) return <div><PageHeader title="Reports" /><EmptyState art="chart" title="No data to report on" body="Reports fill in as you add transactions." /></div>;

  const totalSpend = agg.spend.reduce((a, b) => a + b, 0);
  const totalIncome = agg.income.reduce((a, b) => a + b, 0);
  const avg = totalSpend / Math.max(1, agg.spend.filter((v) => v > 0).length);
  const savingsRate = totalIncome ? (totalIncome - totalSpend) / totalIncome : 0;
  const topCats = agg.cats.slice(0, 6);
  const maxAcc = Math.max(1, ...agg.byAcc.map(([, v]) => v));
  const maxPayee = Math.max(1, ...agg.payees.map(([, v]) => v.total));
  const accName = (id: string) => L.acc.get(id)?.name ?? (L.card.get(id) ? `${L.card.get(id)!.name} •• ${L.card.get(id)!.last4}` : "Unknown");
  const accColor = (id: string) => L.acc.get(id)?.color ?? L.card.get(id)?.color ?? "#8B908A";

  return (
    <div>
      <PageHeader
        title="Reports"
        sub="Where the money went, and how it's changing."
        actions={<Segmented value={period} onChange={setPeriod} options={[{ value: "6", label: "6 months" }, { value: "12", label: "12 months" }, { value: "years", label: "By year" }]} />}
      />
      <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.05 } } }} className="mb-6 grid grid-cols-2 gap-x-8 gap-y-4 md:grid-cols-4">
        {[
          { l: "Total spent", v: <Money value={totalSpend} /> },
          { l: "Total income", v: <Money value={totalIncome} className="text-up" /> },
          { l: period === "years" ? "Average year" : "Average month", v: <Money value={avg} /> },
          { l: "Savings rate", v: <span className={`tnum ${savingsRate >= 0 ? "text-up" : "text-down"}`}>{Math.round(savingsRate * 100)}%</span> },
        ].map((s) => (
          <motion.div key={s.l} variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: t.slow } }}>
            <p className="text-[12px] text-muted">{s.l}</p>
            <p className="display text-[28px] leading-tight">{s.v}</p>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-12" title="Income vs spending" key={"ie" + period}>
          <BarChart
            labels={buckets.map((b) => b.label)}
            height={240}
            format={(v) => fmt(v)}
            activeIndex={buckets.length - 1}
            groups={[
              { key: "in", label: "Income", color: "var(--primary)", values: agg.income },
              { key: "out", label: "Spending", color: "var(--accent)", values: agg.spend },
            ]}
          />
        </Panel>

        <Panel
          className="lg:col-span-8"
          key={"ct" + period}
          title={
            <div>
              <h2 className="text-[14px] font-semibold">Category trends</h2>
              <p className="text-[12px] text-muted">Tap a category to hide or show it</p>
            </div>
          }
        >
          <div className="mb-4 flex flex-wrap gap-1.5">
            {topCats.map((c) => {
              const cat = L.cat.get(c.id);
              const off = hidden.includes(c.id);
              return (
                <button key={c.id} aria-pressed={!off} onClick={() => setHidden(off ? hidden.filter((x) => x !== c.id) : [...hidden, c.id])} className={`flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-all ${off ? "border-line text-faint" : "border-line-strong bg-surface text-ink"}`}>
                  <span className="size-2 rounded-full transition-opacity" style={{ background: cat?.color ?? "#8B908A", opacity: off ? 0.3 : 1 }} />
                  {cat?.name ?? "Uncategorised"}
                </button>
              );
            })}
          </div>
          <LineChart
            labels={buckets.map((b) => b.label)}
            height={240}
            format={(v) => fmt(v, { compact: true })}
            series={topCats.filter((c) => !hidden.includes(c.id)).map((c) => ({ key: c.id, label: L.cat.get(c.id)?.name ?? "Other", color: L.cat.get(c.id)?.color ?? "#8B908A", values: c.vals }))}
          />
        </Panel>

        <Panel className="lg:col-span-4" title="Share of spending" key={"sh" + period} delay={0.05}>
          <div className="flex justify-center">
            <Donut
              size={200}
              slices={agg.cats.slice(0, 8).map((c) => ({ id: c.id, label: L.cat.get(c.id)?.name ?? "Other", value: c.total, color: L.cat.get(c.id)?.color ?? "#8B908A" }))}
              center={(a) => (
                <div>
                  <p className="text-[11px] text-muted">{a ? a.label : "All categories"}</p>
                  <p className="tnum text-[16px] font-semibold">{fmt(a ? a.value : totalSpend, { compact: true })}</p>
                  {a && <p className="text-[11px] text-faint">{Math.round((a.value / totalSpend) * 100)}%</p>}
                </div>
              )}
            />
          </div>
        </Panel>

        <Panel className="lg:col-span-6" title="Spending by account & card" key={"ac" + period}>
          <ul className="space-y-3">
            {agg.byAcc.map(([id, v], i) => (
              <li key={id}>
                <div className="mb-1 flex justify-between text-[13px]">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full" style={{ background: accColor(id) }} />
                    {accName(id)}
                  </span>
                  <Money value={v} className="text-muted" />
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                  <motion.div className="h-full origin-left rounded-full" style={{ width: `${(v / maxAcc) * 100}%`, background: accColor(id) }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...t.hero, delay: i * 0.05 }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel className="lg:col-span-6" title="Top payees" key={"tp" + period} delay={0.05}>
          <ul className="space-y-2">
            {agg.payees.map(([name, v], i) => {
              const p = data.payees.find((x) => x.name === name);
              const cat = L.cat.get(p?.defaultCategoryId ?? "");
              return (
                <li key={name} className="flex items-center gap-3">
                  <span className="w-4 text-right text-[12px] text-faint">{i + 1}</span>
                  <IconTile name={cat?.icon ?? "Store"} color={L.rootOf(cat?.id)?.color ?? "#8B908A"} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-[13px]">
                      <span className="truncate font-medium">{name}</span>
                      <Money value={v.total} />
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                        <motion.div className="h-full origin-left rounded-full bg-primary/70" style={{ width: `${(v.total / maxPayee) * 100}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...t.hero, delay: i * 0.05 }} />
                      </div>
                      <span className="text-[11px] text-faint">{v.count}×</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
