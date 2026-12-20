import { describe, expect, it } from "vitest";
import { budgetWarnings, forecastNextMonth, forecastSeries, occurrences, safeToSpend, slope, wma } from "@/lib/prediction";
import { demoDataset } from "@/lib/demo/seed";
import type { RecurringItem, Transaction } from "@/lib/types";
import { tx } from "./helpers";

const monthly = (amounts: number[], startMonth = 1, year = 2026): Transaction[] =>
  amounts.map((a, i) => tx({ type: "expense", amount: a, date: `${year}-${String(startMonth + i).padStart(2, "0")}-15`, categoryId: "c" }));
const cats = [{ id: "c", name: "Food", color: "", icon: "", kind: "expense" as const, sortOrder: 0 }];

describe("building blocks", () => {
  it("weighted moving average weights recent months 3:2:1", () => {
    expect(wma([100, 200, 300])).toBeCloseTo((100 + 400 + 900) / 6);
  });
  it("slope of a straight line", () => {
    expect(slope([10, 20, 30, 40])).toBeCloseTo(10);
  });
  it("uses a simple average with fewer than 3 months", () => {
    expect(forecastSeries([100, 300])).toMatchObject({ value: 200, method: "simple-average" });
  });
  it("walks recurring items forward by their frequency", () => {
    const r: RecurringItem = { id: "r", name: "Rent", kind: "rent", amount: 1, frequency: "monthly", nextDue: "2026-12-05", active: true, sortOrder: 0 };
    expect(occurrences(r, "2027-01-01", "2027-01-31")).toEqual(["2027-01-05"]);
    expect(occurrences({ ...r, frequency: "weekly", nextDue: "2027-01-01" }, "2027-01-01", "2027-01-31")).toHaveLength(5);
    expect(occurrences({ ...r, active: false }, "2027-01-01", "2027-01-31")).toEqual([]);
  });
});

describe("forecastNextMonth", () => {
  it("falls back to the daily pace with no complete month, and says so", () => {
    const f = forecastNextMonth({ transactions: [tx({ type: "expense", amount: 1000, date: "2026-12-05" })], recurring: [], categories: cats }, { today: "2026-12-10" });
    expect(f.method).toBe("run-rate");
    expect(f.lowData).toBe(true);
    expect(f.total).toBeCloseTo((1000 / 10) * 30);
    expect(f.why[0]).toMatch(/daily pace/);
  });

  it("uses a simple average with 1-2 months and flags low data", () => {
    const f = forecastNextMonth({ transactions: monthly([1000, 2000], 10), recurring: [], categories: cats }, { today: "2026-12-10" });
    expect(f.method).toBe("simple-average");
    expect(f.total).toBeCloseTo(1500);
    expect(f.lowData).toBe(true);
  });

  it("follows a rising trend with 3+ months (damped)", () => {
    const f = forecastNextMonth({ transactions: monthly([1000, 2000, 3000, 4000, 5000, 6000], 6), recurring: [], categories: cats }, { today: "2026-12-10" });
    expect(f.method).toBe("wma-trend");
    // WMA of 4k,5k,6k = 5333; trend slope 1000 damped to 500
    expect(f.total).toBeCloseTo(5333.33 + 500, 0);
    expect(f.why.join(" ")).toMatch(/rising/);
  });

  it("adds known recurring items exactly and keeps them out of the trend", () => {
    const rent: RecurringItem = { id: "rent", name: "Rent", kind: "rent", amount: 20000, frequency: "monthly", nextDue: "2026-12-05", active: true, sortOrder: 0 };
    const history = [...monthly([3000, 3000, 3000], 9), ...[9, 10, 11].map((m) => tx({ type: "expense", amount: 20000, date: `2026-${m}-05`, recurringId: "rent" }))];
    const f = forecastNextMonth({ transactions: history, recurring: [rent], categories: cats }, { today: "2026-12-10" });
    expect(f.recurring).toBe(20000);
    expect(f.discretionary).toBeCloseTo(3000);
    expect(f.total).toBeCloseTo(23000);
    expect(f.low).toBeGreaterThanOrEqual(20000); // range never drops below known bills
  });

  it("applies seasonality with 13+ months of history", () => {
    // flat 10k except last January at 15k
    const amounts = Array.from({ length: 23 }, (_, i) => (i === 12 ? 15000 : 10000)); // Jan 2025 .. Nov 2026
    const txs = amounts.map((a, i) => tx({ type: "expense", amount: a, date: `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-10` }));
    const f = forecastNextMonth({ transactions: txs, recurring: [], categories: [] }, { today: "2026-12-10" });
    expect(f.method).toBe("wma-trend-seasonal");
    expect(f.components.seasonal).toBeGreaterThan(1);
  });

  it("produces a sensible band that contains the point forecast on the demo data", () => {
    const d = demoDataset("2026-12-19");
    const f = forecastNextMonth(d, { today: "2026-12-19" });
    expect(f.low).toBeLessThanOrEqual(f.total);
    expect(f.high).toBeGreaterThanOrEqual(f.total);
    expect(f.categories.reduce((s, c) => s + c.forecast, 0)).toBeCloseTo(f.total, -1);
  });
});

describe("safe to spend and warnings", () => {
  const budgets = [{ id: "b", name: "All", scope: "overall" as const, amount: 31000, alertAt: 0.8, sortOrder: 0 }];
  it("divides what's left (after bills) by the days left", () => {
    const transactions = [tx({ type: "expense", amount: 10000, date: "2026-12-05" })];
    const bill: RecurringItem = { id: "r", name: "Phone", kind: "bill", amount: 1000, frequency: "monthly", nextDue: "2026-12-20", active: true, sortOrder: 0 };
    const s = safeToSpend({ transactions, recurring: [bill], budgets, categories: [], cards: [] }, "2026-12-11");
    // (31000 - 10000 - 1000) / 21 days (11th..31st)
    expect(s.perDay).toBeCloseTo(20000 / 21, 1);
  });
  it("warns with the day you'll cross a budget at the current pace", () => {
    const transactions = Array.from({ length: 10 }, (_, i) => tx({ type: "expense", amount: 2000, date: `2026-12-${String(i + 1).padStart(2, "0")}` }));
    const w = budgetWarnings({ transactions, recurring: [], budgets, categories: [], cards: [] }, { category: () => "", account: () => "" }, "2026-12-10");
    expect(w[0].title).toMatch(/cross your All budget on the 16th/);
  });
});
