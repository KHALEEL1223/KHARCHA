"use client";
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, CreditCard, Download, Keyboard, Moon, PiggyBank, Plus, Repeat, Search, Target, Users, Wallet } from "lucide-react";
import { Modal } from "../ui/sheet";
import { Kbd } from "../ui/button";
import { NAV } from "./nav";
import { useStore } from "@/lib/store/store";
import { setTheme } from "./theme";
import { money, dayLabel } from "@/lib/format";
import type { Currency } from "@/lib/types";

export function CommandPalette() {
  const open = useStore((s) => s.paletteOpen);
  const setOpen = useStore((s) => s.setPalette);
  const openSheet = useStore((s) => s.openSheet);
  const setShortcuts = useStore((s) => s.setShortcuts);
  const saveSettings = useStore((s) => s.saveSettings);
  const txs = useStore((s) => s.data.transactions);
  const payees = useStore((s) => s.data.payees);
  const categories = useStore((s) => s.data.categories);
  const currency = useStore((s) => s.data.settings.currency);
  const router = useRouter();
  const [q, setQ] = useState("");

  const matches = useMemo(() => {
    if (q.trim().length < 2) return [];
    const needle = q.toLowerCase();
    const pn = new Map(payees.map((p) => [p.id, p.name]));
    const cn = new Map(categories.map((c) => [c.id, c.name]));
    return txs
      .filter((t) => [t.note, pn.get(t.payeeId ?? ""), cn.get(t.categoryId ?? "")].some((s) => s?.toLowerCase().includes(needle)))
      .slice(0, 6)
      .map((t) => ({ t, label: t.note || pn.get(t.payeeId ?? "") || cn.get(t.categoryId ?? "") || "Transaction" }));
  }, [q, txs, payees, categories]);

  const run = (fn: () => void) => {
    setOpen(false);
    setQ("");
    setTimeout(fn, 10);
  };
  const item = "flex h-10 cursor-pointer items-center gap-3 rounded-[8px] px-3 text-[13.5px] text-ink-2 data-[selected=true]:text-ink";
  const ic = "size-4 text-faint";

  return (
    <Modal open={open} onClose={() => setOpen(false)} label="Command palette" width={600}>
      <Command loop label="Command palette" shouldFilter>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 text-faint" />
          <Command.Input autoFocus value={q} onValueChange={setQ} placeholder="Type a command or search transactions…" className="h-13 w-full bg-transparent py-4 text-[15px] placeholder:text-faint focus:outline-none" />
          <Kbd>Esc</Kbd>
        </div>
        <Command.List className="max-h-[min(420px,60vh)] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-8 text-center text-[13px] text-muted">Nothing matches “{q}”.</Command.Empty>
          {matches.length > 0 && (
            <Command.Group heading="Transactions">
              {matches.map(({ t, label }) => (
                <Command.Item key={t.id} value={`tx ${label} ${t.id}`} className={item} onSelect={() => run(() => router.push(`/transactions?focus=${t.id}`))}>
                  <ArrowLeftRight className={ic} />
                  <span className="flex-1 truncate">{label}</span>
                  <span className="text-[12px] text-faint">{dayLabel(t.date)}</span>
                  <span className="tnum text-[13px]">{money(t.amount, currency)}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          <Command.Group heading="Create">
            <Command.Item className={item} onSelect={() => run(() => openSheet({ kind: "quickadd" }))}>
              <Plus className={ic} /> Add expense <Kbd className="ml-auto">N</Kbd>
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => openSheet({ kind: "quickadd", preset: { type: "income" } }))}>
              <ArrowDownLeft className={ic} /> Add income
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => openSheet({ kind: "quickadd", preset: { type: "transfer" } }))}>
              <ArrowLeftRight className={ic} /> Transfer between accounts
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => openSheet({ kind: "accounts" }))}>
              <Wallet className={ic} /> New account
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => openSheet({ kind: "cards" }))}>
              <CreditCard className={ic} /> New card
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => openSheet({ kind: "budgets" }))}>
              <PiggyBank className={ic} /> New budget
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => openSheet({ kind: "recurring" }))}>
              <Repeat className={ic} /> New recurring bill
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => openSheet({ kind: "goals" }))}>
              <Target className={ic} /> New savings goal
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => openSheet({ kind: "splits" }))}>
              <Users className={ic} /> Split a bill
            </Command.Item>
          </Command.Group>
          <Command.Group heading="Go to">
            {NAV.map((n) => (
              <Command.Item key={n.href} value={`go ${n.label}`} className={item} onSelect={() => run(() => router.push(n.href))}>
                <n.icon className={ic} /> {n.label}
                <span className="ml-auto flex gap-1">
                  <Kbd>G</Kbd>
                  <Kbd>{n.key.toUpperCase()}</Kbd>
                </span>
              </Command.Item>
            ))}
          </Command.Group>
          <Command.Group heading="Preferences">
            <Command.Item className={item} onSelect={() => run(() => setTheme(!document.documentElement.classList.contains("dark")))}>
              <Moon className={ic} /> Toggle dark mode
            </Command.Item>
            {(["INR", "USD", "EUR", "GBP", "AED"] as Currency[]).map((c) => (
              <Command.Item key={c} value={`currency ${c}`} className={item} onSelect={() => run(() => saveSettings({ currency: c }))}>
                <span className="w-4 text-center text-faint">{money(0, c).replace(/[\d.,\s]/g, "")}</span> Show amounts in {c}
                {currency === c && <span className="ml-auto text-[12px] text-primary">Current</span>}
              </Command.Item>
            ))}
            <Command.Item className={item} onSelect={() => run(() => router.push("/settings#data"))}>
              <Download className={ic} /> Export or import data
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => setShortcuts(true))}>
              <Keyboard className={ic} /> Keyboard shortcuts <Kbd className="ml-auto">?</Kbd>
            </Command.Item>
          </Command.Group>
        </Command.List>
      </Command>
    </Modal>
  );
}
