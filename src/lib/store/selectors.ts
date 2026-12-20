"use client";
import { useMemo } from "react";
import { useStore } from "./store";
import type { Transaction } from "../types";
import { money } from "../format";
import { forecastNextMonth, safeToSpend, budgetWarnings } from "../prediction";

export function useLookups() {
  const categories = useStore((s) => s.data.categories);
  const accounts = useStore((s) => s.data.accounts);
  const cards = useStore((s) => s.data.cards);
  const payees = useStore((s) => s.data.payees);
  const incomeSources = useStore((s) => s.data.incomeSources);
  const tags = useStore((s) => s.data.tags);
  const friends = useStore((s) => s.data.friends);
  return useMemo(() => {
    const cat = new Map(categories.map((c) => [c.id, c]));
    const acc = new Map(accounts.map((a) => [a.id, a]));
    const card = new Map(cards.map((c) => [c.id, c]));
    const payee = new Map(payees.map((p) => [p.id, p]));
    const inc = new Map(incomeSources.map((i) => [i.id, i]));
    const tag = new Map(tags.map((t) => [t.id, t]));
    const friend = new Map(friends.map((f) => [f.id, f]));
    const rootOf = (id?: string | null) => {
      let c = id ? cat.get(id) : undefined;
      let g = 0;
      while (c?.parentId && cat.has(c.parentId) && g++ < 5) c = cat.get(c.parentId);
      return c;
    };
    const personName = (id: string) => (id === "me" ? "You" : friend.get(id)?.name ?? "Someone");
    const describe = (t: Transaction) => {
      const c = t.categoryId ? cat.get(t.categoryId) : undefined;
      const p = t.payeeId ? payee.get(t.payeeId) : undefined;
      const from = t.cardId && (t.type === "expense" || t.type === "card_payment") ? card.get(t.cardId)?.name : t.accountId ? acc.get(t.accountId)?.name : undefined;
      if (t.type === "transfer")
        return { title: t.note || "Transfer", sub: `${acc.get(t.accountId ?? "")?.name ?? "?"} → ${acc.get(t.toAccountId ?? "")?.name ?? "?"}`, icon: "ArrowLeftRight", color: "#8B908A" };
      if (t.type === "card_payment") return { title: t.note || "Card bill paid", sub: `${acc.get(t.accountId ?? "")?.name ?? "?"} → ${card.get(t.cardId ?? "")?.name ?? "card"}`, icon: "CreditCard", color: "#8B908A" };
      if (t.type === "income") {
        const s = t.incomeSourceId ? inc.get(t.incomeSourceId) : undefined;
        return { title: t.note || s?.name || "Income", sub: [s?.name, from].filter(Boolean).join(" · "), icon: s?.icon ?? "Coins", color: s?.color ?? "#1B7F45" };
      }
      return {
        title: p?.name || t.note || c?.name || "Expense",
        sub: [c?.name ?? "Uncategorised", from].filter(Boolean).join(" · "),
        icon: c?.icon ?? "Tag",
        color: rootOf(t.categoryId)?.color ?? c?.color ?? "#8B908A",
      };
    };
    return { cat, acc, card, payee, inc, tag, friend, rootOf, describe, personName };
  }, [categories, accounts, cards, payees, incomeSources, tags, friends]);
}

/** Forecast + safe-to-spend + warnings, recomputed when data changes. */
export function useInsights() {
  const transactions = useStore((s) => s.data.transactions);
  const recurring = useStore((s) => s.data.recurring);
  const categories = useStore((s) => s.data.categories);
  const budgets = useStore((s) => s.data.budgets);
  const cards = useStore((s) => s.data.cards);
  const accounts = useStore((s) => s.data.accounts);
  const currency = useStore((s) => s.data.settings.currency);
  const serverForecast = useStore((s) => s.serverForecast);
  return useMemo(() => {
    const fmt = (n: number) => money(n, currency);
    const data = { transactions, recurring, categories, budgets, cards };
    const forecast = serverForecast ?? forecastNextMonth(data, { currencyFmt: fmt });
    const safe = safeToSpend(data);
    const cat = new Map(categories.map((c) => [c.id, c.name]));
    const acc = new Map(accounts.map((a) => [a.id, a.name]));
    const warnings = budgetWarnings(data, { category: (id) => cat.get(id) ?? "Category", account: (id) => acc.get(id) ?? "Account" }, undefined, fmt);
    return { forecast, safe, warnings };
  }, [transactions, recurring, categories, budgets, cards, accounts, currency, serverForecast]);
}
