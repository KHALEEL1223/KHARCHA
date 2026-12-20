"use client";
import { AnimatePresence, motion } from "motion/react";
import { useMemo } from "react";
import { Check, Pencil, Plus } from "lucide-react";
import { useStore } from "@/lib/store/store";
import { useLookups } from "@/lib/store/selectors";
import { addDays, addMonths, dayLabel, daysBetween, today, uid } from "@/lib/format";
import { upcomingBills } from "@/lib/prediction";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/field";
import { IconTile } from "@/components/ui/icon";
import { AnimatedMoney, Money, useMoney } from "@/components/ui/number";
import { SortableList } from "@/components/ui/sortable";
import { EmptyState, Skeleton } from "@/components/ui/empty";
import { spring, t } from "@/lib/motion";
import type { RecurringItem } from "@/lib/types";
import { toast } from "@/lib/store/toast";

const PER_MONTH = { weekly: 52 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };
const FREQ = { weekly: "Weekly", monthly: "Monthly", quarterly: "Every 3 months", yearly: "Yearly" };

function step(d: string, f: RecurringItem["frequency"]) {
  return f === "weekly" ? addDays(d, 7) : addMonths(d, f === "monthly" ? 1 : f === "quarterly" ? 3 : 12);
}

export default function RecurringPage() {
  const status = useStore((s) => s.status);
  const recurring = useStore((s) => s.data.recurring);
  const openSheet = useStore((s) => s.openSheet);
  const reorder = useStore((s) => s.reorder);
  const upsert = useStore((s) => s.upsert);
  const remove = useStore((s) => s.remove);
  const L = useLookups();
  const fmt = useMoney();
  const monthly = recurring.filter((r) => r.active && r.kind !== "income").reduce((s, r) => s + r.amount * PER_MONTH[r.frequency], 0);
  const timeline = useMemo(() => upcomingBills(recurring, today(), 45), [recurring]);
  const next30 = timeline.filter((b) => b.date <= addDays(today(), 30)).reduce((s, b) => s + b.item.amount, 0);

  async function markPaid(r: RecurringItem) {
    const tx = {
      id: uid("tx-"),
      type: "expense" as const,
      amount: r.amount,
      date: today(),
      note: r.name,
      categoryId: r.categoryId ?? null,
      incomeSourceId: null,
      accountId: r.cardId ? null : r.accountId ?? null,
      cardId: r.cardId ?? null,
      toAccountId: null,
      payeeId: null,
      tagIds: [],
      recurringId: r.id,
      splitId: null,
      createdAt: new Date().toISOString(),
    };
    const prev = r.nextDue;
    let next = r.nextDue;
    while (next <= today()) next = step(next, r.frequency);
    if (next === prev) next = step(prev, r.frequency);
    await upsert("transactions", tx, { silent: true });
    await upsert("recurring", { ...r, nextDue: next }, { silent: true });
    toast(`${r.name} paid · next due ${dayLabel(next)}`, {
      tone: "success",
      action: {
        label: "Undo",
        onClick: () => {
          remove("transactions", [tx.id], { label: "Payment removed" });
          upsert("recurring", { ...r, nextDue: prev }, { silent: true });
        },
      },
    });
  }

  if (status !== "ready") return <Skeleton className="h-96 rounded-[16px]" />;

  return (
    <div>
      <PageHeader
        title="Bills & recurring"
        sub="Rent, EMIs and subscriptions. The forecast uses these exactly, so it never has to guess them."
        actions={
          <Button variant="primary" onClick={() => openSheet({ kind: "recurring" })}>
            <Plus className="size-4" /> Add recurring
          </Button>
        }
      />
      <div className="mb-8 flex flex-wrap gap-x-12 gap-y-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Committed every month</p>
          <AnimatedMoney value={monthly} className="display text-[40px] leading-tight" />
        </div>
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Due in the next 30 days</p>
          <AnimatedMoney value={next30} className="display text-[40px] leading-tight" />
        </div>
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">Subscriptions</p>
          <p className="display text-[40px] leading-tight">{recurring.filter((r) => r.kind === "subscription" && r.active).length}</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-5" title="Timeline · next 45 days">
          {timeline.length ? (
            <ol className="relative">
              <span className="absolute bottom-3 left-[52px] top-3 w-px bg-line" aria-hidden />
              <AnimatePresence initial={false}>
                {timeline.map(({ item, date }, i) => {
                  const days = daysBetween(today(), date);
                  const d = new Date(date);
                  return (
                    <motion.li key={item.id + date} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ ...t.slow, delay: Math.min(i, 10) * 0.03 }} className="relative flex items-center gap-4 py-2">
                      <div className="w-10 text-right">
                        <p className="display tnum text-[18px] leading-none">{d.getDate()}</p>
                        <p className="text-[10.5px] uppercase text-faint">{d.toLocaleDateString("en-IN", { month: "short" })}</p>
                      </div>
                      <span className={`relative z-[1] size-2.5 shrink-0 rounded-full ring-4 ring-surface ${days <= 3 ? "bg-accent" : "bg-line-strong"}`} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium">{item.name}</p>
                        <p className="text-[12px] text-muted">{days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`}</p>
                      </div>
                      <Money value={item.amount} className="text-[13.5px] font-medium" />
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ol>
          ) : (
            <EmptyState compact art="calendar" title="Nothing due soon" body="Add your rent, subscriptions and EMIs to see them line up here." />
          )}
        </Panel>

        <Panel className="lg:col-span-7" title="All recurring items" delay={0.05}>
          {recurring.length ? (
            <SortableList
              items={recurring}
              onReorder={(n) => reorder("recurring", n)}
              className="-mx-2 flex flex-col gap-1"
              render={(r, handle) => {
                const cat = L.cat.get(r.categoryId ?? "");
                const due = daysBetween(today(), r.nextDue);
                return (
                  <div className={`flex items-center gap-3 rounded-[12px] bg-surface px-2 py-2.5 transition-opacity hover:bg-surface-2 ${r.active ? "" : "opacity-55"}`}>
                    {handle}
                    <IconTile name={cat?.icon ?? "Receipt"} color={L.rootOf(r.categoryId)?.color ?? "#8B908A"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium">
                        {r.name} <span className="ml-1 rounded-full bg-surface-2 px-1.5 py-0.5 text-[10.5px] font-normal uppercase tracking-wide text-muted">{r.kind}</span>
                      </p>
                      <p className="text-[12px] text-muted">
                        {FREQ[r.frequency]} · next {dayLabel(r.nextDue)}
                        {r.frequency !== "monthly" && <> · {fmt(r.amount * PER_MONTH[r.frequency])}/mo</>}
                      </p>
                    </div>
                    <Money value={r.amount} className="w-20 text-right text-[14px] font-medium" />
                    {r.active && due <= 5 && (
                      <motion.button whileTap={{ scale: 0.94 }} transition={spring} onClick={() => markPaid(r)} className="hidden h-8 items-center gap-1 rounded-[8px] bg-primary-soft px-2.5 text-[12px] font-medium text-primary hover:bg-primary hover:text-primary-ink sm:flex">
                        <Check className="size-3.5" /> Paid
                      </motion.button>
                    )}
                    <Switch checked={r.active} onChange={(active) => upsert("recurring", { ...r, active }, { label: active ? `${r.name} resumed` : `${r.name} paused` })} label={`${r.name} active`} />
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.name}`} onClick={() => openSheet({ kind: "recurring", id: r.id })}>
                      <Pencil className="size-3.5" />
                    </Button>
                  </div>
                );
              }}
            />
          ) : (
            <EmptyState art="calendar" title="No recurring items" body="Rent, subscriptions and EMIs make your forecast exact." action={<Button variant="primary" onClick={() => openSheet({ kind: "recurring" })}><Plus className="size-4" /> Add recurring</Button>} />
          )}
        </Panel>
      </div>
    </div>
  );
}
