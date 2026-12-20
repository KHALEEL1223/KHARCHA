/**
 * Kharcha spending forecast.
 *
 * Model (kept deliberately simple so every number can be explained):
 *   next month = discretionary forecast + known recurring items due next month
 *
 *   discretionary forecast (spend not tied to a recurring item):
 *     - 0 complete months : extrapolate this month's daily run-rate (flagged "very rough")
 *     - 1-2 months        : simple average
 *     - 3+ months         : weighted moving average of the last 3 months (weights 3:2:1)
 *                           + damped linear trend (least squares over up to 6 months, x0.5)
 *     - 13+ months        : x seasonal index (same calendar month last year vs. that year's average)
 *
 *   confidence band: 80% interval = forecast +/- 1.28 x std-dev of one-step-ahead backtest errors
 *   (or of the monthly values when there is too little history to backtest), widened when data is thin.
 */
import type { Budget, Category, Dataset, ID, ISODate, RecurringItem, Transaction } from "../types";
import { addDays, addMonths, daysBetween, daysInMonth, monthKey, parseISO, shiftMonthKey, toISO, today as todayISO } from "../format";
import { budgetSpent, rootCategoryMap, round2 } from "../finance/balances";

export type Method = "run-rate" | "simple-average" | "wma-trend" | "wma-trend-seasonal";

export interface CategoryForecast {
  categoryId: ID;
  forecast: number;
  low: number;
  high: number;
  lastMonth: number;
  average: number;
  recurring: number;
}

export interface Warning {
  id: string;
  severity: "info" | "warn" | "danger";
  title: string;
  detail: string;
  budgetId?: ID;
  date?: ISODate;
}

export interface Forecast {
  targetMonth: string; // YYYY-MM
  total: number;
  low: number;
  high: number;
  discretionary: number;
  recurring: number;
  recurringItems: { id: ID; name: string; amount: number; date: ISODate }[];
  method: Method;
  methodLabel: string;
  monthsOfHistory: number;
  lowData: boolean;
  why: string[];
  history: { key: string; total: number; discretionary: number }[];
  components: { wma?: number; trend?: number; seasonal?: number; average?: number; runRate?: number };
  categories: CategoryForecast[];
  thisMonth: { key: string; spent: number; projected: number; dayOfMonth: number; daysInMonth: number };
}

const Z80 = 1.2816;

function monthsBack(endExclusive: string, n: number) {
  const out: string[] = [];
  for (let i = n; i >= 1; i--) out.push(shiftMonthKey(endExclusive, -i));
  return out;
}

/** Occurrences of a recurring item between two dates (inclusive). */
export function occurrences(r: RecurringItem, from: ISODate, to: ISODate): ISODate[] {
  if (!r.active) return [];
  const out: ISODate[] = [];
  let d = r.nextDue;
  let guard = 0;
  // walk back if nextDue is after `from` is fine; walk forward from nextDue only (past is history)
  while (d <= to && guard++ < 400) {
    if (d >= from) out.push(d);
    d = step(d, r.frequency);
  }
  return out;
}
function step(d: ISODate, f: RecurringItem["frequency"]) {
  if (f === "weekly") return addDays(d, 7);
  if (f === "monthly") return addMonths(d, 1);
  if (f === "quarterly") return addMonths(d, 3);
  return addMonths(d, 12);
}

function mean(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}
function std(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
}
/** least-squares slope of ys over x = 0..n-1 */
export function slope(ys: number[]) {
  const n = ys.length;
  if (n < 2) return 0;
  const mx = (n - 1) / 2;
  const my = mean(ys);
  let num = 0,
    den = 0;
  ys.forEach((y, x) => {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  });
  return den ? num / den : 0;
}
export function wma(ys: number[]) {
  const last = ys.slice(-3);
  const w = [1, 2, 3].slice(3 - last.length);
  const sw = w.reduce((a, b) => a + b, 0);
  return last.reduce((s, y, i) => s + y * w[i], 0) / sw;
}

/** One series -> point forecast with the method appropriate for its length. */
export function forecastSeries(ys: number[], seasonal?: { index: number }) {
  const n = ys.length;
  if (n === 0) return { value: 0, method: "run-rate" as Method, parts: {} as Forecast["components"] };
  if (n < 3) {
    const average = mean(ys);
    return { value: average, method: "simple-average" as Method, parts: { average } };
  }
  const base = wma(ys);
  const trend = 0.5 * slope(ys.slice(-6));
  let value = Math.max(0, base + trend);
  let method: Method = "wma-trend";
  const parts: Forecast["components"] = { wma: base, trend };
  if (seasonal && Number.isFinite(seasonal.index)) {
    const idx = Math.min(1.5, Math.max(0.6, seasonal.index));
    value *= idx;
    parts.seasonal = idx;
    method = "wma-trend-seasonal";
  }
  return { value, method, parts };
}

/** Std-dev of one-step-ahead errors over the history (needs 4+ points), else of the values. */
function errorSpread(ys: number[]) {
  if (ys.length >= 4) {
    const errs: number[] = [];
    for (let i = 3; i < ys.length; i++) errs.push(ys[i] - forecastSeries(ys.slice(0, i)).value);
    return Math.max(std(errs), Math.sqrt(mean(errs.map((e) => e * e))));
  }
  return std(ys);
}

const METHOD_LABEL: Record<Method, string> = {
  "run-rate": "This month's daily pace",
  "simple-average": "Simple average",
  "wma-trend": "Weighted moving average + trend",
  "wma-trend-seasonal": "Weighted average + trend + seasonality",
};

export function forecastNextMonth(
  data: Pick<Dataset, "transactions" | "recurring" | "categories">,
  opts: { today?: ISODate; currencyFmt?: (n: number) => string } = {},
): Forecast {
  const t = opts.today ?? todayISO();
  const fmt = opts.currencyFmt ?? ((n: number) => Math.round(n).toLocaleString("en-IN"));
  const curKey = monthKey(t);
  const targetMonth = shiftMonthKey(curKey, 1);
  const expenses = data.transactions.filter((x) => x.type === "expense");

  // history: complete months only, starting from the first month that has data
  const firstKey = expenses.reduce((m, x) => (monthKey(x.date) < m ? monthKey(x.date) : m), curKey);
  let nHist = 0;
  for (let k = firstKey; k < curKey; k = shiftMonthKey(k, 1)) nHist++;
  nHist = Math.min(nHist, 24);
  const keys = monthsBack(curKey, nHist);

  const total = new Map(keys.map((k) => [k, 0]));
  const disc = new Map(keys.map((k) => [k, 0]));
  const root = rootCategoryMap(data.categories);
  const catDisc = new Map<ID, Map<string, number>>();
  const catLast = new Map<ID, number>(); // last complete month, including bills
  const lastKey = keys.at(-1);
  let curSpent = 0;
  for (const x of expenses) {
    const k = monthKey(x.date);
    if (k === curKey) curSpent += x.amount;
    if (!total.has(k)) continue;
    total.set(k, total.get(k)! + x.amount);
    if (k === lastKey) {
      const c0 = x.categoryId ? root.get(x.categoryId) ?? x.categoryId : "uncategorised";
      catLast.set(c0, (catLast.get(c0) ?? 0) + x.amount);
    }
    if (!x.recurringId) {
      disc.set(k, disc.get(k)! + x.amount);
      const c = x.categoryId ? root.get(x.categoryId) ?? x.categoryId : "uncategorised";
      if (!catDisc.has(c)) catDisc.set(c, new Map(keys.map((kk) => [kk, 0])));
      const m = catDisc.get(c)!;
      m.set(k, m.get(k)! + x.amount);
    }
  }
  const discYs = keys.map((k) => disc.get(k)!);

  // recurring items due in the target month
  const tStart = targetMonth + "-01";
  const [ty, tm] = targetMonth.split("-").map(Number);
  const tEnd = toISO(new Date(ty, tm - 1, daysInMonth(ty, tm - 1)));
  const recurringItems = data.recurring
    .filter((r) => r.kind !== "income")
    .flatMap((r) => occurrences(r, tStart, tEnd).map((d) => ({ id: r.id, name: r.name, amount: r.amount, date: d, categoryId: r.categoryId })));
  const recurring = recurringItems.reduce((s, r) => s + r.amount, 0);

  // this month pace
  const now = parseISO(t);
  const dim = daysInMonth(now.getFullYear(), now.getMonth());
  const dom = now.getDate();

  let seasonal: { index: number } | undefined;
  if (nHist >= 13) {
    const sameLastYear = disc.get(shiftMonthKey(targetMonth, -12));
    const yearKeys = monthsBack(shiftMonthKey(targetMonth, -6), 12).filter((k) => disc.has(k));
    const yearAvg = mean(yearKeys.map((k) => disc.get(k)!));
    if (sameLastYear !== undefined && yearAvg > 0) seasonal = { index: sameLastYear / yearAvg };
  }

  let discretionary: number;
  let method: Method;
  let parts: Forecast["components"];
  let spread: number;
  const why: string[] = [];

  // pace: discretionary spent this month so far
  const curDisc = expenses.filter((x) => monthKey(x.date) === curKey && !x.recurringId).reduce((s, x) => s + x.amount, 0);
  if (nHist === 0) {
    const runRate = dom > 0 ? curDisc / dom : 0;
    discretionary = runRate * 30;
    method = "run-rate";
    parts = { runRate };
    spread = discretionary * 0.45;
    why.push(
      dom < 7
        ? `You only have ${dom} day${dom === 1 ? "" : "s"} of data, so this is a very rough guess from your daily pace (${fmt(runRate)}/day).`
        : `No full month of history yet, so this uses your daily pace so far (${fmt(runRate)}/day × 30 days).`,
    );
  } else {
    const r = forecastSeries(discYs, seasonal);
    discretionary = r.value;
    method = r.method;
    parts = r.parts;
    spread = errorSpread(discYs);
    if (method === "simple-average") {
      spread = Math.max(spread, discretionary * 0.2);
      why.push(`With ${nHist} month${nHist === 1 ? "" : "s"} of history, this is the plain average of your day-to-day spend (${fmt(parts.average!)}). It gets sharper after 3 months.`);
    } else {
      why.push(`Your last 3 months of day-to-day spend, weighted towards the most recent, average ${fmt(parts.wma!)}.`);
      const tr = parts.trend!;
      if (Math.abs(tr) >= 1) why.push(`Spending has been ${tr > 0 ? "rising" : "falling"} by about ${fmt(Math.abs(tr * 2))} a month, so we ${tr > 0 ? "add" : "subtract"} half of that (${fmt(Math.abs(tr))}) to stay cautious.`);
      else why.push(`There is no clear upward or downward trend.`);
      if (parts.seasonal) {
        const pct = Math.round((parts.seasonal - 1) * 100);
        why.push(`Last year, ${new Date(ty, tm - 1).toLocaleDateString("en-IN", { month: "long" })} was ${Math.abs(pct)}% ${pct >= 0 ? "above" : "below"} your average month, so we adjust for that.`);
      }
    }
  }
  if (recurring > 0) why.push(`Plus ${recurringItems.length} known bill${recurringItems.length === 1 ? "" : "s"} and subscription${recurringItems.length === 1 ? "" : "s"} due next month: ${fmt(recurring)}.`);

  const lowData = nHist < 3;
  if (lowData) spread *= 1 + (3 - nHist) * 0.25;
  const totalF = discretionary + recurring;
  const half = Z80 * spread;

  // per-category
  const categories: CategoryForecast[] = [];
  const catIds = new Set<ID>([...catDisc.keys(), ...catLast.keys(), ...recurringItems.map((r) => (r.categoryId ? root.get(r.categoryId) ?? r.categoryId : "uncategorised"))]);
  let catSum = 0;
  for (const c of catIds) {
    const ys = keys.map((k) => catDisc.get(c)?.get(k) ?? 0);
    const f = nHist === 0 ? (curDisc > 0 ? ((expenses.filter((x) => monthKey(x.date) === curKey && !x.recurringId && (x.categoryId ? root.get(x.categoryId) ?? x.categoryId : "uncategorised") === c).reduce((s, x) => s + x.amount, 0)) / Math.max(1, dom)) * 30 : 0) : forecastSeries(ys).value;
    catSum += f;
    const rec = recurringItems.filter((r) => (r.categoryId ? root.get(r.categoryId) ?? r.categoryId : "uncategorised") === c).reduce((s, r) => s + r.amount, 0);
    categories.push({ categoryId: c, forecast: f, low: 0, high: 0, lastMonth: catLast.get(c) ?? 0, average: mean(ys), recurring: rec });
  }
  // reconcile categories with the total's discretionary part, then add recurring
  const scale = catSum > 0 ? discretionary / catSum : 0;
  for (const c of categories) {
    const d = c.forecast * scale;
    const share = discretionary > 0 ? d / discretionary : 0;
    c.forecast = round2(d + c.recurring);
    c.low = round2(Math.max(c.recurring, d - half * share) );
    c.high = round2(d + half * share + c.recurring);
    c.lastMonth = round2(c.lastMonth);
    c.average = round2(c.average);
  }
  categories.sort((a, b) => b.forecast - a.forecast);

  const projected = dom > 0 ? curSpent + (curDisc / dom) * (dim - dom) + upcomingRecurring(data.recurring, addDays(t, 1), toISO(new Date(now.getFullYear(), now.getMonth(), dim))) : curSpent;

  return {
    targetMonth,
    total: round2(totalF),
    low: round2(Math.max(recurring, totalF - half)),
    high: round2(totalF + half),
    discretionary: round2(discretionary),
    recurring: round2(recurring),
    recurringItems: recurringItems.map(({ id, name, amount, date }) => ({ id, name, amount, date })),
    method,
    methodLabel: METHOD_LABEL[method],
    monthsOfHistory: nHist,
    lowData,
    why,
    history: keys.map((k) => ({ key: k, total: round2(total.get(k)!), discretionary: round2(disc.get(k)!) })),
    components: parts,
    categories,
    thisMonth: { key: curKey, spent: round2(curSpent), projected: round2(projected), dayOfMonth: dom, daysInMonth: dim },
  };
}

export function upcomingRecurring(items: RecurringItem[], from: ISODate, to: ISODate, filter?: (r: RecurringItem) => boolean) {
  let s = 0;
  for (const r of items) {
    if (r.kind === "income" || (filter && !filter(r))) continue;
    s += occurrences(r, from, to).length * r.amount;
  }
  return round2(s);
}

export function upcomingBills(items: RecurringItem[], from: ISODate, days: number) {
  const to = addDays(from, days);
  return items
    .filter((r) => r.kind !== "income")
    .flatMap((r) => occurrences(r, from, to).map((date) => ({ item: r, date })))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** "Safe to spend today" = (overall budget − spent − bills still due this month) / days left (incl. today). */
export function safeToSpend(data: Pick<Dataset, "transactions" | "recurring" | "budgets" | "categories" | "cards">, t: ISODate = todayISO()) {
  const overall = data.budgets.find((b) => b.scope === "overall");
  const now = parseISO(t);
  const dim = daysInMonth(now.getFullYear(), now.getMonth());
  const daysLeft = dim - now.getDate() + 1;
  const end = toISO(new Date(now.getFullYear(), now.getMonth(), dim));
  const spent = budgetSpent({ scope: "overall" }, data, monthKey(t));
  const spentToday = data.transactions.filter((x) => x.type === "expense" && x.date === t).reduce((s, x) => s + x.amount, 0);
  const bills = upcomingRecurring(data.recurring, t, end, (r) => !paidAlready(r, data.transactions, t));
  if (!overall) return { hasBudget: false as const, perDay: 0, remaining: 0, bills, daysLeft, budget: 0, spent, spentToday };
  // budget for "today" = what was left at the start of today
  const remaining = overall.amount - (spent - spentToday) - bills;
  const perDay = remaining / daysLeft;
  return { hasBudget: true as const, perDay: round2(perDay), leftToday: round2(perDay - spentToday), remaining: round2(remaining), bills, daysLeft, budget: overall.amount, spent, spentToday: round2(spentToday) };
}

function paidAlready(r: RecurringItem, txs: Transaction[], t: ISODate) {
  // a recurring item due today is considered paid if a linked transaction already exists today
  return r.nextDue === t && txs.some((x) => x.recurringId === r.id && x.date === t);
}

/** Pace-based warnings for each budget. */
export function budgetWarnings(
  data: Pick<Dataset, "transactions" | "recurring" | "budgets" | "categories" | "cards">,
  names: { category: (id: ID) => string; account: (id: ID) => string },
  t: ISODate = todayISO(),
  fmt: (n: number) => string = (n) => String(Math.round(n)),
): Warning[] {
  const now = parseISO(t);
  const dim = daysInMonth(now.getFullYear(), now.getMonth());
  const dom = now.getDate();
  const end = toISO(new Date(now.getFullYear(), now.getMonth(), dim));
  const out: Warning[] = [];
  const root = rootCategoryMap(data.categories);
  for (const b of data.budgets) {
    const label = budgetLabel(b, names);
    const spent = budgetSpent(b, data, monthKey(t));
    const pct = b.amount > 0 ? spent / b.amount : 0;
    if (spent >= b.amount) {
      out.push({ id: b.id + ":over", severity: "danger", budgetId: b.id, title: `${label} budget is used up`, detail: `${fmt(spent)} spent of ${fmt(b.amount)} (${Math.round(pct * 100)}%).` });
      continue;
    }
    const pace = dom > 0 ? spent / dom : 0;
    const bills = upcomingRecurring(data.recurring, addDays(t, 1), end, (r) =>
      b.scope === "overall" ? true : b.scope === "category" ? (r.categoryId ? root.get(r.categoryId) ?? r.categoryId : null) === b.categoryId : r.accountId === b.accountId,
    );
    const projected = spent + pace * (dim - dom) + bills;
    if (projected > b.amount && pace > 0) {
      const daysToCross = Math.ceil((b.amount - spent - bills) / pace);
      const crossDay = Math.min(dim, Math.max(dom + 1, dom + daysToCross));
      const date = toISO(new Date(now.getFullYear(), now.getMonth(), crossDay));
      out.push({
        id: b.id + ":pace",
        severity: crossDay - dom <= 5 ? "danger" : "warn",
        budgetId: b.id,
        date,
        title: `At this pace you'll cross your ${label} budget on the ${ordinalDay(crossDay)}`,
        detail: `You're spending about ${fmt(pace)}/day${bills ? ` with ${fmt(bills)} in bills still to come` : ""}. Keep it under ${fmt(Math.max(0, (b.amount - spent - bills) / (dim - dom || 1)))}/day to stay on track.`,
      });
    } else if (pct >= b.alertAt) {
      out.push({ id: b.id + ":alert", severity: "warn", budgetId: b.id, title: `${label} is at ${Math.round(pct * 100)}% of budget`, detail: `${fmt(b.amount - spent)} left for the next ${dim - dom} days.` });
    }
  }
  const order = { danger: 0, warn: 1, info: 2 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}

function ordinalDay(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function budgetLabel(b: Budget, names: { category: (id: ID) => string; account: (id: ID) => string }) {
  if (b.scope === "category" && b.categoryId) return names.category(b.categoryId);
  if (b.scope === "account" && b.accountId) return names.account(b.accountId);
  return b.name || "Monthly";
}

export function daysUntil(d: ISODate, from: ISODate = todayISO()) {
  return daysBetween(from, d);
}

export type { Category };
