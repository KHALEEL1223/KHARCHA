import type { Account, Card, Category, Dataset, Goal, ID, Transaction } from "../types";
import { monthKey, shiftMonthKey, today } from "../format";

/**
 * Money movement rules (so nothing is counted twice):
 *  - expense      : spending. Reduces an account, OR adds to a card's outstanding.
 *                   Debit-card expenses reduce the card's linked account.
 *  - income       : adds to an account.
 *  - transfer     : moves money between two of your accounts. Never income or expense.
 *  - card_payment : paying a credit card bill from an account. Reduces the account and the card's
 *                   outstanding. NOT an expense (the purchases were already counted when made).
 */

export function accountBalances(data: Pick<Dataset, "accounts" | "cards" | "transactions">): Map<ID, number> {
  const bal = new Map<ID, number>();
  for (const a of data.accounts) bal.set(a.id, a.openingBalance);
  const cardAccount = new Map<ID, ID | null | undefined>();
  for (const c of data.cards) if (c.kind === "debit") cardAccount.set(c.id, c.linkedAccountId);
  const add = (id: ID | null | undefined, v: number) => {
    if (id && bal.has(id)) bal.set(id, bal.get(id)! + v);
  };
  for (const t of data.transactions) {
    switch (t.type) {
      case "income":
        add(t.accountId, t.amount);
        break;
      case "expense":
        if (t.cardId) {
          if (cardAccount.has(t.cardId)) add(cardAccount.get(t.cardId), -t.amount);
          // credit card: account untouched until the bill is paid
        } else add(t.accountId, -t.amount);
        break;
      case "transfer":
        add(t.accountId, -t.amount);
        add(t.toAccountId, t.amount);
        break;
      case "card_payment":
        add(t.accountId, -t.amount);
        break;
    }
  }
  return bal;
}

export function cardOutstanding(card: Card, txs: Transaction[]): number {
  if (card.kind !== "credit") return 0;
  let out = 0;
  for (const t of txs) {
    if (t.cardId !== card.id) continue;
    if (t.type === "expense") out += t.amount;
    else if (t.type === "card_payment") out -= t.amount;
  }
  return Math.max(0, round2(out));
}

export function netBalance(data: Pick<Dataset, "accounts" | "cards" | "transactions">) {
  const bal = accountBalances(data);
  let assets = 0;
  for (const a of data.accounts) if (!a.archived) assets += bal.get(a.id) ?? 0;
  let debt = 0;
  for (const c of data.cards) debt += cardOutstanding(c, data.transactions);
  return { assets: round2(assets), debt: round2(debt), net: round2(assets - debt) };
}

export const isSpend = (t: Transaction) => t.type === "expense";

/** Map every category (incl. subcategories) to its top-level parent id. */
export function rootCategoryMap(categories: Category[]) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const root = new Map<ID, ID>();
  for (const c of categories) {
    let cur: Category | undefined = c;
    let guard = 0;
    while (cur?.parentId && byId.has(cur.parentId) && guard++ < 10) cur = byId.get(cur.parentId);
    root.set(c.id, cur?.id ?? c.id);
  }
  return root;
}

export function spendInMonth(txs: Transaction[], key: string) {
  let s = 0;
  for (const t of txs) if (t.type === "expense" && monthKey(t.date) === key) s += t.amount;
  return round2(s);
}
export function incomeInMonth(txs: Transaction[], key: string) {
  let s = 0;
  for (const t of txs) if (t.type === "income" && monthKey(t.date) === key) s += t.amount;
  return round2(s);
}

export function spendByCategory(txs: Transaction[], categories: Category[], key?: string, rollUp = true) {
  const root = rootCategoryMap(categories);
  const out = new Map<ID, number>();
  for (const t of txs) {
    if (t.type !== "expense") continue;
    if (key && monthKey(t.date) !== key) continue;
    const raw = t.categoryId ?? "uncategorised";
    const cid = rollUp ? root.get(raw) ?? raw : raw;
    out.set(cid, (out.get(cid) ?? 0) + t.amount);
  }
  return out;
}

export function monthlySeries(txs: Transaction[], months: number, endKey = monthKey(today())) {
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) keys.push(shiftMonthKey(endKey, -i));
  const spend = new Map(keys.map((k) => [k, 0]));
  const income = new Map(keys.map((k) => [k, 0]));
  for (const t of txs) {
    const k = monthKey(t.date);
    if (t.type === "expense" && spend.has(k)) spend.set(k, spend.get(k)! + t.amount);
    if (t.type === "income" && income.has(k)) income.set(k, income.get(k)! + t.amount);
  }
  return keys.map((k) => ({ key: k, spend: round2(spend.get(k)!), income: round2(income.get(k)!) }));
}

export function goalSaved(g: Goal) {
  return round2(g.contributions.reduce((s, c) => s + c.amount, 0));
}

export function budgetSpent(
  b: { scope: string; categoryId?: ID | null; accountId?: ID | null },
  data: Pick<Dataset, "transactions" | "categories" | "cards">,
  key = monthKey(today()),
) {
  const root = rootCategoryMap(data.categories);
  const debitAcc = new Map(data.cards.filter((c) => c.kind === "debit").map((c) => [c.id, c.linkedAccountId]));
  let s = 0;
  for (const t of data.transactions) {
    if (t.type !== "expense" || monthKey(t.date) !== key) continue;
    if (b.scope === "category") {
      const cid = t.categoryId ? root.get(t.categoryId) ?? t.categoryId : null;
      if (cid !== b.categoryId && t.categoryId !== b.categoryId) continue;
    } else if (b.scope === "account") {
      const acc = t.accountId ?? (t.cardId ? debitAcc.get(t.cardId) : null);
      if (acc !== b.accountId) continue;
    }
    s += t.amount;
  }
  return round2(s);
}

export function accountSpend(data: Pick<Dataset, "transactions" | "accounts" | "cards">, key?: string) {
  const out = new Map<ID, number>();
  for (const t of data.transactions) {
    if (t.type !== "expense") continue;
    if (key && monthKey(t.date) !== key) continue;
    const id = t.cardId ?? t.accountId ?? "unknown";
    out.set(id, (out.get(id) ?? 0) + t.amount);
  }
  return out;
}

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export type { Account };
