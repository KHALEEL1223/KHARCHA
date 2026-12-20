"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Plus, Trash2, X } from "lucide-react";
import { Sheet } from "../ui/sheet";
import { AmountInput, Field, Input, Segmented, Select, inputCls } from "../ui/field";
import { Button, Kbd } from "../ui/button";
import { Icon, IconTile } from "../ui/icon";
import { useStore } from "@/lib/store/store";
import { addDays, currencySymbol, shortDate, today, uid } from "@/lib/format";
import { spring, t } from "@/lib/motion";
import type { Category, ID, Payee, Tag, Transaction, TxType } from "@/lib/types";
import { isTypingTarget } from "@/lib/hooks";
import { toast } from "@/lib/store/toast";
import { SWATCHES } from "../ui/field";

/** Rank categories for a new expense: payee default > keyword match > recent frequency. */
export function suggestCategories(txs: Transaction[], categories: Category[], payees: Payee[], text: string, n = 6): Category[] {
  const t0 = today();
  const cutoff = addDays(t0, -75);
  const score = new Map<ID, number>();
  const bump = (id: ID | null | undefined, v: number) => id && score.set(id, (score.get(id) ?? 0) + v);
  for (const x of txs) {
    if (x.type !== "expense" || x.date < cutoff) continue;
    bump(x.categoryId, 1 + (x.date >= addDays(t0, -14) ? 0.6 : 0));
  }
  const q = text.trim().toLowerCase();
  if (q) {
    const p = payees.find((p) => p.name.toLowerCase() === q) ?? payees.find((p) => p.name.toLowerCase().startsWith(q));
    if (p) bump(p.defaultCategoryId, 1000);
    for (const c of categories) if (c.name.toLowerCase().includes(q)) bump(c.id, 400);
    for (const x of txs) if (x.note && x.note.toLowerCase().includes(q)) bump(x.categoryId, 30);
  }
  const usable = categories.filter((c) => c.kind === "expense");
  return [...usable].sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0) || a.sortOrder - b.sortOrder).slice(0, n);
}

type Kind = TxType;

export function QuickAdd({ open, onClose, editId, preset }: { open: boolean; onClose: () => void; editId?: ID | null; preset?: Record<string, unknown> }) {
  const data = useStore((s) => s.data);
  const upsert = useStore((s) => s.upsert);
  const upsertMany = useStore((s) => s.upsertMany);
  const remove = useStore((s) => s.remove);
  const symbol = currencySymbol(data.settings.currency);
  const editing = editId ? data.transactions.find((x) => x.id === editId) : undefined;

  const lastUsed = data.transactions.find((x) => x.type === "expense");
  const [type, setType] = useState<Kind>("expense");
  const [amount, setAmount] = useState("");
  const [text, setText] = useState("");
  const [categoryId, setCategoryId] = useState<ID | null>(null);
  const [incomeSourceId, setIncomeSourceId] = useState<ID | null>(null);
  const [payFrom, setPayFrom] = useState<string>(""); // "acc:<id>" or "card:<id>"
  const [toAccountId, setToAccountId] = useState<ID>("");
  const [cardId, setCardId] = useState<ID>("");
  const [date, setDate] = useState(today());
  const [tagIds, setTagIds] = useState<ID[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [showPayees, setShowPayees] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [landed, setLanded] = useState(0);
  const amountRef = useRef<HTMLInputElement>(null);

  // reset on open
  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setType(editing.type);
      setAmount(String(editing.amount));
      setText(editing.note || data.payees.find((p) => p.id === editing.payeeId)?.name || "");
      setCategoryId(editing.categoryId ?? null);
      setIncomeSourceId(editing.incomeSourceId ?? null);
      setPayFrom(editing.cardId && editing.type === "expense" ? `card:${editing.cardId}` : editing.accountId ? `acc:${editing.accountId}` : "");
      setToAccountId(editing.toAccountId ?? "");
      setCardId(editing.cardId ?? "");
      setDate(editing.date);
      setTagIds(editing.tagIds);
    } else {
      setType((preset?.type as Kind) ?? "expense");
      setAmount("");
      setText("");
      setCategoryId((preset?.categoryId as ID) ?? null);
      setIncomeSourceId(data.incomeSources[0]?.id ?? null);
      setPayFrom(lastUsed ? (lastUsed.cardId ? `card:${lastUsed.cardId}` : `acc:${lastUsed.accountId}`) : data.accounts[0] ? `acc:${data.accounts[0].id}` : "");
      setToAccountId(data.accounts[1]?.id ?? "");
      setCardId(data.cards.find((c) => c.kind === "credit")?.id ?? "");
      setDate(today());
      setTagIds([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editId]);

  const suggestions = useMemo(() => suggestCategories(data.transactions, data.categories, data.payees, text), [data.transactions, data.categories, data.payees, text]);
  // auto-pick the top suggestion when a known payee is typed
  useEffect(() => {
    if (type !== "expense" || editing) return;
    const p = data.payees.find((p) => p.name.toLowerCase() === text.trim().toLowerCase());
    if (p?.defaultCategoryId) setCategoryId(p.defaultCategoryId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const payeeMatches = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (!q) return [];
    return data.payees.filter((p) => p.name.toLowerCase().includes(q) && p.name.toLowerCase() !== q).slice(0, 5);
  }, [text, data.payees]);

  const catById = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);
  const selectedCat = categoryId ? catById.get(categoryId) : null;
  const shownCats = selectedCat && !suggestions.some((s) => s.id === selectedCat.id) ? [selectedCat, ...suggestions.slice(0, 5)] : suggestions;

  async function save(another = false) {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      setError("Enter an amount");
      amountRef.current?.focus();
      return;
    }
    let payeeId: ID | null = null;
    const newPayees: Payee[] = [];
    if (type === "expense" && text.trim()) {
      const existing = data.payees.find((p) => p.name.toLowerCase() === text.trim().toLowerCase());
      if (existing) payeeId = existing.id;
      else if (text.trim().length <= 40 && !/\s{2,}/.test(text)) {
        // create payee on the fly
        const p: Payee = { id: uid("pay-"), name: text.trim(), defaultCategoryId: categoryId };
        newPayees.push(p);
        payeeId = p.id;
      }
    }
    const [kind, id] = payFrom.split(":");
    const tx: Transaction = {
      id: editing?.id ?? uid("tx-"),
      type,
      amount: Math.round(amt * 100) / 100,
      date,
      note: type === "expense" && payeeId ? "" : text.trim(),
      categoryId: type === "expense" ? categoryId : null,
      incomeSourceId: type === "income" ? incomeSourceId : null,
      accountId: type === "expense" ? (kind === "acc" ? id : null) : type === "income" || type === "transfer" || type === "card_payment" ? (kind === "acc" ? id : data.accounts[0]?.id ?? null) : null,
      cardId: type === "expense" ? (kind === "card" ? id : null) : type === "card_payment" ? cardId : null,
      toAccountId: type === "transfer" ? toAccountId : null,
      payeeId,
      tagIds,
      recurringId: editing?.recurringId ?? null,
      splitId: editing?.splitId ?? null,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    };
    if (type === "transfer" && (!tx.accountId || !tx.toAccountId || tx.accountId === tx.toAccountId)) return setError("Pick two different accounts");
    if (type === "card_payment" && (!tx.cardId || !tx.accountId)) return setError("Pick a card and the account you paid from");
    if (newPayees.length) upsertMany("payees", newPayees);
    const label = editing ? "Transaction updated" : type === "expense" ? "Expense added" : type === "income" ? "Income added" : type === "transfer" ? "Transfer recorded" : "Card payment recorded";
    const ok = await upsert("transactions", tx, { label });
    if (!ok) return;
    if (another && !editing) {
      setLanded((n) => n + 1);
      setAmount("");
      setText("");
      setTagIds([]);
      setCategoryId(null);
      amountRef.current?.focus();
    } else onClose();
  }

  // quick keys inside the sheet
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        save(true);
        return;
      }
      if (e.key === "Enter" && !e.shiftKey && (e.target as HTMLElement).tagName === "INPUT" && !(e.target as HTMLElement).dataset.noSubmit) {
        e.preventDefault();
        save(false);
        return;
      }
      if (e.altKey && /^[1-6]$/.test(e.key)) {
        const c = shownCats[Number(e.key) - 1];
        if (c) {
          e.preventDefault();
          setCategoryId(c.id);
        }
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (e.key === "t") setDate(today());
      if (e.key === "y") setDate(addDays(today(), -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function addTag(name: string) {
    const n = name.trim().toLowerCase().replace(/\s+/g, "-");
    if (!n) return;
    const existing = data.tags.find((t) => t.name === n);
    if (existing) {
      if (!tagIds.includes(existing.id)) setTagIds([...tagIds, existing.id]);
    } else {
      const tag: Tag = { id: uid("tag-"), name: n, color: SWATCHES[data.tags.length % SWATCHES.length] };
      upsert("tags", tag, { silent: true });
      setTagIds([...tagIds, tag.id]);
      toast(`Created tag #${n}`);
    }
    setTagDraft("");
  }

  const dateChips = [
    { label: "Today", v: today() },
    { label: "Yesterday", v: addDays(today(), -1) },
    { label: "2 days ago", v: addDays(today(), -2) },
  ];
  const sources = [
    ...data.accounts.filter((a) => !a.archived).map((a) => ({ key: `acc:${a.id}`, name: a.name, color: a.color, icon: a.icon, sub: a.type === "upi" ? "UPI" : a.type === "cash" ? "Cash" : "Bank" })),
    ...data.cards.map((c) => ({ key: `card:${c.id}`, name: c.name, color: c.color, icon: "CreditCard", sub: `•• ${c.last4}` })),
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? "Edit transaction" : type === "expense" ? "Add expense" : type === "income" ? "Add income" : type === "transfer" ? "Transfer" : "Pay card bill"}
      description={editing ? undefined : "Amount first. Enter saves, Ctrl+Enter saves and starts another."}
      width={480}
      footer={
        <>
          {editing && (
            <Button
              variant="danger"
              size="md"
              className="mr-auto"
              onClick={() => {
                remove("transactions", [editing.id], { label: "Transaction deleted" });
                onClose();
              }}
            >
              <Trash2 className="size-4" /> Delete
            </Button>
          )}
          {!editing && (
            <Button variant="ghost" onClick={() => save(true)}>
              Save & add another
            </Button>
          )}
          <Button variant="primary" onClick={() => save(false)}>
            {editing ? "Save changes" : "Save"} <Kbd className="border-white/20 bg-white/10 text-white/80 shadow-none">↵</Kbd>
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <Segmented
          name="Transaction type"
          value={type}
          onChange={(v) => setType(v)}
          className="w-full"
          options={[
            { value: "expense", label: "Expense" },
            { value: "income", label: "Income" },
            { value: "transfer", label: "Transfer" },
            { value: "card_payment", label: "Card bill" },
          ]}
        />

        <div className="relative">
          <AmountInput ref={amountRef} value={amount} onChange={(v) => (setAmount(v), setError(null))} symbol={symbol} size="lg" autoFocus aria-label="Amount" />
          <AnimatePresence>
            {landed > 0 && (
              <motion.span key={landed} initial={{ opacity: 0, y: 6, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={spring} className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[11.5px] font-medium text-primary">
                <Check className="size-3" strokeWidth={3} /> Saved, add the next one
              </motion.span>
            )}
          </AnimatePresence>
          {error && (
            <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-1.5 text-[12px] text-down" role="alert">
              {error}
            </motion.p>
          )}
        </div>

        <AnimatePresence mode="popLayout" initial={false}>
          {type === "expense" && (
            <motion.div key="exp" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={t.base} className="flex flex-col gap-5">
              <div className="relative">
                <Input value={text} onChange={(e) => (setText(e.target.value), setShowPayees(true))} onBlur={() => setTimeout(() => setShowPayees(false), 120)} placeholder="Where or what? e.g. Fresh Basket, auto to office" aria-label="Payee or note" />
                <AnimatePresence>
                  {showPayees && payeeMatches.length > 0 && (
                    <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={t.fast} className="absolute inset-x-0 top-11 z-10 overflow-hidden rounded-[10px] border border-line bg-bg-elev p-1 shadow-md">
                      {payeeMatches.map((p) => (
                        <li key={p.id}>
                          <button onMouseDown={(e) => e.preventDefault()} onClick={() => (setText(p.name), setShowPayees(false), p.defaultCategoryId && setCategoryId(p.defaultCategoryId))} className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 text-left text-[13px] hover:bg-surface-2">
                            {p.name}
                            {p.defaultCategoryId && <span className="text-[12px] text-faint">{catById.get(p.defaultCategoryId)?.name}</span>}
                          </button>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
                {text.trim() && !data.payees.some((p) => p.name.toLowerCase() === text.trim().toLowerCase()) && <p className="mt-1.5 text-[12px] text-faint">“{text.trim()}” will be saved as a new payee.</p>}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-medium text-ink-2">Category</span>
                  <span className="text-[11.5px] text-faint">
                    Suggested · <Kbd>Alt</Kbd> + <Kbd>1</Kbd>–<Kbd>6</Kbd>
                  </span>
                </div>
                <motion.div layout className="grid grid-cols-3 gap-2">
                  {shownCats.map((c, i) => {
                    const on = c.id === categoryId;
                    const parent = c.parentId ? catById.get(c.parentId) : null;
                    return (
                      <motion.button
                        layout
                        key={c.id}
                        onClick={() => setCategoryId(on ? null : c.id)}
                        transition={spring}
                        whileTap={{ scale: 0.96 }}
                        aria-pressed={on}
                        className={`relative flex items-center gap-2 rounded-[10px] border p-2 text-left text-[12.5px] transition-colors ${on ? "border-primary bg-primary-soft" : "border-line bg-surface hover:border-line-strong"}`}
                      >
                        <IconTile name={c.icon} color={c.color} size={28} />
                        <span className="min-w-0 leading-tight">
                          <span className="block truncate font-medium">{c.name}</span>
                          {parent && <span className="block truncate text-[11px] text-faint">{parent.name}</span>}
                        </span>
                        <span className="absolute right-1.5 top-1 text-[10px] text-faint">{i + 1}</span>
                      </motion.button>
                    );
                  })}
                </motion.div>
                <Select className="mt-2 h-9 text-[13px]" value={categoryId ?? ""} onChange={(e) => setCategoryId(e.target.value || null)} aria-label="All categories">
                  <option value="">All categories…</option>
                  {data.categories
                    .filter((c) => c.kind === "expense" && !c.parentId)
                    .map((c) => (
                      <optgroup key={c.id} label={c.name}>
                        <option value={c.id}>{c.name}</option>
                        {data.categories
                          .filter((s) => s.parentId === c.id)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {"  "}
                              {s.name}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                </Select>
              </div>
            </motion.div>
          )}
          {type === "income" && (
            <motion.div key="inc" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={t.base} className="flex flex-col gap-4">
              <div>
                <span className="mb-2 block text-[13px] font-medium text-ink-2">Source</span>
                <div className="flex flex-wrap gap-2">
                  {data.incomeSources.map((s) => (
                    <Chip key={s.id} on={incomeSourceId === s.id} onClick={() => setIncomeSourceId(s.id)} color={s.color} icon={s.icon}>
                      {s.name}
                    </Chip>
                  ))}
                  {data.incomeSources.length === 0 && <p className="text-[12.5px] text-muted">Add income sources in Settings to tag where money comes from.</p>}
                </div>
              </div>
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Note (optional)" aria-label="Note" />
            </motion.div>
          )}
          {(type === "transfer" || type === "card_payment") && (
            <motion.div key="tr" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={t.base} className="flex flex-col gap-4">
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <Field label="From">
                  {(id) => (
                    <Select id={id} value={payFrom.startsWith("acc:") ? payFrom : ""} onChange={(e) => setPayFrom(e.target.value)}>
                      <option value="">Choose…</option>
                      {data.accounts.map((a) => (
                        <option key={a.id} value={`acc:${a.id}`}>
                          {a.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <ArrowRight className="mb-3 size-4 text-faint" />
                {type === "transfer" ? (
                  <Field label="To">
                    {(id) => (
                      <Select id={id} value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
                        <option value="">Choose…</option>
                        {data.accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                ) : (
                  <Field label="Card">
                    {(id) => (
                      <Select id={id} value={cardId} onChange={(e) => setCardId(e.target.value)}>
                        <option value="">Choose…</option>
                        {data.cards
                          .filter((c) => c.kind === "credit")
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} •• {c.last4}
                            </option>
                          ))}
                      </Select>
                    )}
                  </Field>
                )}
              </div>
              <p className="rounded-[10px] bg-surface-2 px-3 py-2 text-[12.5px] text-muted">
                {type === "transfer" ? "Transfers move money between your own accounts. They never count as spending or income." : "Paying a card bill isn't counted as spending again. Your purchases were already counted when you made them."}
              </p>
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Note (optional)" aria-label="Note" />
            </motion.div>
          )}
        </AnimatePresence>

        <div>
          <span className="mb-2 block text-[13px] font-medium text-ink-2">Date</span>
          <div className="flex flex-wrap items-center gap-2">
            {dateChips.map((d) => (
              <Chip key={d.label} on={date === d.v} onClick={() => setDate(d.v)}>
                {d.label}
              </Chip>
            ))}
            <label className={`relative flex h-8 items-center rounded-full border px-3 text-[12.5px] ${dateChips.some((d) => d.v === date) ? "border-line text-muted" : "border-primary bg-primary-soft text-ink"}`}>
              {dateChips.some((d) => d.v === date) ? "Pick date" : shortDate(date)}
              <input type="date" value={date} max={addDays(today(), 366)} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Pick a date" />
            </label>
          </div>
        </div>

        {(type === "expense" || type === "income") && (
          <div>
            <span className="mb-2 block text-[13px] font-medium text-ink-2">{type === "expense" ? "Paid with" : "Received in"}</span>
            <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 scrollbar-none">
              {sources
                .filter((s) => type === "expense" || s.key.startsWith("acc:"))
                .map((s) => {
                  const on = payFrom === s.key;
                  return (
                    <motion.button
                      key={s.key}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setPayFrom(s.key)}
                      aria-pressed={on}
                      className={`flex shrink-0 items-center gap-2 rounded-[10px] border py-1.5 pl-1.5 pr-3 text-left transition-colors ${on ? "border-primary bg-primary-soft" : "border-line bg-surface hover:border-line-strong"}`}
                    >
                      <IconTile name={s.icon} color={s.color} size={28} />
                      <span className="leading-tight">
                        <span className="block text-[12.5px] font-medium">{s.name}</span>
                        <span className="block text-[11px] text-faint">{s.sub}</span>
                      </span>
                    </motion.button>
                  );
                })}
            </div>
          </div>
        )}

        {type === "expense" && (
          <div>
            <span className="mb-2 block text-[13px] font-medium text-ink-2">Tags</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <AnimatePresence initial={false}>
                {tagIds.map((id) => {
                  const tg = data.tags.find((t) => t.id === id);
                  if (!tg) return null;
                  return (
                    <motion.span key={id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={spring} className="flex h-7 items-center gap-1 rounded-full bg-surface-2 pl-2.5 pr-1 text-[12px]">
                      #{tg.name}
                      <button onClick={() => setTagIds(tagIds.filter((x) => x !== id))} aria-label={`Remove ${tg.name}`} className="grid size-5 place-items-center rounded-full text-faint hover:bg-surface-3 hover:text-ink">
                        <X className="size-3" />
                      </button>
                    </motion.span>
                  );
                })}
              </AnimatePresence>
              <input
                value={tagDraft}
                data-no-submit="1"
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    e.stopPropagation();
                    addTag(tagDraft);
                  }
                }}
                list="kh-tags"
                placeholder={tagIds.length ? "Add tag" : "Add a tag and press Enter"}
                className="h-7 min-w-[140px] flex-1 bg-transparent text-[12.5px] placeholder:text-faint focus:outline-none"
                aria-label="Add tag"
              />
              <datalist id="kh-tags">
                {data.tags.map((t) => (
                  <option key={t.id} value={t.name} />
                ))}
              </datalist>
            </div>
            {data.tags.filter((t) => !tagIds.includes(t.id)).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {data.tags
                  .filter((t) => !tagIds.includes(t.id))
                  .slice(0, 6)
                  .map((t) => (
                    <button key={t.id} onClick={() => setTagIds([...tagIds, t.id])} className="flex h-6 items-center gap-1 rounded-full border border-dashed border-line-strong px-2 text-[11.5px] text-muted transition-colors hover:border-primary hover:text-ink">
                      <Plus className="size-3" /> {t.name}
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function Chip({ on, onClick, children, color, icon }: { on: boolean; onClick: () => void; children: React.ReactNode; color?: string; icon?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      aria-pressed={on}
      className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] transition-colors ${on ? "border-primary bg-primary-soft text-ink" : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink"}`}
    >
      {icon && <Icon name={icon} className="size-3.5" />}
      {color && !icon && <span className="size-2 rounded-full" style={{ background: color }} />}
      {children}
    </motion.button>
  );
}

export { inputCls };
