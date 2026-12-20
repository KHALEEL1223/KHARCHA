"use client";
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from "motion/react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Copy, Download, Filter, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useStore } from "@/lib/store/store";
import { useLookups } from "@/lib/store/selectors";
import { addDays, dayLabel, monthKey, today, uid } from "@/lib/format";
import { PageHeader } from "@/components/ui/page";
import { Button, Kbd } from "@/components/ui/button";
import { Input, Select, Segmented } from "@/components/ui/field";
import { IconTile } from "@/components/ui/icon";
import { Money, useMoney } from "@/components/ui/number";
import { EmptyState, Skeleton } from "@/components/ui/empty";
import { TxRow } from "@/components/features/tx-row";
import { Modal } from "@/components/ui/sheet";
import { spring, t } from "@/lib/motion";
import { useIsMobile } from "@/lib/hooks";
import type { Transaction, TxType } from "@/lib/types";
import { toCSV, download } from "@/lib/io";

type Range = "all" | "month" | "last" | "30" | "90" | "custom";

export function TransactionsView() {
  const status = useStore((s) => s.status);
  const txs = useStore((s) => s.data.transactions);
  const categories = useStore((s) => s.data.categories);
  const accounts = useStore((s) => s.data.accounts);
  const cards = useStore((s) => s.data.cards);
  const tags = useStore((s) => s.data.tags);
  const openSheet = useStore((s) => s.openSheet);
  const remove = useStore((s) => s.remove);
  const upsertMany = useStore((s) => s.upsertMany);
  const L = useLookups();
  const fmt = useMoney();
  const params = useSearchParams();

  const [q, setQ] = useState("");
  const [type, setType] = useState<"all" | TxType>("all");
  const [range, setRange] = useState<Range>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [cat, setCat] = useState(params.get("category") ?? "");
  const [src, setSrc] = useState("");
  const [tag, setTag] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [showFilters, setShowFilters] = useState(!!params.get("category"));
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<string | null>(params.get("focus"));

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const t0 = today();
    const [rf, rt] =
      range === "month" ? [monthKey(t0) + "-01", "9999"] : range === "last" ? [monthKey(addDays(monthKey(t0) + "-01", -1)) + "-01", monthKey(t0) + "-00"] : range === "30" ? [addDays(t0, -30), "9999"] : range === "90" ? [addDays(t0, -90), "9999"] : range === "custom" ? [from || "0000", to || "9999"] : ["0000", "9999"];
    const lo = parseFloat(min),
      hi = parseFloat(max);
    return txs.filter((x) => {
      if (type !== "all" && x.type !== type) return false;
      if (x.date < rf || x.date > rt) return false;
      if (cat && x.categoryId !== cat && L.rootOf(x.categoryId)?.id !== cat) return false;
      if (src) {
        const [k, id] = src.split(":");
        if (k === "acc" && x.accountId !== id && x.toAccountId !== id) return false;
        if (k === "card" && x.cardId !== id) return false;
      }
      if (tag && !x.tagIds.includes(tag)) return false;
      if (!isNaN(lo) && x.amount < lo) return false;
      if (!isNaN(hi) && x.amount > hi) return false;
      if (needle) {
        const d = L.describe(x);
        const hay = `${d.title} ${d.sub} ${x.note} ${x.amount} ${x.tagIds.map((id) => L.tag.get(id)?.name).join(" ")}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [txs, q, type, range, from, to, cat, src, tag, min, max, L]);

  // flatten into day headers + rows for the virtual list
  const rows = useMemo(() => {
    const out: ({ kind: "day"; date: string; total: number; count: number } | { kind: "tx"; tx: Transaction })[] = [];
    let cur = "";
    let header: { kind: "day"; date: string; total: number; count: number } | null = null;
    for (const x of filtered) {
      if (x.date !== cur) {
        cur = x.date;
        header = { kind: "day", date: x.date, total: 0, count: 0 };
        out.push(header);
      }
      if (x.type === "expense") header!.total += x.amount;
      header!.count++;
      out.push({ kind: "tx", tx: x });
    }
    return out;
  }, [filtered]);

  const totals = useMemo(() => {
    let spend = 0,
      income = 0;
    for (const x of filtered) {
      if (x.type === "expense") spend += x.amount;
      if (x.type === "income") income += x.amount;
    }
    return { spend, income };
  }, [filtered]);

  const parentRef = useRef<HTMLDivElement>(null);
  const virt = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (i) => (rows[i].kind === "day" ? 44 : 60),
    overscan: 12,
  });

  useEffect(() => {
    const f = params.get("focus");
    if (f) setDetail(f);
  }, [params]);

  const activeFilters = [type !== "all", range !== "all", !!cat, !!src, !!tag, !!min, !!max].filter(Boolean).length;
  const clear = () => {
    setType("all");
    setRange("all");
    setCat("");
    setSrc("");
    setTag("");
    setMin("");
    setMax("");
    setQ("");
  };
  const toggle = (id: string) => {
    const n = new Set(sel);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setSel(n);
  };
  const bulkCategory = (cid: string) => {
    const items = txs.filter((x) => sel.has(x.id) && x.type === "expense").map((x) => ({ ...x, categoryId: cid }));
    upsertMany("transactions", items).then((ok) => ok && setSel(new Set()));
  };

  if (status !== "ready")
    return (
      <div>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="mt-6 h-11 w-full" />
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="mt-3 h-12 w-full" />
        ))}
      </div>
    );

  return (
    <div>
      <PageHeader
        title="Transactions"
        sub={
          <>
            {filtered.length.toLocaleString("en-IN")} shown · <span className="tnum">{fmt(totals.spend)}</span> spent · <span className="tnum text-up">{fmt(totals.income)}</span> in
          </>
        }
        actions={
          <>
            <Button onClick={() => download(`kharcha-transactions-${today()}.csv`, toCSV(filtered, L), "text/csv")}>
              <Download className="size-4" /> Export
            </Button>
            <Button variant="primary" onClick={() => openSheet({ kind: "quickadd" })}>
              <Plus className="size-4" /> Add <Kbd className="border-white/20 bg-white/10 text-white/80 shadow-none">N</Kbd>
            </Button>
          </>
        }
      />

      <div className="sticky top-14 z-20 -mx-4 bg-bg/90 px-4 pb-3 pt-1 backdrop-blur-md md:top-0 md:-mx-8 md:px-8">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <Input data-search value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search payee, note, tag or amount" className="pl-9 pr-10" aria-label="Search transactions" />
            <Kbd className="absolute right-3 top-1/2 -translate-y-1/2">/</Kbd>
          </div>
          <Button onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className={activeFilters ? "!border-primary" : ""}>
            <Filter className="size-4" /> Filters
            {activeFilters > 0 && <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-ink">{activeFilters}</span>}
          </Button>
        </div>
        <AnimatePresence initial={false}>
          {showFilters && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={t.slow} className="overflow-hidden">
              <div className="mt-3 grid gap-3 rounded-[14px] border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <p className="mb-1.5 text-[12px] text-muted">Type</p>
                  <Segmented
                    size="sm"
                    value={type}
                    onChange={setType}
                    options={[
                      { value: "all", label: "All" },
                      { value: "expense", label: "Spent" },
                      { value: "income", label: "Income" },
                      { value: "transfer", label: "Transfers" },
                      { value: "card_payment", label: "Card bills" },
                    ]}
                  />
                </div>
                <div className="sm:col-span-2">
                  <p className="mb-1.5 text-[12px] text-muted">Date</p>
                  <Segmented
                    size="sm"
                    value={range}
                    onChange={setRange}
                    options={[
                      { value: "all", label: "All" },
                      { value: "month", label: "This month" },
                      { value: "last", label: "Last month" },
                      { value: "30", label: "30 days" },
                      { value: "90", label: "90 days" },
                      { value: "custom", label: <CalendarDays className="size-3.5" /> },
                    ]}
                  />
                  {range === "custom" && (
                    <div className="mt-2 flex gap-2">
                      <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" className="h-9" />
                      <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" className="h-9" />
                    </div>
                  )}
                </div>
                <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className="h-9 text-[13px]">
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.parentId ? "  — " : ""}
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Select value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Account or card" className="h-9 text-[13px]">
                  <option value="">All accounts & cards</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={`acc:${a.id}`}>
                      {a.name}
                    </option>
                  ))}
                  {cards.map((c) => (
                    <option key={c.id} value={`card:${c.id}`}>
                      {c.name} •• {c.last4}
                    </option>
                  ))}
                </Select>
                <Select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Tag" className="h-9 text-[13px]">
                  <option value="">All tags</option>
                  {tags.map((x) => (
                    <option key={x.id} value={x.id}>
                      #{x.name}
                    </option>
                  ))}
                </Select>
                <div className="flex items-center gap-2">
                  <Input inputMode="decimal" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value)} aria-label="Minimum amount" className="h-9" />
                  <span className="text-faint">–</span>
                  <Input inputMode="decimal" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value)} aria-label="Maximum amount" className="h-9" />
                </div>
                {activeFilters > 0 && (
                  <button onClick={clear} className="justify-self-start text-[12.5px] font-medium text-primary hover:underline lg:col-span-4">
                    Clear all filters
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {filtered.length === 0 ? (
        txs.length === 0 ? (
          <EmptyState art="list" title="No transactions yet" body="Press N anywhere to add your first expense. It takes about five seconds." action={<Button variant="primary" onClick={() => openSheet({ kind: "quickadd" })}><Plus className="size-4" /> Add expense</Button>} />
        ) : (
          <EmptyState art="search" title="Nothing matches" body="Try a different search or loosen the filters." action={<Button onClick={clear}>Clear filters</Button>} />
        )
      ) : (
        <div ref={parentRef} className="-mx-2 h-[calc(100dvh-260px)] min-h-[420px] overflow-y-auto overscroll-contain px-2 scrollbar-none md:h-[calc(100dvh-230px)]">
          <div style={{ height: virt.getTotalSize(), position: "relative" }}>
            {virt.getVirtualItems().map((v) => {
              const r = rows[v.index];
              return (
                <div key={v.key} data-index={v.index} ref={virt.measureElement} style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${v.start}px)` }}>
                  {r.kind === "day" ? (
                    <div className="flex items-end justify-between px-2 pb-1.5 pt-4 text-[12px]">
                      <span className="font-semibold uppercase tracking-[0.06em] text-muted">{dayLabel(r.date)}</span>
                      {r.total > 0 && <Money value={r.total} className="text-faint" />}
                    </div>
                  ) : (
                    <SwipeRow onEdit={() => openSheet({ kind: "transactions", id: r.tx.id })} onDelete={() => remove("transactions", [r.tx.id], { label: "Transaction deleted" })}>
                      <motion.div layoutId={`tx-${r.tx.id}`} transition={spring} className="rounded-[12px] bg-bg">
                        <TxRow tx={r.tx} selectable selected={sel.has(r.tx.id)} onToggle={() => toggle(r.tx.id)} onClick={() => setDetail(r.tx.id)} />
                      </motion.div>
                    </SwipeRow>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* bulk bar */}
      <AnimatePresence>
        {sel.size > 0 && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={spring} className="fixed inset-x-3 bottom-[88px] z-40 mx-auto flex max-w-[640px] flex-wrap items-center gap-2 rounded-[14px] border border-line bg-ink p-2 pl-4 text-bg shadow-lg md:bottom-6 dark:bg-surface-3 dark:text-ink">
            <span className="text-[13px] font-medium">{sel.size} selected</span>
            <select onChange={(e) => e.target.value && bulkCategory(e.target.value)} value="" aria-label="Set category for selected" className="ml-auto h-8 rounded-[8px] bg-white/10 px-2 text-[12.5px] focus:outline-none dark:bg-black/20">
              <option value="">Set category…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id} className="text-ink">
                  {c.name}
                </option>
              ))}
            </select>
            <Button size="sm" variant="danger" onClick={() => (remove("transactions", [...sel], { label: `Deleted ${sel.size} transactions` }), setSel(new Set()))}>
              <Trash2 className="size-3.5" /> Delete
            </Button>
            <button onClick={() => setSel(new Set())} aria-label="Clear selection" className="grid size-8 place-items-center rounded-[8px] opacity-70 hover:opacity-100">
              <X className="size-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <TxDetail id={detail} onClose={() => setDetail(null)} />
    </div>
  );
}

/** Mobile: swipe left to reveal edit/delete. Desktop: no-op wrapper. */
function SwipeRow({ children, onEdit, onDelete }: { children: React.ReactNode; onEdit: () => void; onDelete: () => void }) {
  const mobile = useIsMobile();
  const x = useMotionValue(0);
  const opacity = useTransform(x, [-120, -40, 0], [1, 0.6, 0]);
  if (!mobile) return <>{children}</>;
  return (
    <div className="relative overflow-hidden rounded-[12px]">
      <motion.div style={{ opacity }} className="absolute inset-y-0 right-0 flex items-center gap-1 pr-1">
        <button onClick={() => (animate(x, 0, spring), onEdit())} className="grid h-[calc(100%-8px)] w-14 place-items-center rounded-[10px] bg-surface-3 text-ink" aria-label="Edit">
          <Pencil className="size-4" />
        </button>
        <button onClick={() => (animate(x, 0, spring), onDelete())} className="grid h-[calc(100%-8px)] w-14 place-items-center rounded-[10px] bg-down text-white" aria-label="Delete">
          <Trash2 className="size-4" />
        </button>
      </motion.div>
      <motion.div
        drag="x"
        style={{ x }}
        dragConstraints={{ left: -124, right: 0 }}
        dragElastic={0.1}
        dragDirectionLock
        onDragEnd={(_, i) => animate(x, i.offset.x < -60 || i.velocity.x < -400 ? -124 : 0, spring)}
        className="relative touch-pan-y"
      >
        {children}
      </motion.div>
    </div>
  );
}

/** Shared-element detail: the row's layoutId expands into this card. */
function TxDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const tx = useStore((s) => (id ? s.data.transactions.find((x) => x.id === id) : undefined));
  const openSheet = useStore((s) => s.openSheet);
  const remove = useStore((s) => s.remove);
  const upsert = useStore((s) => s.upsert);
  const L = useLookups();
  useEffect(() => {
    if (!id) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [id, onClose]);
  const d = tx ? L.describe(tx) : null;
  return (
    <AnimatePresence>
      {tx && d && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Transaction details">
          <motion.div className="absolute inset-0 bg-[rgb(10_12_11/0.38)] dark:bg-[rgb(0_0_0/0.6)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.base} onClick={onClose} />
          <motion.div layoutId={`tx-${tx.id}`} transition={spring} className="relative w-full max-w-[440px] overflow-hidden rounded-[18px] border border-line bg-bg-elev shadow-lg">
            <div className="p-6">
              <div className="flex items-start justify-between">
                <IconTile name={d.icon} color={d.color} size={48} />
                <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-[8px] text-faint hover:bg-surface-2 hover:text-ink">
                  <X className="size-4" />
                </button>
              </div>
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...t.slow, delay: 0.08 }}>
                <p className="mt-4 text-[14px] text-muted">{d.title}</p>
                <Money value={tx.amount} sign={tx.type === "income"} className={`display block text-[44px] leading-tight ${tx.type === "income" ? "text-up" : ""}`} />
                <dl className="mt-4 grid grid-cols-[100px_1fr] gap-y-2 text-[13px]">
                  <dt className="text-muted">Date</dt>
                  <dd>{dayLabel(tx.date)}</dd>
                  <dt className="text-muted">Type</dt>
                  <dd className="capitalize">{tx.type.replace("_", " ")}</dd>
                  <dt className="text-muted">Details</dt>
                  <dd>{d.sub || "—"}</dd>
                  {tx.note && d.title !== tx.note && (
                    <>
                      <dt className="text-muted">Note</dt>
                      <dd>{tx.note}</dd>
                    </>
                  )}
                  {tx.tagIds.length > 0 && (
                    <>
                      <dt className="text-muted">Tags</dt>
                      <dd className="flex flex-wrap gap-1">
                        {tx.tagIds.map((id) => (
                          <span key={id} className="rounded-full bg-surface-2 px-2 text-[12px]">
                            #{L.tag.get(id)?.name}
                          </span>
                        ))}
                      </dd>
                    </>
                  )}
                  {tx.recurringId && (
                    <>
                      <dt className="text-muted">Recurring</dt>
                      <dd>Yes, from your bills</dd>
                    </>
                  )}
                </dl>
              </motion.div>
            </div>
            <div className="flex gap-2 border-t border-line bg-surface px-6 py-3">
              <Button size="sm" onClick={() => (onClose(), openSheet({ kind: "transactions", id: tx.id }))}>
                <Pencil className="size-3.5" /> Edit
              </Button>
              <Button size="sm" onClick={() => upsert("transactions", { ...tx, id: uid("tx-"), date: today(), createdAt: new Date().toISOString() }, { label: "Duplicated for today" })}>
                <Copy className="size-3.5" /> Duplicate
              </Button>
              <Button size="sm" variant="danger" className="ml-auto" onClick={() => (remove("transactions", [tx.id], { label: "Transaction deleted" }), onClose())}>
                <Trash2 className="size-3.5" /> Delete
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
