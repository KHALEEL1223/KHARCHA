"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import confetti from "canvas-confetti";
import { CalendarDays, Pencil, Plus, Trophy } from "lucide-react";
import { useStore } from "@/lib/store/store";
import { goalSaved } from "@/lib/finance/balances";
import { currencySymbol, dayLabel, daysBetween, today, uid } from "@/lib/format";
import { PageHeader } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { AmountInput } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { AnimatedMoney, useMoney } from "@/components/ui/number";
import { ProgressRing } from "@/components/ui/progress";
import { SortableList } from "@/components/ui/sortable";
import { EmptyState, Skeleton } from "@/components/ui/empty";
import { spring, t } from "@/lib/motion";
import type { Goal } from "@/lib/types";
import { toast } from "@/lib/store/toast";

function celebrate(color: string) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = [color, "#F2A93B", "#0E7C66", "#ffffff"];
  confetti({ particleCount: 90, spread: 75, origin: { y: 0.65 }, colors, scalar: 0.9, ticks: 180 });
  setTimeout(() => confetti({ particleCount: 50, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors }), 150);
  setTimeout(() => confetti({ particleCount: 50, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors }), 300);
}

export default function GoalsPage() {
  const status = useStore((s) => s.status);
  const goals = useStore((s) => s.data.goals);
  const openSheet = useStore((s) => s.openSheet);
  const reorder = useStore((s) => s.reorder);
  const fmt = useMoney();
  const totalSaved = goals.reduce((s, g) => s + goalSaved(g), 0);
  const totalTarget = goals.reduce((s, g) => s + g.target, 0);
  if (status !== "ready") return <Skeleton className="h-96 rounded-[16px]" />;
  return (
    <div>
      <PageHeader
        title="Savings goals"
        sub={goals.length ? <>You've put aside <span className="tnum text-ink">{fmt(totalSaved)}</span> of <span className="tnum">{fmt(totalTarget)}</span> across {goals.length} goals.</> : "Name what you're saving for. Seeing it fill up helps."}
        actions={
          <Button variant="primary" onClick={() => openSheet({ kind: "goals" })}>
            <Plus className="size-4" /> New goal
          </Button>
        }
      />
      {goals.length ? (
        <SortableList axis="x" items={goals} onReorder={(n) => reorder("goals", n)} className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" render={(g, handle) => <GoalCard goal={g} handle={handle} />} />
      ) : (
        <EmptyState art="goal" title="No goals yet" body="A laptop, a trip, an emergency fund. Add a target and a date and we'll tell you how much to set aside each month." action={<Button variant="primary" onClick={() => openSheet({ kind: "goals" })}><Plus className="size-4" /> Create a goal</Button>} />
      )}
    </div>
  );
}

function GoalCard({ goal: g, handle }: { goal: Goal; handle: React.ReactNode }) {
  const upsert = useStore((s) => s.upsert);
  const openSheet = useStore((s) => s.openSheet);
  const currency = useStore((s) => s.data.settings.currency);
  const fmt = useMoney();
  const [adding, setAdding] = useState(false);
  const [amt, setAmt] = useState("");
  const saved = goalSaved(g);
  const pct = saved / g.target;
  const done = pct >= 1;
  const daysLeft = g.deadline ? daysBetween(today(), g.deadline) : null;
  const monthsLeft = daysLeft != null ? Math.max(1, Math.ceil(daysLeft / 30.4)) : null;
  const perMonth = monthsLeft ? Math.max(0, (g.target - saved) / monthsLeft) : null;

  async function add() {
    const v = parseFloat(amt);
    if (!(v > 0)) return;
    const contribution = { id: uid("gc-"), amount: v, date: today() };
    const next = { ...g, contributions: [...g.contributions, contribution] };
    const ok = await upsert("goals", next, { silent: true });
    if (!ok) return;
    setAmt("");
    setAdding(false);
    if (!done && goalSaved(next) >= g.target) {
      celebrate(g.color);
      toast(`${g.name} reached. Well done!`, { tone: "success" });
    } else
      toast(`Added ${fmt(v)} to ${g.name}`, {
        tone: "success",
        action: { label: "Undo", onClick: () => upsert("goals", { ...g }, { silent: true }) },
      });
  }

  return (
    <motion.article layout className="relative flex h-full flex-col overflow-hidden rounded-[18px] border border-line bg-surface p-5 shadow-sm">
      <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full opacity-[0.08]" style={{ background: g.color }} />
      <div className="relative flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-[9px]" style={{ background: `color-mix(in oklab, ${g.color} 16%, transparent)`, color: g.color }}>
            <Icon name={g.icon} className="size-4" />
          </span>
          <h3 className="text-[15px] font-semibold">{g.name}</h3>
        </div>
        <div className="flex items-center">
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${g.name}`} onClick={() => openSheet({ kind: "goals", id: g.id })}>
            <Pencil className="size-3.5" />
          </Button>
          {handle}
        </div>
      </div>
      <div className="relative mt-5 flex items-center gap-5">
        <ProgressRing value={pct} size={112} stroke={9} color={done ? "var(--up)" : g.color}>
          <AnimatePresence mode="wait">
            {done ? (
              <motion.span key="done" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}>
                <Trophy className="size-7 text-up" />
              </motion.span>
            ) : (
              <motion.span key="pct" className="display tnum text-[24px]">
                {Math.round(pct * 100)}%
              </motion.span>
            )}
          </AnimatePresence>
        </ProgressRing>
        <div>
          <AnimatedMoney value={saved} className="display text-[26px] leading-none" />
          <p className="mt-1 text-[12.5px] text-muted">of {fmt(g.target)}</p>
          {g.deadline && (
            <p className="mt-2 flex items-center gap-1 text-[12px] text-muted">
              <CalendarDays className="size-3" /> {daysLeft! < 0 ? "Deadline passed" : `By ${dayLabel(g.deadline)}`}
            </p>
          )}
        </div>
      </div>
      <p className="relative mt-4 text-[12.5px] text-muted">
        {done ? "Goal reached. Time to enjoy it, or raise the target." : perMonth != null ? <>Save <span className="tnum font-medium text-ink">{fmt(perMonth)}</span> a month to get there on time.</> : <>{fmt(g.target - saved)} to go.</>}
      </p>
      <div className="relative mt-auto pt-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {adding ? (
            <motion.div key="f" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={t.base} className="flex gap-2" onKeyDown={(e) => e.key === "Enter" && add()}>
              <div className="flex-1">
                <AmountInput value={amt} onChange={setAmt} symbol={currencySymbol(currency)} autoFocus aria-label={`Amount to add to ${g.name}`} />
              </div>
              <Button variant="primary" onClick={add}>
                Add
              </Button>
              <Button variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </motion.div>
          ) : (
            <motion.div key="b" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={t.base}>
              <Button className="w-full" onClick={() => setAdding(true)}>
                <Plus className="size-4" /> Add money
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.article>
  );
}
