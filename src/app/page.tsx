"use client";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { ArrowRight, Handshake, Pencil, Plus, UserPlus, Users } from "lucide-react";
import { useStore } from "@/lib/store/store";
import { useLookups } from "@/lib/store/selectors";
import { ME, balancesWithMe, netPositions, shareAmounts, simplifyDebts } from "@/lib/finance/splits";
import { dayLabel } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { AnimatedMoney, Money, useMoney } from "@/components/ui/number";
import { EmptyState, Skeleton } from "@/components/ui/empty";
import { Avatar } from "@/components/forms/entity-forms";
import { spring, t } from "@/lib/motion";

export default function SplitsPage() {
  const status = useStore((s) => s.status);
  const friends = useStore((s) => s.data.friends);
  const groups = useStore((s) => s.data.groups);
  const splits = useStore((s) => s.data.splits);
  const settlements = useStore((s) => s.data.settlements);
  const openSheet = useStore((s) => s.openSheet);
  const L = useLookups();
  const fmt = useMoney();
  const [group, setGroup] = useState<string>("all");

  const mine = useMemo(() => balancesWithMe(splits, settlements), [splits, settlements]);
  const owed = [...mine.values()].filter((v) => v > 0).reduce((a, b) => a + b, 0);
  const owe = Math.abs([...mine.values()].filter((v) => v < 0).reduce((a, b) => a + b, 0));
  const scoped = group === "all" ? splits : splits.filter((s) => s.groupId === group);
  const simplified = useMemo(() => {
    const g = groups.find((x) => x.id === group);
    if (!g) return simplifyDebts(netPositions(splits, settlements));
    const members = new Set([ME, ...g.memberIds]);
    return simplifyDebts(netPositions(scoped, settlements.filter((s) => members.has(s.from) && members.has(s.to))));
  }, [splits, settlements, group, groups, scoped]);
  const activity = useMemo(
    () =>
      [...scoped.map((s) => ({ kind: "split" as const, date: s.date, s })), ...(group === "all" ? settlements.map((st) => ({ kind: "settle" as const, date: st.date, st })) : [])].sort((a, b) => b.date.localeCompare(a.date)),
    [scoped, settlements, group],
  );

  if (status !== "ready") return <Skeleton className="h-96 rounded-[16px]" />;

  return (
    <div>
      <PageHeader
        title="Split with friends"
        sub="Split bills equally, by amount or by percentage. Kharcha works out the fewest payments to settle everyone."
        actions={
          <>
            <Button onClick={() => openSheet({ kind: "friends" })}>
              <UserPlus className="size-4" /> Friend
            </Button>
            <Button onClick={() => openSheet({ kind: "groups" })}>
              <Users className="size-4" /> Group
            </Button>
            <Button variant="primary" onClick={() => openSheet({ kind: "splits", preset: group !== "all" ? { groupId: group } : undefined })}>
              <Plus className="size-4" /> Split a bill
            </Button>
          </>
        }
      />

      <div className="mb-8 flex flex-wrap gap-x-12 gap-y-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">You're owed</p>
          <AnimatedMoney value={owed} className="display text-[40px] leading-tight text-up" />
        </div>
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-faint">You owe</p>
          <AnimatedMoney value={owe} className="display text-[40px] leading-tight text-down" />
        </div>
      </div>

      {friends.length === 0 ? (
        <Panel>
          <EmptyState art="people" title="No friends added yet" body="Add the people you share costs with: flatmates, trip buddies, family." action={<Button variant="primary" onClick={() => openSheet({ kind: "friends" })}><UserPlus className="size-4" /> Add a friend</Button>} />
        </Panel>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
            <Panel title="Balances">
              <ul className="-mx-2">
                <AnimatePresence initial={false}>
                  {friends.map((f) => {
                    const v = mine.get(f.id) ?? 0;
                    return (
                      <motion.li key={f.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring} className="group flex items-center gap-3 rounded-[12px] px-2 py-2 hover:bg-surface-2">
                        <Avatar name={f.name} color={f.color} size={36} />
                        <button onClick={() => openSheet({ kind: "friends", id: f.id })} className="min-w-0 flex-1 text-left">
                          <p className="truncate text-[14px] font-medium">{f.name}</p>
                          <p className={`text-[12px] ${v > 0 ? "text-up" : v < 0 ? "text-down" : "text-muted"}`}>{v > 0 ? `owes you ${fmt(v)}` : v < 0 ? `you owe ${fmt(-v)}` : "all settled"}</p>
                        </button>
                        {Math.abs(v) > 0.009 && (
                          <Button size="sm" onClick={() => openSheet({ kind: "settlements", preset: v > 0 ? { from: f.id, to: ME, amount: v } : { from: ME, to: f.id, amount: -v } })}>
                            <Handshake className="size-3.5" /> Settle
                          </Button>
                        )}
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </Panel>
            <Panel title="Groups" delay={0.05} action={<Button size="sm" variant="ghost" onClick={() => openSheet({ kind: "groups" })}><Plus className="size-3.5" /> New</Button>}>
              {groups.length ? (
                <ul className="space-y-2">
                  {groups.map((g) => {
                    const total = splits.filter((s) => s.groupId === g.id).reduce((a, s) => a + s.total, 0);
                    return (
                      <li key={g.id} className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-[10px] bg-surface-2 text-muted">
                          <Icon name={g.icon} className="size-4" />
                        </span>
                        <button className="min-w-0 flex-1 text-left" onClick={() => setGroup(g.id)}>
                          <p className="text-[13.5px] font-medium">{g.name}</p>
                          <p className="text-[12px] text-muted">
                            {g.memberIds.length + 1} people · {fmt(total)} shared
                          </p>
                        </button>
                        <div className="flex -space-x-2">
                          {g.memberIds.slice(0, 4).map((id) => {
                            const f = L.friend.get(id);
                            return f ? (
                              <span key={id} className="rounded-full ring-2 ring-surface">
                                <Avatar name={f.name} color={f.color} size={26} />
                              </span>
                            ) : null;
                          })}
                        </div>
                        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${g.name}`} onClick={() => openSheet({ kind: "groups", id: g.id })}>
                          <Pencil className="size-3.5" />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[13px] text-muted">Groups make it one tap to split with the same people.</p>
              )}
            </Panel>
          </div>

          <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
            <div className="flex">
              <Segmented value={group} onChange={setGroup} options={[{ value: "all", label: "Everyone" }, ...groups.map((g) => ({ value: g.id, label: g.name }))]} />
            </div>
            <Panel title="Fewest payments to settle up">
              {simplified.length ? (
                <ul className="space-y-2">
                  <AnimatePresence initial={false} mode="popLayout">
                    {simplified.map((d) => (
                      <motion.li key={d.from + d.to} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={spring} className="flex items-center gap-3 rounded-[12px] bg-surface-2/60 px-3 py-2.5">
                        <span className="w-14 truncate text-[13.5px] font-medium sm:w-20">{L.personName(d.from)}</span>
                        <span className="relative h-px flex-1 bg-line-strong">
                          <ArrowRight className="absolute -right-1 -top-[7px] size-3.5 text-faint" />
                        </span>
                        <span className="w-14 truncate text-[13.5px] font-medium sm:w-20">{L.personName(d.to)}</span>
                        <Money value={d.amount} className="w-20 text-right sm:w-24 text-[14px] font-semibold" />
                        {(d.from === ME || d.to === ME) && (
                          <Button size="sm" variant="ghost" onClick={() => openSheet({ kind: "settlements", preset: { from: d.from, to: d.to, amount: d.amount } })}>
                            Record
                          </Button>
                        )}
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              ) : (
                <p className="text-[13px] text-muted">Everyone is settled up.</p>
              )}
            </Panel>
            <Panel title="Activity" delay={0.05}>
              {activity.length ? (
                <ul className="-mx-2">
                  {activity.map((a) =>
                    a.kind === "split" ? (
                      <li key={a.s.id}>
                        <button onClick={() => openSheet({ kind: "splits", id: a.s.id })} className="flex w-full items-center gap-3 rounded-[12px] px-2 py-2.5 text-left hover:bg-surface-2">
                          <span className="grid size-9 place-items-center rounded-[10px] bg-accent-soft text-[color-mix(in_oklab,var(--accent)_60%,var(--ink))]">
                            <Users className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-medium">{a.s.title}</p>
                            <p className="truncate text-[12px] text-muted">
                              {L.personName(a.s.paidBy)} paid {fmt(a.s.total)} · {a.s.mode === "equal" ? "split equally" : a.s.mode === "percent" ? "split by %" : "split by amount"} · {dayLabel(a.s.date)}
                            </p>
                          </div>
                          {(() => {
                            const share = shareAmounts(a.s);
                            const mineShare = share.get(ME) ?? 0;
                            const lent = a.s.paidBy === ME ? a.s.total - mineShare : -mineShare;
                            return (
                              <div className="text-right">
                                <Money value={Math.abs(lent)} className={`text-[13.5px] font-medium ${lent > 0 ? "text-up" : lent < 0 ? "text-down" : ""}`} />
                                <p className="text-[11px] text-faint">{lent > 0 ? "you lent" : lent < 0 ? "you borrowed" : "not involved"}</p>
                              </div>
                            );
                          })()}
                        </button>
                      </li>
                    ) : (
                      <li key={a.st.id} className="flex items-center gap-3 px-2 py-2.5">
                        <span className="grid size-9 place-items-center rounded-[10px] bg-primary-soft text-primary">
                          <Handshake className="size-4" />
                        </span>
                        <p className="flex-1 text-[13px] text-muted">
                          <span className="font-medium text-ink">{L.personName(a.st.from)}</span> paid <span className="font-medium text-ink">{L.personName(a.st.to)}</span> · {dayLabel(a.st.date)}
                        </p>
                        <Money value={a.st.amount} className="text-[13.5px] font-medium" />
                      </li>
                    ),
                  )}
                </ul>
              ) : (
                <EmptyState compact art="people" title="No shared expenses" body="Split your first bill." />
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
