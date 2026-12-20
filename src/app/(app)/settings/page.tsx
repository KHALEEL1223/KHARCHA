"use client";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { Check, Database, Download, FileJson, FileSpreadsheet, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { useStore } from "@/lib/store/store";
import { useLookups } from "@/lib/store/selectors";
import { money, today } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Input, Segmented, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/sheet";
import { setTheme, useDark } from "@/components/shell/theme";
import { download, exportJSON, guessMapping, parseCSV, parseJSONBackup, rowsToTransactions, toCSV, type CsvParse, type Mapping } from "@/lib/io";
import { resetDemo } from "@/lib/store/local-adapter";
import { toast } from "@/lib/store/toast";
import { spring, t } from "@/lib/motion";
import type { Currency, Dataset } from "@/lib/types";

const CURRENCIES: { c: Currency; name: string }[] = [
  { c: "INR", name: "Indian rupee" },
  { c: "USD", name: "US dollar" },
  { c: "EUR", name: "Euro" },
  { c: "GBP", name: "British pound" },
  { c: "AED", name: "UAE dirham" },
];

export default function SettingsPage() {
  const data = useStore((s) => s.data);
  const mode = useStore((s) => s.mode);
  const saveSettings = useStore((s) => s.saveSettings);
  const openSheet = useStore((s) => s.openSheet);
  const remove = useStore((s) => s.remove);
  const replaceAll = useStore((s) => s.replaceAll);
  const upsert = useStore((s) => s.upsert);
  const L = useLookups();
  const dark = useDark();
  const [name, setName] = useState(data.settings.name);
  const [csv, setCsv] = useState<CsvParse | null>(null);
  const jsonRef = useRef<HTMLInputElement>(null);

  async function importJSON(file: File) {
    try {
      const next = parseJSONBackup(await file.text());
      const prev: Dataset = structuredClone(data);
      await replaceAll(next);
      toast(`Restored ${next.transactions.length.toLocaleString("en-IN")} transactions from backup`, {
        tone: "success",
        action: { label: "Undo", onClick: () => replaceAll(prev).then(() => toast("Previous data restored")) },
      });
    } catch (e) {
      toast("That file isn't a Kharcha backup", { tone: "error", description: e instanceof Error ? e.message : undefined });
    }
  }

  return (
    <div>
      <PageHeader title="Settings" sub={mode === "demo" ? "You're in the demo. Everything here is stored in this browser only." : "Changes sync to your account."} />
      <div className="grid gap-5 lg:grid-cols-12">
        <Panel className="lg:col-span-7" title="Currency">
          <div className="grid gap-2 sm:grid-cols-2">
            {CURRENCIES.map(({ c, name }) => {
              const on = data.settings.currency === c;
              return (
                <motion.button
                  key={c}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => saveSettings({ currency: c }).then(() => toast(`Showing amounts in ${c}`, { tone: "success" }))}
                  aria-pressed={on}
                  className={`relative flex items-center justify-between rounded-[12px] border px-4 py-3 text-left transition-colors ${on ? "border-primary bg-primary-soft" : "border-line hover:border-line-strong"}`}
                >
                  <span>
                    <span className="block text-[13.5px] font-medium">
                      {c} · {name}
                    </span>
                    <span className="tnum block text-[12.5px] text-muted">{money(1234567.5, c, { decimals: true })}</span>
                  </span>
                  <AnimatePresence>
                    {on && (
                      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring} className="grid size-5 place-items-center rounded-full bg-primary text-primary-ink">
                        <Check className="size-3" strokeWidth={3} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              );
            })}
          </div>
          <p className="mt-3 text-[12px] text-muted">Changes how amounts are shown. It doesn't convert existing amounts.</p>
        </Panel>

        <Panel className="lg:col-span-5" title="You" delay={0.05}>
          <label className="text-[13px] font-medium text-ink-2" htmlFor="nm">
            What should we call you?
          </label>
          <div className="mt-1.5 flex gap-2">
            <Input id="nm" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveSettings({ name })} />
            <Button onClick={() => saveSettings({ name }).then(() => toast("Saved", { tone: "success" }))} disabled={name === data.settings.name}>
              Save
            </Button>
          </div>
          <p className="mb-2 mt-6 text-[13px] font-medium text-ink-2">Appearance</p>
          <Segmented value={dark ? "dark" : "light"} onChange={(v) => setTheme(v === "dark")} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
        </Panel>

        <Panel className="lg:col-span-12" title="Your data" delay={0.05}>
          <div id="data" className="grid gap-3 md:grid-cols-4">
            <DataTile icon={<FileSpreadsheet className="size-5" />} title="Export CSV" body="All transactions, opens in Excel or Sheets." onClick={() => (download(`kharcha-${today()}.csv`, toCSV(data.transactions, L), "text/csv"), toast("CSV exported", { tone: "success" }))} />
            <DataTile icon={<FileJson className="size-5" />} title="Back up (JSON)" body="Everything: accounts, budgets, goals, splits." onClick={() => (download(`kharcha-backup-${today()}.json`, exportJSON(data), "application/json"), toast("Backup downloaded", { tone: "success" }))} />
            <DataTile icon={<Upload className="size-5" />} title="Import CSV" body="Bank statement or another app. Map the columns." onClick={() => document.getElementById("csv-in")?.click()} />
            <DataTile icon={<Database className="size-5" />} title="Restore backup" body="Replaces everything with a JSON backup. You can undo." onClick={() => jsonRef.current?.click()} />
          </div>
          <input
            id="csv-in"
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setCsv(parseCSV(await f.text()));
              e.target.value = "";
            }}
          />
          <input ref={jsonRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => (e.target.files?.[0] && importJSON(e.target.files[0]), (e.target.value = ""))} />
          {mode === "demo" && (
            <div className="mt-4 flex items-center justify-between rounded-[12px] border border-dashed border-line-strong px-4 py-3">
              <p className="text-[13px] text-muted">Reset the demo to its original sample data.</p>
              <Button size="sm" onClick={() => (resetDemo(), location.reload())}>
                <RotateCcw className="size-3.5" /> Reset demo
              </Button>
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-6" title="Tags" action={<Button size="sm" onClick={() => openSheet({ kind: "tags" })}><Plus className="size-3.5" /> New tag</Button>}>
          {data.tags.length ? (
            <div className="flex flex-wrap gap-2">
              <AnimatePresence initial={false}>
                {data.tags.map((tg) => {
                  const n = data.transactions.filter((x) => x.tagIds.includes(tg.id)).length;
                  return (
                    <motion.button layout key={tg.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring} onClick={() => openSheet({ kind: "tags", id: tg.id })} className="flex h-8 items-center gap-2 rounded-full border border-line px-3 text-[12.5px] hover:border-line-strong">
                      <span className="size-2 rounded-full" style={{ background: tg.color }} />#{tg.name}
                      <span className="text-faint">{n}</span>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          ) : (
            <p className="text-[13px] text-muted">Tags are created as you type them in quick add.</p>
          )}
        </Panel>

        <Panel className="lg:col-span-6" title="Payees" delay={0.05}>
          {data.payees.length ? (
            <ul className="-mx-2 max-h-[320px] overflow-y-auto">
              <AnimatePresence initial={false}>
                {data.payees.map((p) => (
                  <motion.li key={p.id} layout exit={{ opacity: 0, x: 20 }} transition={t.base} className="group flex items-center gap-3 rounded-[10px] px-2 py-1.5 hover:bg-surface-2">
                    <span className="flex-1 truncate text-[13px]">{p.name}</span>
                    <Select value={p.defaultCategoryId ?? ""} onChange={(e) => upsert("payees", { ...p, defaultCategoryId: e.target.value || null }, { label: "Default category saved" })} aria-label={`Default category for ${p.name}`} className="h-8 w-44 text-[12px]">
                      <option value="">No default</option>
                      {data.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                    <button onClick={() => remove("payees", [p.id], { label: `${p.name} removed` })} aria-label={`Delete ${p.name}`} className="grid size-8 place-items-center rounded-[8px] text-faint opacity-0 transition-opacity hover:bg-down-soft hover:text-down focus-visible:opacity-100 group-hover:opacity-100">
                      <Trash2 className="size-3.5" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="text-[13px] text-muted">Payees are created as you add expenses.</p>
          )}
        </Panel>
      </div>
      <CsvImport parsed={csv} onClose={() => setCsv(null)} />
    </div>
  );
}

function DataTile({ icon, title, body, onClick }: { icon: React.ReactNode; title: string; body: string; onClick: () => void }) {
  return (
    <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} transition={spring} onClick={onClick} className="flex flex-col items-start gap-2 rounded-[14px] border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong">
      <span className="grid size-9 place-items-center rounded-[10px] bg-surface-2 text-ink-2">{icon}</span>
      <span className="text-[13.5px] font-medium">{title}</span>
      <span className="text-[12px] text-muted">{body}</span>
    </motion.button>
  );
}

function CsvImport({ parsed, onClose }: { parsed: CsvParse | null; onClose: () => void }) {
  const accounts = useStore((s) => s.data.accounts);
  const categories = useStore((s) => s.data.categories);
  const currency = useStore((s) => s.data.settings.currency);
  const upsertMany = useStore((s) => s.upsertMany);
  const remove = useStore((s) => s.remove);
  const [m, setM] = useState<Mapping | null>(null);
  const [acc, setAcc] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const mapping = m ?? (parsed ? guessMapping(parsed.headers) : null);
  const account = acc || accounts[0]?.id || "";
  const result = parsed && mapping ? rowsToTransactions(parsed.rows, mapping, { accountId: account || null, categories }) : null;

  const close = () => {
    setM(null);
    onClose();
  };
  async function go() {
    if (!result?.transactions.length) return;
    setBusy(true);
    const ok = await upsertMany("transactions", result.transactions);
    setBusy(false);
    if (ok) {
      const ids = result.transactions.map((x) => x.id);
      toast(`Imported ${ids.length} transactions`, { tone: "success", action: { label: "Undo", onClick: () => remove("transactions", ids, { label: "Import undone" }) } });
      close();
    }
  }
  const col = (key: keyof Mapping, label: string, optional = false) => (
    <label className="flex flex-col gap-1 text-[12px] text-muted">
      {label}
      <Select value={mapping?.[key] ?? ""} onChange={(e) => setM({ ...mapping!, [key]: e.target.value || undefined } as Mapping)} className="h-9 text-[13px]">
        {optional && <option value="">Not in file</option>}
        {!optional && <option value="">Choose column…</option>}
        {parsed?.headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </Select>
    </label>
  );

  return (
    <Modal open={!!parsed} onClose={close} label="Import CSV" width={820}>
      <div className="border-b border-line px-6 py-4">
        <h2 className="display-sm text-xl">Import transactions</h2>
        <p className="text-[13px] text-muted">
          {parsed?.rows.length ?? 0} rows found. Check the column mapping, then the preview. Dates like 19/12/2026 are read as day/month.
        </p>
      </div>
      <div className="max-h-[65vh] overflow-y-auto px-6 py-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {col("date", "Date")}
          {col("description", "Description")}
          {col("amount", "Amount (negative = spend)")}
          {col("debit", "Debit column", true)}
          {col("credit", "Credit column", true)}
          {col("category", "Category", true)}
          <label className="flex flex-col gap-1 text-[12px] text-muted">
            Into account
            <Select value={account} onChange={(e) => setAcc(e.target.value)} className="h-9 text-[13px]">
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </label>
        </div>
        <div className="mt-5 overflow-hidden rounded-[12px] border border-line">
          <table className="w-full text-[12.5px]">
            <thead className="bg-surface-2 text-left text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Description</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {result?.transactions.slice(0, 8).map((x, i) => (
                <motion.tr key={x.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...t.base, delay: i * 0.03 }} className="border-t border-line">
                  <td className="tnum px-3 py-2">{x.date}</td>
                  <td className="max-w-[300px] truncate px-3 py-2">{x.note}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${x.type === "income" ? "bg-up-soft text-up" : "bg-surface-2 text-muted"}`}>{x.type === "income" ? "Income" : "Expense"}</span>
                  </td>
                  <td className="tnum px-3 py-2 text-right">{money(x.amount, currency, { decimals: true })}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          {!result?.transactions.length && <p className="px-3 py-6 text-center text-[13px] text-muted">No rows could be read with this mapping yet.</p>}
        </div>
        {result && result.errors.length > 0 && <p className="mt-2 text-[12px] text-warn">{result.errors.length} rows skipped (missing date or amount).</p>}
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <Button variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button variant="primary" onClick={go} disabled={!result?.transactions.length || busy}>
          <Download className="size-4 rotate-180" /> Import {result?.transactions.length ?? 0} transactions
        </Button>
      </div>
    </Modal>
  );
}
