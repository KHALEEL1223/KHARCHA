import type { ID, Settlement, Split } from "../types";
import { round2 } from "./balances";

export const ME = "me";

/** How much each person consumed in a split. Rounds to paise and assigns the remainder so totals match exactly. */
export function shareAmounts(split: Pick<Split, "total" | "mode" | "shares">): Map<ID, number> {
  const out = new Map<ID, number>();
  const people = split.shares;
  if (people.length === 0) return out;
  const totalPaise = Math.round(split.total * 100);
  let raw: number[];
  if (split.mode === "equal") raw = people.map(() => totalPaise / people.length);
  else if (split.mode === "percent") raw = people.map((p) => (totalPaise * p.value) / 100);
  else raw = people.map((p) => p.value * 100);

  const floored = raw.map(Math.floor);
  if (split.mode !== "amount") {
    // largest remainder method so the shares sum exactly to the total
    let left = totalPaise - floored.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r || a.i - b.i);
    for (let k = 0; left > 0 && k < order.length; k++, left--) floored[order[k].i] += 1;
  }
  people.forEach((p, i) => out.set(p.personId, (out.get(p.personId) ?? 0) + (split.mode === "amount" ? Math.round(raw[i]) : floored[i]) / 100));
  return out;
}

export function validateSplit(split: Pick<Split, "total" | "mode" | "shares">): string | null {
  if (split.total <= 0) return "Enter an amount";
  if (split.shares.length < 2) return "Add at least two people";
  if (split.mode === "amount") {
    const s = round2(split.shares.reduce((a, b) => a + b.value, 0));
    if (Math.abs(s - split.total) > 0.009) return `Shares add up to ${s}, not ${split.total}`;
  }
  if (split.mode === "percent") {
    const s = round2(split.shares.reduce((a, b) => a + b.value, 0));
    if (Math.abs(s - 100) > 0.009) return `Percentages add up to ${s}%, not 100%`;
  }
  return null;
}

/** Net position per person. Positive = others owe them, negative = they owe. */
export function netPositions(splits: Split[], settlements: Settlement[]): Map<ID, number> {
  const net = new Map<ID, number>();
  const add = (id: ID, v: number) => net.set(id, round2((net.get(id) ?? 0) + v));
  for (const s of splits) {
    add(s.paidBy, s.total);
    for (const [pid, amt] of shareAmounts(s)) add(pid, -amt);
  }
  for (const st of settlements) {
    add(st.from, st.amount);
    add(st.to, -st.amount);
  }
  return net;
}

/** Greedy debt simplification: fewest transfers to settle everyone. */
export function simplifyDebts(net: Map<ID, number>): { from: ID; to: ID; amount: number }[] {
  const debtors: { id: ID; v: number }[] = [];
  const creditors: { id: ID; v: number }[] = [];
  for (const [id, v] of net) {
    if (v < -0.004) debtors.push({ id, v: -v });
    else if (v > 0.004) creditors.push({ id, v });
  }
  debtors.sort((a, b) => b.v - a.v);
  creditors.sort((a, b) => b.v - a.v);
  const out: { from: ID; to: ID; amount: number }[] = [];
  let i = 0,
    j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amt = round2(Math.min(debtors[i].v, creditors[j].v));
    if (amt > 0) out.push({ from: debtors[i].id, to: creditors[j].id, amount: amt });
    debtors[i].v = round2(debtors[i].v - amt);
    creditors[j].v = round2(creditors[j].v - amt);
    if (debtors[i].v <= 0.004) i++;
    if (creditors[j].v <= 0.004) j++;
  }
  return out;
}

/** Pairwise balance between me and each friend (positive = friend owes me). */
export function balancesWithMe(splits: Split[], settlements: Settlement[]): Map<ID, number> {
  const out = new Map<ID, number>();
  const add = (id: ID, v: number) => out.set(id, round2((out.get(id) ?? 0) + v));
  for (const s of splits) {
    const shares = shareAmounts(s);
    if (s.paidBy === ME) {
      for (const [pid, amt] of shares) if (pid !== ME) add(pid, amt);
    } else if (shares.has(ME)) {
      add(s.paidBy, -shares.get(ME)!);
    }
  }
  for (const st of settlements) {
    if (st.from === ME) add(st.to, st.amount);
    else if (st.to === ME) add(st.from, -st.amount);
  }
  return out;
}
