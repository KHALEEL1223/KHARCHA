"use client";
import { AnimatePresence, motion } from "motion/react";
import { useMemo } from "react";
import { Pencil, Plus, TriangleAlert } from "lucide-react";
import { useStore } from "@/lib/store/store";
import { useInsights, useLookups } from "@/lib/store/selectors";
import { budgetSpent, spendByCategory } from "@/lib/finance/balances";
import { monthKey, monthLabel, today } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon";
import { AnimatedMoney, Money, useMoney } from "@/components/ui/number";
import { Meter, ProgressRing, levelColor } from "@/components/ui/progress";
import { SortableList } from "@/components/ui/sortable";
import { EmptyState, Skeleton } from "@/components/ui/empty";
import { spring, t } from "@/lib/motion";

export default function BudgetsPage() {
  const status = useStore((s) => s.status);
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const reorder = useStore((s) => s.reorder);
  const L = useLookups();
  const fmt = useMoney();
  const { warnings } = useInsights();
  const cur = monthKey(today());
  const now = new Date();
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayFrac = now.getDate() / dim;
  const catSpend = useMemo(() => spendByCategory(data.transactions, data.categories, cur, false), [data.transactions, data.categories, cur]);
  const rollSpend = useMemo(() => spendByCategory(data.transactions, data.categories, cur, true), [data.transactions, data.categories, cur]);
  const overall = data.budgets.find((b) => b.scope === "overall");
  const overallSpent = overall ? budgetSpent(overall, data, cur) : 0;

  if (status !== "ready") return <Skeleton className="h-96 rounded-[16px]" />;

  const parents = data.categories.filter((c) => !c.parentId && c.kind === "expense");

  return (
    <div>
      <PageHeader
        title="Budgets"
        sub={`${monthLabel(cur, "long")}. ${dim - now.getDate()} days left. The thin line on each bar is where you'd be if you spent evenly.`}
        actions={
          <Button variant="primary" onClick={() => openSheet({ kind: "budgets" })}>
            <Plus className="size-4" /> New budget
          </Button>
        }
      />

      {overall && (
        <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={t.slow} className="mb-6 flex flex-col gap-6 sm:flex-row sm:items-center">
          <ProgressRing value={overallSpent / overall.amount} size={132} stroke={10}>
            <div className="text-center">
              <p className="display tnum text-[28px] leading-none">{Math.round((overallSpent / overall.amount) * 100)}%</p>
              <p className="mt-1 text-[11px] text-muted">used</p>
            </div>
          </ProgressRing>
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">This month</p>
            <p className="mt-1 text-[15px] text-muted">
              <AnimatedMoney value={overallSpent} className="display text-[34px] text-ink" /> <span className="ml-1">of {fmt(overall.amount)}</span>
            </p>
            <p className="mt-1 text-[13px] text-muted">
              {overallSpent < overall.amount ? `${fmt(overall.amount - overallSpent)} left · about ${fmt((overall.amount - overallSpent) / Math.max(1, dim - now.getDate() + 1))} a day` : `${fmt(overallSpent - overall.amount)} over budget`}
            </p>
          </div>
        </motion.section>
      )}

      <AnimatePresence>
        {warnings.length > 0 && (
          <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-6 grid gap-2 md:grid-cols-2">
            {warnings.slice(0, 4).map((w) => (
              <li key={w.id} className={`flex gap-3 rounded-[12px] border px-4 py-3 ${w.severity === "danger" ? "border-down/25 bg-down-soft" : "border-warn/25 bg-warn-soft"}`}>
                <TriangleAlert className={`mt-0.5 size-4 shrink-0 ${w.severity === "danger" ? "text-down" : "text-warn"}`} />
                <div>
                  <p className="text-[13px] font-medium">{w.title}</p>
                  <p className="text-[12px] text-muted">{w.detail}</p>
                </div>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-7" title="Your budgets" pad>
          {data.budgets.length ? (
            <SortableList
              items={data.budgets}
              onReorder={(n) => reorder("budgets", n)}
              className="-mx-2 flex flex-col gap-1"
              render={(b, handle) => {
                const spent = budgetSpent(b, data, cur);
                const pct = spent / b.amount;
                const cat = b.categoryId ? L.cat.get(b.categoryId) : null;
                const acc = b.accountId ? L.acc.get(b.accountId) : null;
                const label = cat?.name ?? acc?.name ?? b.name;
                return (
                  <div className="flex items-center gap-3 rounded-[12px] bg-surface px-2 py-3 hover:bg-surface-2">
                    {handle}
                    <IconTile name={cat?.icon ?? acc?.icon ?? "Wallet"} color={cat?.color ?? acc?.color ?? "#0E7C66"} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-[14px] font-medium">
                          {label} <span className="ml-1 text-[11.5px] font-normal text-faint">{b.scope === "overall" ? "All spending" : b.scope === "account" ? "Account" : "Category"}</span>
                        </p>
                        <p className="tnum shrink-0 text-[12.5px] text-muted">
                          <span style={{ color: levelColor(pct, b.alertAt) }} className="font-medium">
                            {fmt(spent)}
                          </span>{" "}
                          / {fmt(b.amount)}
                        </p>
                      </div>
                      <Meter value={pct} warnAt={b.alertAt} marker={dayFrac} className="mt-2" height={7} />
                      <p className="mt-1.5 text-[11.5px] text-faint">
                        {pct >= 1 ? `Over by ${fmt(spent - b.amount)}` : pct > dayFrac ? `${Math.round((pct - dayFrac) * 100)}% ahead of an even pace` : `On track · ${fmt(b.amount - spent)} left`} · warns at {Math.round(b.alertAt * 100)}%
                      </p>
                    </div>
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${label} budget`} onClick={() => openSheet({ kind: "budgets", id: b.id })}>
                      <Pencil className="size-3.5" />
                    </Button>
                  </div>
                );
              }}
            />
          ) : (
            <EmptyState art="chart" title="No budgets yet" body="Start with one overall monthly limit. Add category budgets for the things that run away from you." action={<Button variant="primary" onClick={() => openSheet({ kind: "budgets" })}><Plus className="size-4" /> Create a budget</Button>} />
          )}
        </Panel>

        <Panel
          className="lg:col-span-5"
          delay={0.05}
          title={
            <div>
              <h2 className="text-[14px] font-semibold">Categories</h2>
              <p className="text-[12px] text-muted">Drag to reorder. Subcategories roll up into their parent.</p>
            </div>
          }
          action={
            <Button size="sm" onClick={() => openSheet({ kind: "categories" })}>
              <Plus className="size-3.5" /> Add
            </Button>
          }
        >
          {parents.length ? (
            <SortableList
              items={parents}
              onReorder={(next) => {
                const kids = data.categories.filter((c) => c.parentId || c.kind !== "expense");
                reorder("categories", [...next, ...kids]);
              }}
              className="-mx-2 flex flex-col gap-0.5"
              render={(c, handle) => {
                const kids = data.categories.filter((k) => k.parentId === c.id);
                const hasBudget = data.budgets.some((b) => b.categoryId === c.id);
                return (
                  <div className="rounded-[12px] bg-surface px-2 py-1.5 hover:bg-surface-2/60">
                    <div className="flex items-center gap-2.5">
                      {handle}
                      <IconTile name={c.icon} color={c.color} size={32} />
                      <button onClick={() => openSheet({ kind: "categories", id: c.id })} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-[13.5px] font-medium">{c.name}</span>
                      </button>
                      <Money value={rollSpend.get(c.id) ?? 0} className="text-[12.5px] text-muted" />
                      {!hasBudget && (
                        <button onClick={() => openSheet({ kind: "budgets", preset: { categoryId: c.id } })} className="hidden h-6 items-center rounded-full border border-dashed border-line-strong px-2 text-[11px] text-muted hover:border-primary hover:text-ink sm:flex">
                          + budget
                        </button>
                      )}
                    </div>
                    <div className="ml-[74px] mt-0.5 flex flex-wrap gap-1 pb-1">
                      <AnimatePresence initial={false}>
                        {kids.map((k) => (
                          <motion.button layout key={k.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring} onClick={() => openSheet({ kind: "categories", id: k.id })} className="flex h-6 items-center gap-1.5 rounded-full bg-surface-2 px-2 text-[11.5px] text-ink-2 hover:bg-surface-3">
                            {k.name}
                            {(catSpend.get(k.id) ?? 0) > 0 && <span className="tnum text-faint">{fmt(catSpend.get(k.id)!, { compact: true })}</span>}
                          </motion.button>
                        ))}
                      </AnimatePresence>
                      <button onClick={() => openSheet({ kind: "categories", preset: { parentId: c.id } })} className="flex h-6 items-center rounded-full px-2 text-[11.5px] text-faint hover:bg-surface-2 hover:text-ink" aria-label={`Add subcategory to ${c.name}`}>
                        <Plus className="size-3" /> sub
                      </button>
                    </div>
                  </div>
                );
              }}
            />
          ) : (
            <EmptyState compact art="tags" title="No categories" body="Add categories to group your spending." />
          )}
        </Panel>
      </div>
    </div>
  );
}
