"use client";
import { motion } from "motion/react";
import { Repeat, Users } from "lucide-react";
import type { Transaction } from "@/lib/types";
import { IconTile } from "../ui/icon";
import { Money } from "../ui/number";
import { useLookups } from "@/lib/store/selectors";
import { useStore } from "@/lib/store/store";

export function TxRow({ tx, onClick, selected, selectable, onToggle, compact }: { tx: Transaction; onClick?: () => void; selected?: boolean; selectable?: boolean; onToggle?: () => void; compact?: boolean }) {
  const L = useLookups();
  const fresh = useStore((s) => s.fresh.has(tx.id));
  const d = L.describe(tx);
  const sign = tx.type === "income" ? 1 : tx.type === "expense" ? -1 : 0;
  return (
    <div
      className={`group relative flex items-center gap-3 rounded-[12px] px-2 transition-colors ${compact ? "py-2" : "py-2.5"} ${selected ? "bg-primary-soft" : "hover:bg-surface-2"}`}
    >
      {fresh && <motion.span className="pointer-events-none absolute inset-0 rounded-[12px] bg-accent/25" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.4, ease: "easeOut" }} />}
      {selectable && (
        <input type="checkbox" checked={!!selected} onChange={onToggle} aria-label={`Select ${d.title}`} className="relative size-4 shrink-0 accent-[var(--primary)]" onClick={(e) => e.stopPropagation()} />
      )}
      <button onClick={onClick} className="relative flex min-w-0 flex-1 items-center gap-3 text-left">
        <motion.span initial={fresh ? { scale: 0.4, rotate: -20 } : false} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
          <IconTile name={d.icon} color={d.color} size={compact ? 32 : 36} />
        </motion.span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13.5px] font-medium text-ink">{d.title}</span>
            {tx.recurringId && <Repeat className="size-3 shrink-0 text-faint" aria-label="Recurring" />}
            {tx.splitId && <Users className="size-3 shrink-0 text-faint" aria-label="Split" />}
          </span>
          <span className="flex items-center gap-1.5 truncate text-[12px] text-muted">
            <span className="truncate">{d.sub}</span>
            {tx.tagIds.slice(0, 2).map((id) => {
              const t = L.tag.get(id);
              return t ? (
                <span key={id} className="hidden shrink-0 rounded-full bg-surface-2 px-1.5 text-[11px] text-muted sm:inline">
                  #{t.name}
                </span>
              ) : null;
            })}
          </span>
        </span>
        <Money value={tx.amount} sign={sign > 0} className={`shrink-0 text-[14px] font-medium ${sign > 0 ? "text-up" : sign === 0 ? "text-muted" : "text-ink"}`} />
      </button>
    </div>
  );
}
