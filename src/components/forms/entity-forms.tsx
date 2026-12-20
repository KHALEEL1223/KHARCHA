"use client";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Trash2 } from "lucide-react";
import { Sheet } from "../ui/sheet";
import { AmountInput, ColorPicker, Field, IconPicker, Input, SWATCHES, Segmented, Select, Switch } from "../ui/field";
import { Button } from "../ui/button";
import { IconTile } from "../ui/icon";
import { useStore } from "@/lib/store/store";
import { addMonths, currencySymbol, money, today, uid } from "@/lib/format";
import type { Account, Budget, Card, Category, CollectionName, Friend, Goal, ID, IncomeSource, RecurringItem, Settlement, Split, SplitGroup, Tag } from "@/lib/types";
import { ME, shareAmounts, validateSplit } from "@/lib/finance/splits";
import { CardVisual } from "../features/card-visual";
import { t } from "@/lib/motion";

type FormProps = { open: boolean; onClose: () => void; id?: ID | null; preset?: Record<string, unknown> };

function useEntity<C extends CollectionName>(c: C, id?: ID | null) {
  const list = useStore((s) => s.data[c]) as { id: ID }[];
  return id ? (list.find((x) => x.id === id) as never) : undefined;
}

function Footer({ editing, onDelete, onSave, saveLabel }: { editing: boolean; onDelete?: () => void; onSave: () => void; saveLabel?: string }) {
  return (
    <>
      {editing && onDelete && (
        <Button variant="danger" className="mr-auto" onClick={onDelete}>
          <Trash2 className="size-4" /> Delete
        </Button>
      )}
      <Button variant="primary" onClick={onSave}>
        {saveLabel ?? (editing ? "Save changes" : "Add")}
      </Button>
    </>
  );
}

const num = (s: string) => (s === "" ? NaN : parseFloat(s));

/* ---------------- Accounts ---------------- */
export function AccountForm({ open, onClose, id }: FormProps) {
  const existing = useEntity("accounts", id) as Account | undefined;
  const count = useStore((s) => s.data.accounts.length);
  const currency = useStore((s) => s.data.settings.currency);
  const { upsert, remove } = useStore.getState();
  const [f, setF] = useState<Account>(blankAccount(count));
  const [bal, setBal] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setF(existing ?? blankAccount(count));
    setBal(existing ? String(existing.openingBalance) : "");
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const save = async () => {
    if (!f.name.trim()) return setErr("Give it a name");
    const item = { ...f, name: f.name.trim(), openingBalance: num(bal) || 0 };
    if (await upsert("accounts", item, { label: existing ? "Account updated" : `${item.name} added` })) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit account" : "New account"} description="Bank accounts, cash and UPI wallets." footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("accounts", [f.id], { label: `${f.name} deleted` }), onClose())} />}>
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface p-3">
          <IconTile name={f.icon} color={f.color} size={44} />
          <div>
            <p className="font-medium">{f.name || "Account name"}</p>
            <p className="tnum text-[13px] text-muted">{money(num(bal) || 0, currency)}</p>
          </div>
        </div>
        <Field label="Name" error={err}>
          {(i) => <Input id={i} data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Salary account" />}
        </Field>
        <Field label="Type">
          {() => (
            <Segmented
              value={f.type}
              onChange={(type) => setF({ ...f, type, icon: type === "cash" ? "Banknote" : type === "upi" ? "Smartphone" : type === "savings" ? "PiggyBank" : "Landmark" })}
              options={[
                { value: "bank", label: "Bank" },
                { value: "savings", label: "Savings" },
                { value: "upi", label: "UPI wallet" },
                { value: "cash", label: "Cash" },
              ]}
            />
          )}
        </Field>
        <Field label="Opening balance" hint="What was in it when you started tracking.">
          {(i) => <AmountInput id={i} value={bal} onChange={setBal} symbol={currencySymbol(currency)} />}
        </Field>
        <Field label="Colour">{() => <ColorPicker value={f.color} onChange={(color) => setF({ ...f, color })} />}</Field>
        <Field label="Icon">{() => <IconPicker value={f.icon} onChange={(icon) => setF({ ...f, icon })} color={f.color} />}</Field>
      </div>
    </Sheet>
  );
}
const blankAccount = (n: number): Account => ({ id: uid("acc-"), name: "", type: "bank", color: SWATCHES[n % SWATCHES.length], icon: "Landmark", openingBalance: 0, sortOrder: n });

/* ---------------- Cards ---------------- */
export function CardForm({ open, onClose, id }: FormProps) {
  const existing = useEntity("cards", id) as Card | undefined;
  const accounts = useStore((s) => s.data.accounts);
  const count = useStore((s) => s.data.cards.length);
  const currency = useStore((s) => s.data.settings.currency);
  const { upsert, remove } = useStore.getState();
  const blank = (): Card => ({ id: uid("card-"), name: "", kind: "credit", network: "visa", last4: "", billingDay: 15, dueDay: 5, creditLimit: 0, color: ["#14231F", "#2F4858", "#6B3F2A", "#0E7C66", "#5A6E8C"][count % 5], linkedAccountId: accounts[0]?.id ?? null, sortOrder: count });
  const [f, setF] = useState<Card>(blank());
  const [limit, setLimit] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) return;
    setF(existing ?? blank());
    setLimit(existing?.creditLimit ? String(existing.creditLimit) : "");
    setErr({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Give the card a name";
    if (!/^\d{4}$/.test(f.last4)) e.last4 = "Enter the last 4 digits";
    if (f.kind === "credit" && !(num(limit) > 0)) e.limit = "Enter the credit limit";
    setErr(e);
    if (Object.keys(e).length) return;
    const item = { ...f, name: f.name.trim(), creditLimit: f.kind === "credit" ? num(limit) : 0 };
    if (await upsert("cards", item, { label: existing ? "Card updated" : `${item.name} added` })) onClose();
  };
  const days = Array.from({ length: 28 }, (_, i) => i + 1);
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit card" : "New card"} description="Only the last 4 digits are stored. Never the full number." footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("cards", [f.id], { label: `${f.name} deleted` }), onClose())} />}>
      <div className="flex flex-col gap-5">
        <div className="mx-auto w-full max-w-[340px]">
          <CardVisual card={{ ...f, name: f.name || "Card name", last4: f.last4 || "0000" }} utilisation={null} />
        </div>
        <Field label="Type">
          {() => (
            <Segmented
              value={f.kind}
              onChange={(kind) => setF({ ...f, kind })}
              options={[
                { value: "credit", label: "Credit card" },
                { value: "debit", label: "Debit card" },
              ]}
            />
          )}
        </Field>
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <Field label="Name" error={err.name}>
            {(i) => <Input id={i} data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Everyday Rewards" />}
          </Field>
          <Field label="Last 4 digits" error={err.last4}>
            {(i) => <Input id={i} inputMode="numeric" maxLength={4} value={f.last4} onChange={(e) => setF({ ...f, last4: e.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder="1234" className="tnum" />}
          </Field>
        </div>
        <Field label="Network">
          {() => (
            <Segmented
              value={f.network}
              onChange={(network) => setF({ ...f, network })}
              options={[
                { value: "visa", label: "Visa" },
                { value: "mastercard", label: "Mastercard" },
                { value: "rupay", label: "RuPay" },
                { value: "amex", label: "Amex" },
              ]}
            />
          )}
        </Field>
        <AnimatePresence mode="popLayout" initial={false}>
          {f.kind === "credit" ? (
            <motion.div key="cr" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={t.base} className="flex flex-col gap-5">
              <Field label="Credit limit" error={err.limit}>
                {(i) => <AmountInput id={i} value={limit} onChange={setLimit} symbol={currencySymbol(currency)} />}
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Statement day">
                  {(i) => (
                    <Select id={i} value={f.billingDay} onChange={(e) => setF({ ...f, billingDay: +e.target.value })}>
                      {days.map((d) => (
                        <option key={d} value={d}>
                          {d} of every month
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Payment due day">
                  {(i) => (
                    <Select id={i} value={f.dueDay} onChange={(e) => setF({ ...f, dueDay: +e.target.value })}>
                      {days.map((d) => (
                        <option key={d} value={d}>
                          {d} of every month
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
            </motion.div>
          ) : (
            <motion.div key="db" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={t.base}>
              <Field label="Linked account" hint="Debit card spends come out of this account.">
                {(i) => (
                  <Select id={i} value={f.linkedAccountId ?? ""} onChange={(e) => setF({ ...f, linkedAccountId: e.target.value || null })}>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </motion.div>
          )}
        </AnimatePresence>
        <Field label="Card colour">{() => <ColorPicker value={f.color} onChange={(color) => setF({ ...f, color })} colors={["#14231F", "#2F4858", "#6B3F2A", "#0E7C66", "#5A6E8C", "#7C6AA8", "#B5556B", "#8A7F3D", "#3A3A3A"]} />}</Field>
      </div>
    </Sheet>
  );
}

/* ---------------- Categories ---------------- */
export function CategoryForm({ open, onClose, id, preset }: FormProps) {
  const existing = useEntity("categories", id) as Category | undefined;
  const categories = useStore((s) => s.data.categories);
  const { upsert, remove } = useStore.getState();
  const blank = (): Category => ({ id: uid("cat-"), name: "", color: SWATCHES[categories.length % SWATCHES.length], icon: "Tag", parentId: (preset?.parentId as ID) ?? null, kind: "expense", sortOrder: categories.length });
  const [f, setF] = useState<Category>(blank());
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setF(existing ?? blank());
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const parents = categories.filter((c) => !c.parentId && c.id !== f.id && c.kind === "expense");
  const save = async () => {
    if (!f.name.trim()) return setErr("Give it a name");
    const parent = f.parentId ? categories.find((c) => c.id === f.parentId) : null;
    const item = { ...f, name: f.name.trim(), color: parent ? parent.color : f.color };
    if (await upsert("categories", item, { label: existing ? "Category updated" : `${item.name} added` })) onClose();
  };
  const del = () => {
    const kids = categories.filter((c) => c.parentId === f.id).map((c) => c.id);
    remove("categories", [f.id, ...kids], { label: kids.length ? `${f.name} and ${kids.length} subcategories deleted` : `${f.name} deleted` });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit category" : f.parentId ? "New subcategory" : "New category"} footer={<Footer editing={!!existing} onSave={save} onDelete={del} />}>
      <div className="flex flex-col gap-5">
        <Field label="Name" error={err}>
          {(i) => <Input id={i} data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Pet care" />}
        </Field>
        <Field label="Parent" hint="Subcategories roll up into their parent in charts and budgets.">
          {(i) => (
            <Select id={i} value={f.parentId ?? ""} onChange={(e) => setF({ ...f, parentId: e.target.value || null })}>
              <option value="">None (top-level)</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {!f.parentId && <Field label="Colour">{() => <ColorPicker value={f.color} onChange={(color) => setF({ ...f, color })} />}</Field>}
        <Field label="Icon">{() => <IconPicker value={f.icon} onChange={(icon) => setF({ ...f, icon })} color={f.color} />}</Field>
      </div>
    </Sheet>
  );
}

/* ---------------- Budgets ---------------- */
export function BudgetForm({ open, onClose, id, preset }: FormProps) {
  const existing = useEntity("budgets", id) as Budget | undefined;
  const { categories, accounts, budgets, settings } = useStore((s) => s.data);
  const { upsert, remove } = useStore.getState();
  const blank = (): Budget => ({ id: uid("bud-"), name: "", scope: budgets.some((b) => b.scope === "overall") ? "category" : "overall", categoryId: (preset?.categoryId as ID) ?? null, accountId: null, amount: 0, alertAt: 0.8, sortOrder: budgets.length });
  const [f, setF] = useState<Budget>(blank());
  const [amt, setAmt] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const b = existing ?? blank();
    setF(b);
    setAmt(b.amount ? String(b.amount) : "");
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const save = async () => {
    const a = num(amt);
    if (!(a > 0)) return setErr("Enter a monthly amount");
    if (f.scope === "category" && !f.categoryId) return setErr("Pick a category");
    if (f.scope === "account" && !f.accountId) return setErr("Pick an account");
    const name = f.scope === "category" ? categories.find((c) => c.id === f.categoryId)?.name ?? "" : f.scope === "account" ? accounts.find((x) => x.id === f.accountId)?.name ?? "" : f.name || "Monthly spending";
    if (await upsert("budgets", { ...f, amount: a, name }, { label: existing ? "Budget updated" : "Budget created" })) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit budget" : "New budget"} description="Monthly limits. You'll get a heads-up before you cross them." footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("budgets", [f.id], { label: "Budget deleted" }), onClose())} />}>
      <div className="flex flex-col gap-5">
        <Field label="Applies to">
          {() => (
            <Segmented
              value={f.scope}
              onChange={(scope) => setF({ ...f, scope })}
              options={[
                { value: "overall", label: "All spending" },
                { value: "category", label: "A category" },
                { value: "account", label: "An account" },
              ]}
            />
          )}
        </Field>
        {f.scope === "category" && (
          <Field label="Category">
            {(i) => (
              <Select id={i} value={f.categoryId ?? ""} onChange={(e) => setF({ ...f, categoryId: e.target.value || null })}>
                <option value="">Choose…</option>
                {categories
                  .filter((c) => c.kind === "expense")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.parentId ? "  — " : ""}
                      {c.name}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
        )}
        {f.scope === "account" && (
          <Field label="Account">
            {(i) => (
              <Select id={i} value={f.accountId ?? ""} onChange={(e) => setF({ ...f, accountId: e.target.value || null })}>
                <option value="">Choose…</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="Monthly limit" error={err}>
          {(i) => <AmountInput id={i} value={amt} onChange={setAmt} symbol={currencySymbol(settings.currency)} />}
        </Field>
        <Field label={`Warn me at ${Math.round(f.alertAt * 100)}%`}>
          {(i) => <input id={i} type="range" min={50} max={100} step={5} value={f.alertAt * 100} onChange={(e) => setF({ ...f, alertAt: +e.target.value / 100 })} className="w-full accent-[var(--primary)]" />}
        </Field>
      </div>
    </Sheet>
  );
}

/* ---------------- Income sources ---------------- */
export function IncomeSourceForm({ open, onClose, id }: FormProps) {
  const existing = useEntity("incomeSources", id) as IncomeSource | undefined;
  const { incomeSources, settings } = useStore((s) => s.data);
  const { upsert, remove } = useStore.getState();
  const blank = (): IncomeSource => ({ id: uid("inc-"), name: "", expectedMonthly: 0, color: SWATCHES[incomeSources.length % SWATCHES.length], icon: "Briefcase", sortOrder: incomeSources.length });
  const [f, setF] = useState<IncomeSource>(blank());
  const [amt, setAmt] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const b = existing ?? blank();
    setF(b);
    setAmt(b.expectedMonthly ? String(b.expectedMonthly) : "");
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const save = async () => {
    if (!f.name.trim()) return setErr("Give it a name");
    if (await upsert("incomeSources", { ...f, name: f.name.trim(), expectedMonthly: num(amt) || 0 }, { label: existing ? "Income source updated" : `${f.name.trim()} added` })) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit income source" : "New income source"} footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("incomeSources", [f.id]), onClose())} />}>
      <div className="flex flex-col gap-5">
        <Field label="Name" error={err}>
          {(i) => <Input id={i} data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Salary, Freelance, Pocket money" />}
        </Field>
        <Field label="Expected per month" hint="Optional. Used to show how much of your income is spoken for.">
          {(i) => <AmountInput id={i} value={amt} onChange={setAmt} symbol={currencySymbol(settings.currency)} />}
        </Field>
        <Field label="Colour">{() => <ColorPicker value={f.color} onChange={(color) => setF({ ...f, color })} />}</Field>
        <Field label="Icon">{() => <IconPicker value={f.icon} onChange={(icon) => setF({ ...f, icon })} color={f.color} />}</Field>
      </div>
    </Sheet>
  );
}

/* ---------------- Recurring ---------------- */
export function RecurringForm({ open, onClose, id }: FormProps) {
  const existing = useEntity("recurring", id) as RecurringItem | undefined;
  const { recurring, categories, accounts, cards, settings } = useStore((s) => s.data);
  const { upsert, remove } = useStore.getState();
  const blank = (): RecurringItem => ({ id: uid("rec-"), name: "", kind: "subscription", amount: 0, frequency: "monthly", nextDue: addMonths(today(), 0), categoryId: null, accountId: accounts[0]?.id ?? null, cardId: null, active: true, sortOrder: recurring.length });
  const [f, setF] = useState<RecurringItem>(blank());
  const [amt, setAmt] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const b = existing ?? blank();
    setF(b);
    setAmt(b.amount ? String(b.amount) : "");
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const payWith = f.cardId ? `card:${f.cardId}` : f.accountId ? `acc:${f.accountId}` : "";
  const save = async () => {
    if (!f.name.trim()) return setErr("Give it a name");
    if (!(num(amt) > 0)) return setErr("Enter the amount");
    if (await upsert("recurring", { ...f, name: f.name.trim(), amount: num(amt) }, { label: existing ? "Updated" : `${f.name.trim()} added to bills` })) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit recurring item" : "New recurring item"} description="Rent, subscriptions, EMIs and bills. These feed the forecast exactly." footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("recurring", [f.id], { label: `${f.name} removed` }), onClose())} />}>
      <div className="flex flex-col gap-5">
        <Field label="Name" error={err}>
          {(i) => <Input id={i} data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Rent, Video streaming, Bike EMI" />}
        </Field>
        <Field label="Kind">
          {() => (
            <Segmented
              value={f.kind}
              onChange={(kind) => setF({ ...f, kind })}
              size="sm"
              options={[
                { value: "subscription", label: "Subscription" },
                { value: "rent", label: "Rent" },
                { value: "emi", label: "EMI" },
                { value: "bill", label: "Bill" },
              ]}
            />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount">{(i) => <AmountInput id={i} value={amt} onChange={setAmt} symbol={currencySymbol(settings.currency)} />}</Field>
          <Field label="Repeats">
            {(i) => (
              <Select id={i} value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as RecurringItem["frequency"] })}>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Every 3 months</option>
                <option value="yearly">Yearly</option>
              </Select>
            )}
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Next due">{(i) => <Input id={i} type="date" value={f.nextDue} onChange={(e) => e.target.value && setF({ ...f, nextDue: e.target.value })} />}</Field>
          <Field label="Category">
            {(i) => (
              <Select id={i} value={f.categoryId ?? ""} onChange={(e) => setF({ ...f, categoryId: e.target.value || null })}>
                <option value="">None</option>
                {categories
                  .filter((c) => c.kind === "expense")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.parentId ? "  — " : ""}
                      {c.name}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Paid with">
          {(i) => (
            <Select
              id={i}
              value={payWith}
              onChange={(e) => {
                const [k, v] = e.target.value.split(":");
                setF({ ...f, accountId: k === "acc" ? v : null, cardId: k === "card" ? v : null });
              }}
            >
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
          )}
        </Field>
        <div className="flex items-center justify-between rounded-[12px] border border-line bg-surface px-4 py-3">
          <div>
            <p className="text-[13.5px] font-medium">Active</p>
            <p className="text-[12px] text-muted">Paused items are left out of forecasts.</p>
          </div>
          <Switch checked={f.active} onChange={(active) => setF({ ...f, active })} label="Active" />
        </div>
      </div>
    </Sheet>
  );
}

/* ---------------- Goals ---------------- */
export function GoalForm({ open, onClose, id }: FormProps) {
  const existing = useEntity("goals", id) as Goal | undefined;
  const { goals, settings } = useStore((s) => s.data);
  const { upsert, remove } = useStore.getState();
  const blank = (): Goal => ({ id: uid("goal-"), name: "", target: 0, deadline: addMonths(today(), 6), color: SWATCHES[(goals.length * 3) % SWATCHES.length], icon: "Target", contributions: [], sortOrder: goals.length });
  const [f, setF] = useState<Goal>(blank());
  const [amt, setAmt] = useState("");
  const [start, setStart] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const b = existing ?? blank();
    setF(b);
    setAmt(b.target ? String(b.target) : "");
    setStart("");
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const save = async () => {
    if (!f.name.trim()) return setErr("Name your goal");
    if (!(num(amt) > 0)) return setErr("Set a target amount");
    const contributions = !existing && num(start) > 0 ? [{ id: uid("gc-"), amount: num(start), date: today() }] : f.contributions;
    if (await upsert("goals", { ...f, name: f.name.trim(), target: num(amt), contributions }, { label: existing ? "Goal updated" : `${f.name.trim()} created` })) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit goal" : "New savings goal"} footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("goals", [f.id], { label: `${f.name} deleted` }), onClose())} />}>
      <div className="flex flex-col gap-5">
        <Field label="What are you saving for?" error={err}>
          {(i) => <Input id={i} data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. New laptop" />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target">{(i) => <AmountInput id={i} value={amt} onChange={setAmt} symbol={currencySymbol(settings.currency)} />}</Field>
          <Field label="By (optional)">{(i) => <Input id={i} type="date" value={f.deadline ?? ""} onChange={(e) => setF({ ...f, deadline: e.target.value || null })} />}</Field>
        </div>
        {!existing && <Field label="Already saved (optional)">{(i) => <AmountInput id={i} value={start} onChange={setStart} symbol={currencySymbol(settings.currency)} />}</Field>}
        <Field label="Colour">{() => <ColorPicker value={f.color} onChange={(color) => setF({ ...f, color })} />}</Field>
        <Field label="Icon">{() => <IconPicker value={f.icon} onChange={(icon) => setF({ ...f, icon })} color={f.color} />}</Field>
      </div>
    </Sheet>
  );
}

/* ---------------- Friends & groups ---------------- */
export function FriendForm({ open, onClose, id }: FormProps) {
  const existing = useEntity("friends", id) as Friend | undefined;
  const friends = useStore((s) => s.data.friends);
  const { upsert, remove } = useStore.getState();
  const [f, setF] = useState<Friend>({ id: "", name: "", color: SWATCHES[0] });
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setF(existing ?? { id: uid("fr-"), name: "", color: SWATCHES[(friends.length * 5 + 6) % SWATCHES.length] });
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const save = async () => {
    if (!f.name.trim()) return setErr("Enter a name");
    if (await upsert("friends", { ...f, name: f.name.trim() }, { label: existing ? "Updated" : `${f.name.trim()} added` })) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit friend" : "Add a friend"} width={400} footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("friends", [f.id], { label: `${f.name} removed` }), onClose())} />}>
      <div className="flex flex-col gap-5">
        <Field label="Name" error={err}>
          {(i) => <Input id={i} data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Riya" />}
        </Field>
        <Field label="Colour">{() => <ColorPicker value={f.color} onChange={(color) => setF({ ...f, color })} />}</Field>
      </div>
    </Sheet>
  );
}

export function GroupForm({ open, onClose, id }: FormProps) {
  const existing = useEntity("groups", id) as SplitGroup | undefined;
  const friends = useStore((s) => s.data.friends);
  const { upsert, remove } = useStore.getState();
  const [f, setF] = useState<SplitGroup>({ id: "", name: "", memberIds: [], icon: "Users" });
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setF(existing ?? { id: uid("grp-"), name: "", memberIds: [], icon: "Users" });
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const save = async () => {
    if (!f.name.trim()) return setErr("Name the group");
    if (f.memberIds.length < 1) return setErr("Add at least one friend");
    if (await upsert("groups", { ...f, name: f.name.trim() }, { label: existing ? "Group updated" : `${f.name.trim()} created` })) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit group" : "New group"} width={420} footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("groups", [f.id], { label: `${f.name} deleted` }), onClose())} />}>
      <div className="flex flex-col gap-5">
        <Field label="Group name" error={err}>
          {(i) => <Input id={i} data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Flatmates" />}
        </Field>
        <Field label="Members" hint="You're always included.">
          {() => (
            <div className="flex flex-wrap gap-2">
              {friends.map((fr) => {
                const on = f.memberIds.includes(fr.id);
                return (
                  <button key={fr.id} aria-pressed={on} onClick={() => setF({ ...f, memberIds: on ? f.memberIds.filter((x) => x !== fr.id) : [...f.memberIds, fr.id] })} className={`flex h-9 items-center gap-2 rounded-full border pl-1 pr-3 text-[13px] transition-colors ${on ? "border-primary bg-primary-soft" : "border-line bg-surface hover:border-line-strong"}`}>
                    <Avatar name={fr.name} color={fr.color} size={26} />
                    {fr.name}
                  </button>
                );
              })}
              {friends.length === 0 && <p className="text-[13px] text-muted">Add friends first.</p>}
            </div>
          )}
        </Field>
        <Field label="Icon">{() => <IconPicker value={f.icon} onChange={(icon) => setF({ ...f, icon })} />}</Field>
      </div>
    </Sheet>
  );
}

export function Avatar({ name, color, size = 32 }: { name: string; color: string; size?: number }) {
  return (
    <span className="inline-grid shrink-0 place-items-center rounded-full font-semibold" style={{ width: size, height: size, fontSize: size * 0.4, background: `color-mix(in oklab, ${color} 18%, var(--surface))`, color: `color-mix(in oklab, ${color} 75%, var(--ink))` }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/* ---------------- Splits ---------------- */
export function SplitForm({ open, onClose, id, preset }: FormProps) {
  const existing = useEntity("splits", id) as Split | undefined;
  const { friends, groups, settings } = useStore((s) => s.data);
  const { upsert, remove } = useStore.getState();
  const fmt = (n: number) => money(n, settings.currency, { decimals: n % 1 !== 0 });
  const blank = (): Split => {
    const g = preset?.groupId ? groups.find((x) => x.id === preset.groupId) : null;
    const people = [ME, ...(g ? g.memberIds : [])];
    return { id: uid("sp-"), title: "", date: today(), total: 0, paidBy: ME, mode: "equal", shares: people.map((p) => ({ personId: p, value: 0 })), groupId: g?.id ?? null };
  };
  const [f, setF] = useState<Split>(blank());
  const [amt, setAmt] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const b = existing ?? blank();
    setF(b);
    setAmt(b.total ? String(b.total) : "");
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const people = [{ id: ME, name: "You", color: "#0E7C66" }, ...friends];
  const nameOf = (pid: ID) => people.find((p) => p.id === pid)?.name ?? "?";
  const total = num(amt) || 0;
  const preview = useMemo(() => (total > 0 ? shareAmounts({ ...f, total }) : new Map()), [f, total]);
  const toggle = (pid: ID) => {
    const on = f.shares.some((s) => s.personId === pid);
    setF({ ...f, shares: on ? f.shares.filter((s) => s.personId !== pid) : [...f.shares, { personId: pid, value: f.mode === "percent" ? 0 : 0 }] });
  };
  const pickGroup = (gid: string) => {
    const g = groups.find((x) => x.id === gid);
    if (!g) return setF({ ...f, groupId: null });
    setF({ ...f, groupId: g.id, shares: [ME, ...g.memberIds].map((p) => ({ personId: p, value: 0 })) });
  };
  const setMode = (mode: Split["mode"]) => {
    const n = f.shares.length || 1;
    const even = mode === "percent" ? Math.round((100 / n) * 100) / 100 : Math.round((total / n) * 100) / 100;
    setF({ ...f, mode, shares: f.shares.map((s) => ({ ...s, value: mode === "equal" ? 0 : even })) });
  };
  const save = async () => {
    const item = { ...f, title: f.title.trim() || "Shared expense", total };
    const v = validateSplit(item);
    if (v) return setErr(v);
    if (await upsert("splits", item, { label: existing ? "Split updated" : "Split added" })) onClose();
  };
  const sum = f.shares.reduce((a, b) => a + b.value, 0);
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit split" : "Split a bill"} width={500} footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("splits", [f.id], { label: "Split deleted" }), onClose())} saveLabel={existing ? "Save changes" : "Add split"} />}>
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-[1fr_150px] gap-3">
          <Field label="What for?">{(i) => <Input id={i} data-autofocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Dinner at Wok & Roll" />}</Field>
          <Field label="Date">{(i) => <Input id={i} type="date" value={f.date} onChange={(e) => e.target.value && setF({ ...f, date: e.target.value })} />}</Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Total">{(i) => <AmountInput id={i} value={amt} onChange={(v) => (setAmt(v), setErr(null))} symbol={currencySymbol(settings.currency)} />}</Field>
          <Field label="Paid by">
            {(i) => (
              <Select id={i} value={f.paidBy} onChange={(e) => setF({ ...f, paidBy: e.target.value })}>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {groups.length > 0 && (
          <Field label="Group">
            {(i) => (
              <Select id={i} value={f.groupId ?? ""} onChange={(e) => pickGroup(e.target.value)}>
                <option value="">No group</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <div>
          <span className="mb-2 block text-[13px] font-medium text-ink-2">Split between</span>
          <div className="flex flex-wrap gap-2">
            {people.map((p) => {
              const on = f.shares.some((s) => s.personId === p.id);
              return (
                <button key={p.id} aria-pressed={on} onClick={() => toggle(p.id)} className={`flex h-9 items-center gap-2 rounded-full border pl-1 pr-3 text-[13px] transition-colors ${on ? "border-primary bg-primary-soft" : "border-line bg-surface text-muted hover:border-line-strong"}`}>
                  <Avatar name={p.name} color={p.color} size={26} />
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
        <Field label="How">
          {() => (
            <Segmented
              value={f.mode}
              onChange={setMode}
              options={[
                { value: "equal", label: "Equally" },
                { value: "amount", label: "By amount" },
                { value: "percent", label: "By %" },
              ]}
            />
          )}
        </Field>
        <div className="overflow-hidden rounded-[12px] border border-line">
          {f.shares.map((s) => (
            <div key={s.personId} className="flex items-center gap-3 border-b border-line bg-surface px-3 py-2 last:border-0">
              <Avatar name={nameOf(s.personId)} color={people.find((p) => p.id === s.personId)?.color ?? "#888"} size={28} />
              <span className="flex-1 text-[13.5px]">{nameOf(s.personId)}</span>
              {f.mode !== "equal" && (
                <input
                  inputMode="decimal"
                  aria-label={`${nameOf(s.personId)} share`}
                  value={s.value || ""}
                  placeholder="0"
                  onChange={(e) => setF({ ...f, shares: f.shares.map((x) => (x.personId === s.personId ? { ...x, value: parseFloat(e.target.value) || 0 } : x)) })}
                  className="tnum h-8 w-24 rounded-[8px] border border-line bg-bg px-2 text-right text-[13px] focus:border-primary focus:outline-none"
                />
              )}
              {f.mode === "percent" && <span className="text-[12px] text-faint">%</span>}
              <span className="tnum w-24 text-right text-[13px] text-muted">{preview.has(s.personId) ? fmt(preview.get(s.personId)!) : "—"}</span>
            </div>
          ))}
        </div>
        {f.mode !== "equal" && total > 0 && (
          <p className={`text-[12.5px] ${Math.abs((f.mode === "percent" ? 100 : total) - sum) < 0.01 ? "text-up" : "text-warn"}`}>
            {f.mode === "percent" ? `${Math.round(sum * 100) / 100}% of 100% assigned` : `${fmt(sum)} of ${fmt(total)} assigned`}
          </p>
        )}
        {err && (
          <p className="text-[12.5px] text-down" role="alert">
            {err}
          </p>
        )}
      </div>
    </Sheet>
  );
}

export function SettleForm({ open, onClose, preset }: FormProps) {
  const { friends, settings } = useStore((s) => s.data);
  const { upsert } = useStore.getState();
  const [f, setF] = useState<Settlement>({ id: "", date: today(), from: ME, to: "", amount: 0 });
  const [amt, setAmt] = useState("");
  useEffect(() => {
    if (!open) return;
    setF({ id: uid("st-"), date: today(), from: (preset?.from as ID) ?? ME, to: (preset?.to as ID) ?? friends[0]?.id ?? "", amount: 0 });
    setAmt(preset?.amount ? String(preset.amount) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const people = [{ id: ME, name: "You" }, ...friends];
  const save = async () => {
    if (!(num(amt) > 0) || f.from === f.to) return;
    if (await upsert("settlements", { ...f, amount: num(amt) }, { label: "Settled up" })) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Settle up" width={420} footer={<Footer editing={false} onSave={save} saveLabel="Record payment" />}>
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Who paid">
            {(i) => (
              <Select id={i} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })}>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="To">
            {(i) => (
              <Select id={i} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })}>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Field label="Amount">{(i) => <AmountInput id={i} value={amt} onChange={setAmt} symbol={currencySymbol(settings.currency)} />}</Field>
      </div>
    </Sheet>
  );
}

/* ---------------- Tags ---------------- */
export function TagForm({ open, onClose, id }: FormProps) {
  const existing = useEntity("tags", id) as Tag | undefined;
  const tags = useStore((s) => s.data.tags);
  const { upsert, remove } = useStore.getState();
  const [f, setF] = useState<Tag>({ id: "", name: "", color: SWATCHES[0] });
  useEffect(() => {
    if (!open) return;
    setF(existing ?? { id: uid("tag-"), name: "", color: SWATCHES[tags.length % SWATCHES.length] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id]);
  const save = async () => {
    const name = f.name.trim().toLowerCase().replace(/\s+/g, "-");
    if (!name) return;
    if (await upsert("tags", { ...f, name }, { label: existing ? "Tag updated" : `#${name} created` })) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={existing ? "Edit tag" : "New tag"} width={400} footer={<Footer editing={!!existing} onSave={save} onDelete={() => (remove("tags", [f.id]), onClose())} />}>
      <div className="flex flex-col gap-5">
        <Field label="Name">{(i) => <Input id={i} data-autofocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. work-trip" />}</Field>
        <Field label="Colour">{() => <ColorPicker value={f.color} onChange={(color) => setF({ ...f, color })} />}</Field>
      </div>
    </Sheet>
  );
}
