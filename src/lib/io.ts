"use client";
import Papa from "papaparse";
import type { Category, Dataset, Transaction } from "./types";
import { COLLECTIONS } from "./types";
import { toISO, uid } from "./format";

type Lookups = { describe: (t: Transaction) => { title: string; sub: string }; cat: Map<string, Category>; tag: Map<string, { name: string }> };

export function toCSV(txs: Transaction[], L: Lookups) {
  return Papa.unparse(
    txs.map((t) => ({
      date: t.date,
      type: t.type,
      amount: t.amount,
      description: L.describe(t).title,
      category: t.categoryId ? L.cat.get(t.categoryId)?.name ?? "" : "",
      details: L.describe(t).sub,
      note: t.note,
      tags: t.tagIds.map((id) => L.tag.get(id)?.name).filter(Boolean).join(" "),
    })),
  );
}

export function download(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime + ";charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportJSON(d: Dataset) {
  return JSON.stringify({ app: "kharcha", version: 1, exportedAt: new Date().toISOString(), data: d }, null, 2);
}

export function parseJSONBackup(text: string): Dataset {
  const j = JSON.parse(text);
  const d = (j?.data ?? j) as Dataset;
  for (const c of COLLECTIONS) if (!Array.isArray(d[c])) throw new Error(`Backup is missing "${c}"`);
  if (!d.settings?.currency) throw new Error("Backup is missing settings");
  return d;
}

/* ---------- CSV import ---------- */
export interface CsvParse {
  headers: string[];
  rows: Record<string, string>[];
}
export function parseCSV(text: string): CsvParse {
  const r = Papa.parse<Record<string, string>>(text.trim(), { header: true, skipEmptyLines: true });
  return { headers: r.meta.fields ?? [], rows: r.data };
}

export interface Mapping {
  date: string;
  amount: string;
  description: string;
  category?: string;
  debit?: string; // some bank exports split debit/credit columns
  credit?: string;
}

/** Guess the column mapping from common bank-statement header names. */
export function guessMapping(headers: string[]): Mapping {
  const find = (...keys: string[]) => headers.find((h) => keys.some((k) => h.toLowerCase().replace(/[^a-z]/g, "").includes(k))) ?? "";
  return {
    date: find("date", "txndate", "valuedate"),
    amount: find("amount", "amt", "value"),
    description: find("description", "narration", "details", "particulars", "payee", "merchant", "remarks", "note"),
    category: find("category") || undefined,
    debit: find("debit", "withdrawal", "dr") || undefined,
    credit: find("credit", "deposit", "cr") || undefined,
  };
}

export function parseDate(s: string): string | null {
  const v = s.trim();
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return toISO(new Date(+m[1], +m[2] - 1, +m[3]));
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); // Indian style DD/MM/YYYY
  if (m) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    return toISO(new Date(y, +m[2] - 1, +m[1]));
  }
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : toISO(d);
}

export function parseAmount(s: string | undefined): number {
  if (!s) return NaN;
  const neg = /^\(.*\)$/.test(s.trim()) || /-/.test(s) || /\bdr\b/i.test(s);
  const n = parseFloat(s.replace(/[^0-9.]/g, ""));
  return neg ? -n : n;
}

export function rowsToTransactions(rows: Record<string, string>[], m: Mapping, opts: { accountId: string | null; categories: Category[] }) {
  const out: Transaction[] = [];
  const errors: number[] = [];
  const byName = new Map(opts.categories.map((c) => [c.name.toLowerCase(), c.id]));
  rows.forEach((r, i) => {
    const date = parseDate(r[m.date] ?? "");
    let amt = m.debit || m.credit ? (parseAmount(r[m.credit ?? ""]) || 0) - (parseAmount(r[m.debit ?? ""]) || 0) : parseAmount(r[m.amount]);
    if (m.debit && !m.credit) amt = -Math.abs(parseAmount(r[m.debit]) || 0);
    if (!date || !amt || isNaN(amt)) return errors.push(i);
    const isIncome = amt > 0 && !!(m.credit || m.debit || /credit|salary|refund|received/i.test(r[m.description] ?? ""));
    const catName = m.category ? (r[m.category] ?? "").toLowerCase() : "";
    out.push({
      id: uid("tx-"),
      type: isIncome ? "income" : "expense",
      amount: Math.abs(Math.round(amt * 100) / 100),
      date,
      note: (r[m.description] ?? "").trim().slice(0, 140),
      categoryId: isIncome ? null : byName.get(catName) ?? null,
      incomeSourceId: null,
      accountId: opts.accountId,
      cardId: null,
      toAccountId: null,
      payeeId: null,
      tagIds: [],
      recurringId: null,
      splitId: null,
      createdAt: new Date().toISOString(),
    });
  });
  return { transactions: out, errors };
}
