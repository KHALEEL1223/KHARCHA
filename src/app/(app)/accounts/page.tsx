"use client";
import { motion } from "motion/react";
import { useMemo } from "react";
import { ArrowLeftRight, CalendarDays, CreditCard, Pencil, Plus } from "lucide-react";
import { useStore } from "@/lib/store/store";
import { accountBalances, cardOutstanding, monthlySeries } from "@/lib/finance/balances";
import { addMonths, dayLabel, daysBetween, monthKey, today, toISO } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/ui/icon";
import { AnimatedMoney, Money, useMoney } from "@/components/ui/number";
import { Meter } from "@/components/ui/progress";
import { SortableList } from "@/components/ui/sortable";
import { EmptyState, Skeleton } from "@/components/ui/empty";
import { CardVisual } from "@/components/features/card-visual";
import { Sparkline } from "@/components/charts/charts";
import { t } from "@/lib/motion";
import type { Card } from "@/lib/types";

function nextDate(day: number) {
  const n = new Date();
  const d = toISO(new Date(n.getFullYear(), n.getMonth(), day));
  return d >= today() ? d : addMonths(d, 1);
}

export default function AccountsPage() {
  const status = useStore((s) => s.status);
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const reorder = useStore((s) => s.reorder);
  const fresh = useStore((s) => s.fresh);
  const fmt = useMoney();
  const bal = useMemo(() => accountBalances(data), [data]);
  const total = data.accounts.reduce((s, a) => s + Math.max(0, bal.get(a.id) ?? 0), 0);
  const trend = useMemo(() => {
    // month-by-month net flow per account (for the sparkline)
    const keys = monthlySeries([], 6).map((m) => m.key);
    const out = new Map<string, number[]>();
    for (const a of data.accounts) {
      let running = bal.get(a.id) ?? 0;
      const vals = [running];
      for (let i = keys.length - 1; i > 0; i--) {
        const k = keys[i];
        for (const t of data.transactions) {
          if (monthKey(t.date) !== k) continue;
          if (t.type === "income" && t.accountId === a.id) running -= t.amount;
          if ((t.type === "expense" && !t.cardId && t.accountId === a.id) || ((t.type === "transfer" || t.type === "card_payment") && t.accountId === a.id)) running += t.amount;
          if (t.type === "transfer" && t.toAccountId === a.id) running -= t.amount;
        }
        vals.unshift(running);
      }
      out.set(a.id, vals);
    }
    return out;
  }, [data, bal]);

  if (status !== "ready")
    return (
      <div>
        <Skeleton className="h-10 w-72" />
        <Skeleton className="mt-8 h-64 rounded-[16px]" />
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          <Skeleton className="aspect-[1.586] rounded-[16px]" />
          <Skeleton className="aspect-[1.586] rounded-[16px]" />
        </div>
      </div>
    );

  return (
    <div>
      <PageHeader
        title="Accounts & cards"
        sub="Every place your money lives. Drag to reorder; balances update as you add transactions."
        actions={
          <>
            <Button onClick={() => openSheet({ kind: "quickadd", preset: { type: "transfer" } })}>
              <ArrowLeftRight className="size-4" /> Transfer
            </Button>
            <Button onClick={() => openSheet({ kind: "cards" })}>
              <CreditCard className="size-4" /> Add card
            </Button>
            <Button variant="primary" onClick={() => openSheet({ kind: "accounts" })}>
              <Plus className="size-4" /> Add account
            </Button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-8" title="Accounts">
          {data.accounts.length ? (
            <SortableList
              items={data.accounts}
              onReorder={(next) => reorder("accounts", next)}
              className="-mx-2 flex flex-col gap-1"
              render={(a, handle) => {
                const b = bal.get(a.id) ?? 0;
                return (
                  <div className={`relative flex items-center gap-3 rounded-[12px] bg-surface px-2 py-2.5 transition-colors hover:bg-surface-2 ${fresh.has(a.id) ? "ring-2 ring-accent/50" : ""}`}>
                    {handle}
                    <IconTile name={a.icon} color={a.color} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium">{a.name}</p>
                      <p className="text-[12px] capitalize text-muted">{a.type === "upi" ? "UPI wallet" : a.type}</p>
                    </div>
                    <div className="hidden sm:block">
                      <Sparkline values={trend.get(a.id) ?? []} color={a.color} />
                    </div>
                    <AnimatedMoney value={b} className={`w-32 text-right text-[15px] font-medium ${b < 0 ? "text-down" : ""}`} />
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${a.name}`} onClick={() => openSheet({ kind: "accounts", id: a.id })}>
                      <Pencil className="size-3.5" />
                    </Button>
                  </div>
                );
              }}
            />
          ) : (
            <EmptyState art="wallet" title="No accounts yet" body="Add a bank account, UPI wallet or cash so expenses have somewhere to come from." action={<Button variant="primary" onClick={() => openSheet({ kind: "accounts" })}><Plus className="size-4" /> Add account</Button>} />
          )}
        </Panel>

        <Panel className="lg:col-span-4" title="Where your money sits" delay={0.05}>
          <AnimatedMoney value={total} className="display text-[34px] leading-none" />
          <p className="mt-1 text-[12.5px] text-muted">across {data.accounts.length} accounts</p>
          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-surface-2">
            {data.accounts.map((a, i) => {
              const v = Math.max(0, bal.get(a.id) ?? 0);
              return <motion.div key={a.id} className="h-full origin-left" style={{ width: `${(v / (total || 1)) * 100}%`, background: a.color }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ ...t.hero, delay: i * 0.08 }} title={a.name} />;
            })}
          </div>
          <ul className="mt-4 space-y-2">
            {data.accounts.map((a) => (
              <li key={a.id} className="flex items-center gap-2 text-[12.5px]">
                <span className="size-2 rounded-full" style={{ background: a.color }} />
                <span className="flex-1 text-muted">{a.name}</span>
                <span className="tnum">{Math.round((Math.max(0, bal.get(a.id) ?? 0) / (total || 1)) * 100)}%</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mb-4 mt-10 flex items-end justify-between">
        <h2 className="display-sm text-[22px]">Cards</h2>
        <Button size="sm" onClick={() => openSheet({ kind: "cards" })}>
          <Plus className="size-3.5" /> Add card
        </Button>
      </div>
      {data.cards.length ? (
        <SortableList
          axis="x"
          items={data.cards}
          onReorder={(next) => reorder("cards", next)}
          className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3"
          render={(c, handle) => <CardTile card={c} handle={handle} fmt={fmt} />}
        />
      ) : (
        <Panel>
          <EmptyState art="cards" title="No cards yet" body="Add credit and debit cards to track dues, limits and which card you used." action={<Button variant="primary" onClick={() => openSheet({ kind: "cards" })}><Plus className="size-4" /> Add card</Button>} />
        </Panel>
      )}

      <div className="mb-4 mt-10 flex items-end justify-between">
        <h2 className="display-sm text-[22px]">Income sources</h2>
        <Button size="sm" onClick={() => openSheet({ kind: "incomeSources" })}>
          <Plus className="size-3.5" /> Add source
        </Button>
      </div>
      <Panel pad={false}>
        {data.incomeSources.length ? (
          <SortableList
            items={data.incomeSources}
            onReorder={(n) => reorder("incomeSources", n)}
            className="flex flex-col p-2"
            render={(s, handle) => {
              const thisMonth = data.transactions.filter((t) => t.type === "income" && t.incomeSourceId === s.id && monthKey(t.date) === monthKey(today())).reduce((a, t) => a + t.amount, 0);
              return (
                <div className="flex items-center gap-3 rounded-[12px] bg-surface px-2 py-2.5 hover:bg-surface-2">
                  {handle}
                  <IconTile name={s.icon} color={s.color} />
                  <div className="flex-1">
                    <p className="text-[14px] font-medium">{s.name}</p>
                    <p className="text-[12px] text-muted">{s.expectedMonthly ? `Usually ${fmt(s.expectedMonthly)} a month` : "No expected amount"}</p>
                  </div>
                  <div className="text-right">
                    <Money value={thisMonth} className="text-[14px] font-medium text-up" />
                    <p className="text-[11.5px] text-faint">this month</p>
                  </div>
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${s.name}`} onClick={() => openSheet({ kind: "incomeSources", id: s.id })}>
                    <Pencil className="size-3.5" />
                  </Button>
                </div>
              );
            }}
          />
        ) : (
          <EmptyState compact art="wallet" title="No income sources" body="Salary, freelance, pocket money. Add as many as you have." />
        )}
      </Panel>
    </div>
  );
}

function CardTile({ card, handle, fmt }: { card: Card; handle: React.ReactNode; fmt: ReturnType<typeof useMoney> }) {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const out = cardOutstanding(card, data.transactions);
  const util = card.kind === "credit" && card.creditLimit ? out / card.creditLimit : null;
  const due = nextDate(card.dueDay);
  const days = daysBetween(today(), due);
  const linked = card.linkedAccountId ? data.accounts.find((a) => a.id === card.linkedAccountId) : null;
  const spentThisMonth = data.transactions.filter((t) => t.type === "expense" && t.cardId === card.id && monthKey(t.date) === monthKey(today())).reduce((s, t) => s + t.amount, 0);
  return (
    <div>
      <button className="block w-full text-left" onClick={() => openSheet({ kind: "cards", id: card.id })} aria-label={`Edit ${card.name}`}>
        <CardVisual card={card} utilisation={util} />
      </button>
      <div className="mt-3 flex items-start gap-2 px-1">
        <div className="min-w-0 flex-1">
          {card.kind === "credit" ? (
            <>
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="text-muted">Outstanding</span>
                <AnimatedMoney value={out} className="font-medium" />
              </div>
              <Meter value={util ?? 0} warnAt={0.3} className="mt-2" height={5} />
              <div className="mt-2 flex items-center justify-between text-[12px] text-muted">
                <span className="tnum">{Math.round((util ?? 0) * 100)}% of {fmt(card.creditLimit, { compact: true })} used</span>
                <span className={`flex items-center gap-1 ${days <= 3 && out > 0 ? "text-down" : ""}`}>
                  <CalendarDays className="size-3" /> Due {dayLabel(due)}
                </span>
              </div>
              {out > 0 && (
                <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={() => openSheet({ kind: "quickadd", preset: { type: "card_payment" } })}>
                  Pay {fmt(out)}
                </Button>
              )}
            </>
          ) : (
            <div className="text-[13px]">
              <div className="flex justify-between">
                <span className="text-muted">Spent this month</span>
                <Money value={spentThisMonth} className="font-medium" />
              </div>
              <p className="mt-1 text-[12px] text-faint">Draws from {linked?.name ?? "an account"}</p>
            </div>
          )}
        </div>
        {handle}
      </div>
    </div>
  );
}
