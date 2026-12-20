import { describe, expect, it } from "vitest";
import { accountBalances, budgetSpent, cardOutstanding, netBalance, spendByCategory, spendInMonth } from "@/lib/finance/balances";
import type { Account, Card, Category } from "@/lib/types";
import { tx } from "./helpers";

const accounts: Account[] = [
  { id: "bank", name: "Bank", type: "bank", color: "", icon: "", openingBalance: 10000, sortOrder: 0 },
  { id: "cash", name: "Cash", type: "cash", color: "", icon: "", openingBalance: 500, sortOrder: 1 },
];
const cards: Card[] = [
  { id: "cc", name: "Credit", kind: "credit", network: "visa", last4: "1111", billingDay: 1, dueDay: 10, creditLimit: 50000, color: "", sortOrder: 0 },
  { id: "dc", name: "Debit", kind: "debit", network: "rupay", last4: "2222", billingDay: 1, dueDay: 1, creditLimit: 0, color: "", linkedAccountId: "bank", sortOrder: 1 },
];

describe("balances", () => {
  it("applies income, expenses, transfers and debit cards to the right accounts", () => {
    const transactions = [
      tx({ type: "income", amount: 5000, date: "2026-12-01", accountId: "bank" }),
      tx({ type: "expense", amount: 300, date: "2026-12-02", accountId: "cash" }),
      tx({ type: "transfer", amount: 1000, date: "2026-12-03", accountId: "bank", toAccountId: "cash" }),
      tx({ type: "expense", amount: 700, date: "2026-12-04", cardId: "dc" }),
    ];
    const b = accountBalances({ accounts, cards, transactions });
    expect(b.get("bank")).toBe(10000 + 5000 - 1000 - 700);
    expect(b.get("cash")).toBe(500 - 300 + 1000);
  });

  it("never double counts a credit card bill payment", () => {
    const transactions = [
      tx({ type: "expense", amount: 2000, date: "2026-11-20", cardId: "cc" }),
      tx({ type: "expense", amount: 500, date: "2026-11-25", cardId: "cc" }),
      tx({ type: "card_payment", amount: 2500, date: "2026-12-10", accountId: "bank", cardId: "cc" }),
    ];
    // spending is counted once, when the purchases happened
    expect(spendInMonth(transactions, "2026-11")).toBe(2500);
    expect(spendInMonth(transactions, "2026-12")).toBe(0);
    // the payment moves money out of the bank and clears the card
    expect(accountBalances({ accounts, cards, transactions }).get("bank")).toBe(7500);
    expect(cardOutstanding(cards[0], transactions)).toBe(0);
    expect(netBalance({ accounts, cards, transactions }).net).toBe(7500 + 500);
  });

  it("counts outstanding card dues as debt in net balance", () => {
    const transactions = [tx({ type: "expense", amount: 1200, date: "2026-12-01", cardId: "cc" })];
    const nb = netBalance({ accounts, cards, transactions });
    expect(nb.debt).toBe(1200);
    expect(nb.net).toBe(10500 - 1200);
  });

  it("transfers are not spending", () => {
    const transactions = [tx({ type: "transfer", amount: 999, date: "2026-12-01", accountId: "bank", toAccountId: "cash" })];
    expect(spendInMonth(transactions, "2026-12")).toBe(0);
  });

  it("rolls subcategories up into their parent", () => {
    const categories: Category[] = [
      { id: "food", name: "Food", color: "", icon: "", kind: "expense", sortOrder: 0 },
      { id: "groc", name: "Groceries", color: "", icon: "", kind: "expense", parentId: "food", sortOrder: 1 },
    ];
    const transactions = [tx({ type: "expense", amount: 100, date: "2026-12-01", categoryId: "groc" }), tx({ type: "expense", amount: 50, date: "2026-12-02", categoryId: "food" })];
    expect(spendByCategory(transactions, categories, "2026-12").get("food")).toBe(150);
    expect(budgetSpent({ scope: "category", categoryId: "food" }, { transactions, categories, cards }, "2026-12")).toBe(150);
  });
});
