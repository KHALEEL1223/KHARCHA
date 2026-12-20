import { describe, expect, it } from "vitest";
import { ME, balancesWithMe, netPositions, shareAmounts, simplifyDebts, validateSplit } from "@/lib/finance/splits";
import type { Split } from "@/lib/types";

const s = (p: Partial<Split>): Split => ({ id: "s", title: "", date: "2026-12-01", total: 0, paidBy: ME, mode: "equal", shares: [], groupId: null, ...p });
const people = (...ids: string[]) => ids.map((personId) => ({ personId, value: 0 }));

describe("splits", () => {
  it("splits equally and assigns the leftover paise so the total is exact", () => {
    const shares = shareAmounts(s({ total: 100, shares: people(ME, "a", "b") }));
    const values = [...shares.values()];
    expect(values.reduce((x, y) => x + y, 0)).toBeCloseTo(100, 10);
    expect(values.sort()).toEqual([33.33, 33.33, 33.34]);
  });

  it("splits by percentage", () => {
    const shares = shareAmounts(s({ total: 1000, mode: "percent", shares: [{ personId: ME, value: 50 }, { personId: "a", value: 30 }, { personId: "b", value: 20 }] }));
    expect(shares.get(ME)).toBe(500);
    expect(shares.get("a")).toBe(300);
    expect(shares.get("b")).toBe(200);
  });

  it("validates amount and percent splits", () => {
    expect(validateSplit(s({ total: 100, mode: "amount", shares: [{ personId: ME, value: 60 }, { personId: "a", value: 30 }] }))).toMatch(/add up/);
    expect(validateSplit(s({ total: 100, mode: "percent", shares: [{ personId: ME, value: 60 }, { personId: "a", value: 40 }] }))).toBeNull();
    expect(validateSplit(s({ total: 100, shares: people(ME) }))).toMatch(/two people/);
  });

  it("tracks who owes whom, including settlements", () => {
    const splits = [s({ id: "1", total: 300, paidBy: ME, shares: people(ME, "a", "b") }), s({ id: "2", total: 90, paidBy: "a", shares: people(ME, "a", "b") })];
    const mine = balancesWithMe(splits, [{ id: "x", date: "2026-12-02", from: "b", to: ME, amount: 50 }]);
    expect(mine.get("a")).toBe(100 - 30); // a owes me 100, I owe a 30
    expect(mine.get("b")).toBe(100 - 50); // b paid back 50
  });

  it("simplifies debts to the fewest payments and everyone nets to zero", () => {
    const splits = [s({ id: "1", total: 600, paidBy: ME, shares: people(ME, "a", "b") }), s({ id: "2", total: 300, paidBy: "a", shares: people(ME, "a", "b") })];
    const net = netPositions(splits, []);
    const total = [...net.values()].reduce((x, y) => x + y, 0);
    expect(total).toBeCloseTo(0, 6);
    const pays = simplifyDebts(net);
    expect(pays.length).toBeLessThanOrEqual(2);
    // applying the payments settles everyone
    const after = new Map(net);
    for (const p of pays) {
      after.set(p.from, after.get(p.from)! + p.amount);
      after.set(p.to, after.get(p.to)! - p.amount);
    }
    for (const v of after.values()) expect(Math.abs(v)).toBeLessThan(0.01);
  });
});
