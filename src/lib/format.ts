import type { Currency, ISODate } from "./types";

const LOCALE: Record<Currency, string> = {
  INR: "en-IN", // Indian digit grouping: 1,23,45,678
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
  AED: "en-AE",
};

const cache = new Map<string, Intl.NumberFormat>();
function nf(currency: Currency, opts: Intl.NumberFormatOptions) {
  const key = currency + JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE[currency], { style: "currency", currency, ...opts });
    cache.set(key, f);
  }
  return f;
}

export function money(value: number, currency: Currency = "INR", opts: { decimals?: boolean; compact?: boolean; sign?: boolean } = {}) {
  const decimals = opts.decimals ?? false;
  const f = nf(currency, {
    maximumFractionDigits: decimals ? 2 : opts.compact ? 1 : 0,
    minimumFractionDigits: decimals ? 2 : 0,
    notation: opts.compact ? "compact" : "standard",
    signDisplay: opts.sign ? "exceptZero" : "auto",
  });
  return f.format(value);
}

export function currencySymbol(currency: Currency) {
  return nf(currency, { maximumFractionDigits: 0 })
    .formatToParts(0)
    .find((p) => p.type === "currency")!.value;
}

// ---------- dates (all local, ISO YYYY-MM-DD) ----------
export function toISO(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export function parseISO(s: ISODate): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function today(): ISODate {
  return toISO(new Date());
}
export function addDays(s: ISODate, n: number): ISODate {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
export function addMonths(s: ISODate, n: number): ISODate {
  const d = parseISO(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const dim = daysInMonth(d.getFullYear(), d.getMonth());
  d.setDate(Math.min(day, dim));
  return toISO(d);
}
export function daysInMonth(y: number, m0: number) {
  return new Date(y, m0 + 1, 0).getDate();
}
export function monthKey(s: ISODate) {
  return s.slice(0, 7); // YYYY-MM
}
export function monthLabel(key: string, style: "short" | "long" = "short") {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: style, ...(style === "long" ? { year: "numeric" } : {}) });
}
export function shiftMonthKey(key: string, n: number) {
  return monthKey(addMonths(key + "-01", n));
}
export function dayLabel(s: ISODate) {
  const t = today();
  if (s === t) return "Today";
  if (s === addDays(t, -1)) return "Yesterday";
  if (s === addDays(t, 1)) return "Tomorrow";
  const d = parseISO(s);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}
export function shortDate(s: ISODate) {
  return parseISO(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
export function daysBetween(a: ISODate, b: ISODate) {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
}
export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

let counter = 0;
export function uid(prefix = "") {
  counter = (counter + 1) % 1e6;
  const rnd = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${rnd}`;
}
