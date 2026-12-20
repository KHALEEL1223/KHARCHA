import type { Category, Dataset, Transaction } from "../types";
import { addDays, addMonths, daysInMonth, monthKey, parseISO, shiftMonthKey, toISO, today as todayISO } from "../format";

/** Deterministic PRNG so the demo looks the same every time. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEFAULT_CATEGORIES: Omit<Category, "sortOrder">[] = [
  { id: "cat-food", name: "Food & dining", color: "#D9822B", icon: "Utensils", kind: "expense" },
  { id: "cat-groceries", name: "Groceries", color: "#D9822B", icon: "ShoppingBag", kind: "expense", parentId: "cat-food" },
  { id: "cat-eatout", name: "Eating out", color: "#D9822B", icon: "Coffee", kind: "expense", parentId: "cat-food" },
  { id: "cat-housing", name: "Housing", color: "#4C7A9B", icon: "House", kind: "expense" },
  { id: "cat-transport", name: "Transport", color: "#3E8E7E", icon: "Car", kind: "expense" },
  { id: "cat-fuel", name: "Fuel", color: "#3E8E7E", icon: "Fuel", kind: "expense", parentId: "cat-transport" },
  { id: "cat-cabs", name: "Cabs & metro", color: "#3E8E7E", icon: "Train", kind: "expense", parentId: "cat-transport" },
  { id: "cat-bills", name: "Bills & utilities", color: "#8A7F3D", icon: "Zap", kind: "expense" },
  { id: "cat-shopping", name: "Shopping", color: "#B5556B", icon: "Shirt", kind: "expense" },
  { id: "cat-fun", name: "Entertainment", color: "#7C6AA8", icon: "Film", kind: "expense" },
  { id: "cat-health", name: "Health & fitness", color: "#4F9A5B", icon: "HeartPulse", kind: "expense" },
  { id: "cat-edu", name: "Education", color: "#5A6E8C", icon: "GraduationCap", kind: "expense" },
  { id: "cat-travel", name: "Travel", color: "#2F8FA3", icon: "Plane", kind: "expense" },
  { id: "cat-gifts", name: "Gifts", color: "#C46A4A", icon: "Gift", kind: "expense" },
];

export function defaultDataset(): Dataset {
  return {
    accounts: [],
    cards: [],
    categories: DEFAULT_CATEGORIES.map((c, i) => ({ ...c, parentId: c.parentId ?? null, sortOrder: i })),
    budgets: [],
    incomeSources: [],
    transactions: [],
    payees: [],
    tags: [],
    recurring: [],
    goals: [],
    friends: [],
    groups: [],
    splits: [],
    settlements: [],
    settings: { currency: "INR", name: "", monthStartDay: 1 },
  };
}

export function demoDataset(todayStr: string = todayISO(), months = 14): Dataset {
  const rnd = mulberry32(20261219);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  const between = (a: number, b: number, round = 10) => Math.round((a + rnd() * (b - a)) / round) * round;
  const d = defaultDataset();
  d.settings.name = "Aarav";

  d.accounts = [
    { id: "acc-salary", name: "Salary account", type: "bank", color: "#0E7C66", icon: "Landmark", openingBalance: 48000, sortOrder: 0 },
    { id: "acc-savings", name: "Savings", type: "savings", color: "#4C7A9B", icon: "PiggyBank", openingBalance: 120000, sortOrder: 1 },
    { id: "acc-upi", name: "UPI wallet", type: "upi", color: "#7C6AA8", icon: "Smartphone", openingBalance: 2000, sortOrder: 2 },
    { id: "acc-cash", name: "Cash", type: "cash", color: "#8A7F3D", icon: "Banknote", openingBalance: 3500, sortOrder: 3 },
  ];
  d.cards = [
    { id: "card-everyday", name: "Everyday Rewards", kind: "credit", network: "visa", last4: "4821", billingDay: 18, dueDay: 7, creditLimit: 150000, color: "#14231F", sortOrder: 0 },
    { id: "card-travel", name: "Travel Edge", kind: "credit", network: "mastercard", last4: "9034", billingDay: 25, dueDay: 14, creditLimit: 80000, color: "#6B3F2A", sortOrder: 1 },
    { id: "card-debit", name: "Salary Debit", kind: "debit", network: "rupay", last4: "1167", billingDay: 1, dueDay: 1, creditLimit: 0, color: "#2F4858", linkedAccountId: "acc-salary", sortOrder: 2 },
  ];
  d.incomeSources = [
    { id: "inc-salary", name: "Salary", expectedMonthly: 92000, color: "#0E7C66", icon: "Briefcase", sortOrder: 0 },
    { id: "inc-freelance", name: "Freelance design", expectedMonthly: 12000, color: "#D9822B", icon: "Laptop", sortOrder: 1 },
    { id: "inc-interest", name: "Interest", expectedMonthly: 450, color: "#4C7A9B", icon: "Coins", sortOrder: 2 },
  ];
  d.tags = [
    { id: "tag-work", name: "work", color: "#4C7A9B" },
    { id: "tag-weekend", name: "weekend", color: "#D9822B" },
    { id: "tag-reimb", name: "reimbursable", color: "#0E7C66" },
    { id: "tag-goa", name: "goa-trip", color: "#2F8FA3" },
  ];
  const P = (id: string, name: string, cat: string) => ({ id, name, defaultCategoryId: cat });
  d.payees = [
    P("pay-freshbasket", "Fresh Basket", "cat-groceries"),
    P("pay-dailyneeds", "Daily Needs Store", "cat-groceries"),
    P("pay-udupi", "Udupi Grand", "cat-eatout"),
    P("pay-brewlab", "Brew Lab Café", "cat-eatout"),
    P("pay-noodlebar", "Wok & Roll", "cat-eatout"),
    P("pay-rideshare", "RideShare", "cat-cabs"),
    P("pay-metro", "Metro recharge", "cat-cabs"),
    P("pay-fuel", "Fuel station", "cat-fuel"),
    P("pay-threads", "Threads & Co", "cat-shopping"),
    P("pay-marketplace", "Online marketplace", "cat-shopping"),
    P("pay-cinema", "Starlight Cinemas", "cat-fun"),
    P("pay-pharmacy", "MedPlus Pharmacy", "cat-health"),
    P("pay-bookworm", "Bookworm", "cat-edu"),
    P("pay-landlord", "Landlord", "cat-housing"),
    P("pay-power", "Electricity board", "cat-bills"),
  ];

  const start = shiftMonthKey(monthKey(todayStr), -(months - 1)) + "-01";
  // recurring schedule (nextDue computed relative to today)
  const nextOn = (day: number) => {
    const t = parseISO(todayStr);
    const thisMonth = toISO(new Date(t.getFullYear(), t.getMonth(), day));
    return thisMonth > todayStr ? thisMonth : addMonths(thisMonth, 1);
  };
  d.recurring = [
    { id: "rec-rent", name: "Rent", kind: "rent", amount: 22000, frequency: "monthly", nextDue: nextOn(5), categoryId: "cat-housing", accountId: "acc-salary", active: true, sortOrder: 0 },
    { id: "rec-emi", name: "Bike EMI", kind: "emi", amount: 4200, frequency: "monthly", nextDue: nextOn(10), categoryId: "cat-transport", accountId: "acc-salary", active: true, sortOrder: 1 },
    { id: "rec-internet", name: "Phone + internet", kind: "bill", amount: 999, frequency: "monthly", nextDue: nextOn(21), categoryId: "cat-bills", cardId: "card-everyday", active: true, sortOrder: 2 },
    { id: "rec-video", name: "Video streaming", kind: "subscription", amount: 499, frequency: "monthly", nextDue: nextOn(23), categoryId: "cat-fun", cardId: "card-everyday", active: true, sortOrder: 3 },
    { id: "rec-music", name: "Music streaming", kind: "subscription", amount: 119, frequency: "monthly", nextDue: nextOn(27), categoryId: "cat-fun", cardId: "card-everyday", active: true, sortOrder: 4 },
    { id: "rec-gym", name: "Gym membership", kind: "subscription", amount: 1500, frequency: "monthly", nextDue: nextOn(2), categoryId: "cat-health", accountId: "acc-upi", active: true, sortOrder: 5 },
    { id: "rec-cloud", name: "Cloud storage", kind: "subscription", amount: 1300, frequency: "yearly", nextDue: addMonths(nextOn(14), 2), categoryId: "cat-bills", cardId: "card-everyday", active: true, sortOrder: 6 },
  ];

  const tx: Transaction[] = [];
  let n = 0;
  const push = (t: Omit<Transaction, "id" | "createdAt" | "tagIds"> & { tagIds?: string[] }) =>
    tx.push({ tagIds: [], categoryId: null, accountId: null, cardId: null, toAccountId: null, payeeId: null, recurringId: null, splitId: null, incomeSourceId: null, ...t, id: `tx-${++n}`, createdAt: t.date + "T12:00:00.000Z" });

  const spendDefs = [
    { cat: "cat-groceries", payees: ["pay-freshbasket", "pay-dailyneeds"], perWeek: 2, min: 350, max: 1900, pay: ["card-everyday", "acc-upi"] },
    { cat: "cat-eatout", payees: ["pay-udupi", "pay-brewlab", "pay-noodlebar"], perWeek: 3.2, min: 120, max: 900, pay: ["acc-upi", "card-everyday", "acc-cash"] },
    { cat: "cat-cabs", payees: ["pay-rideshare", "pay-metro"], perWeek: 3, min: 80, max: 420, pay: ["acc-upi"] },
    { cat: "cat-fuel", payees: ["pay-fuel"], perWeek: 0.8, min: 500, max: 1100, pay: ["card-debit", "acc-upi"] },
    { cat: "cat-shopping", payees: ["pay-threads", "pay-marketplace"], perWeek: 0.7, min: 400, max: 3200, pay: ["card-everyday", "card-travel"] },
    { cat: "cat-fun", payees: ["pay-cinema"], perWeek: 0.5, min: 250, max: 900, pay: ["card-everyday", "acc-upi"] },
    { cat: "cat-health", payees: ["pay-pharmacy"], perWeek: 0.3, min: 150, max: 1200, pay: ["acc-upi", "acc-cash"] },
    { cat: "cat-edu", payees: ["pay-bookworm"], perWeek: 0.15, min: 300, max: 1500, pay: ["card-everyday"] },
    { cat: "cat-bills", payees: ["pay-power"], perWeek: 0, min: 0, max: 0, pay: ["acc-salary"] },
  ];
  const seasonal = (m0: number, cat: string) => {
    if ((m0 === 9 || m0 === 10) && (cat === "cat-shopping" || cat === "cat-gifts")) return 2.1; // festive season
    if (m0 === 11 && (cat === "cat-eatout" || cat === "cat-fun")) return 1.35; // December
    if ((m0 === 3 || m0 === 4) && cat === "cat-bills") return 1.4; // summer power bills
    return 1;
  };

  for (let day = start; day <= todayStr; day = addDays(day, 1)) {
    const dt = parseISO(day);
    const m0 = dt.getMonth();
    const dom = dt.getDate();
    const monthsAgo = (parseISO(todayStr).getFullYear() - dt.getFullYear()) * 12 + parseISO(todayStr).getMonth() - m0;
    const drift = 1 + (months - monthsAgo) * 0.012; // spending creeps up slowly
    const weekend = dt.getDay() === 0 || dt.getDay() === 6;

    if (dom === 1) {
      push({ type: "income", amount: monthsAgo > 7 ? 86000 : 92000, date: day, note: "Monthly salary", incomeSourceId: "inc-salary", accountId: "acc-salary", recurringId: null });
      if (dt.getMonth() % 3 === 0) push({ type: "income", amount: between(380, 520), date: day, note: "Savings interest", incomeSourceId: "inc-interest", accountId: "acc-savings" });
    }
    if (dom === 15 && rnd() > 0.35) push({ type: "income", amount: between(6000, 18000, 500), date: day, note: "Client project", incomeSourceId: "inc-freelance", accountId: "acc-salary" });
    if (dom === 3) push({ type: "transfer", amount: 20000, date: day, note: "Monthly saving", accountId: "acc-salary", toAccountId: "acc-savings" });
    if (dom === 2 || dom === 16) push({ type: "transfer", amount: 9500, date: day, note: "Top up UPI wallet", accountId: "acc-salary", toAccountId: "acc-upi" });
    if (dom === 6) push({ type: "transfer", amount: 4000, date: day, note: "ATM withdrawal", accountId: "acc-salary", toAccountId: "acc-cash" });

    // recurring items that already happened
    for (const r of d.recurring) {
      if (r.frequency !== "monthly") continue;
      const due = parseISO(r.nextDue).getDate();
      if (dom === due && day < todayStr)
        push({ type: "expense", amount: r.amount, date: day, note: r.name, categoryId: r.categoryId, accountId: r.accountId ?? null, cardId: r.cardId ?? null, recurringId: r.id, payeeId: r.id === "rec-rent" ? "pay-landlord" : null });
    }
    if (dom === 12) push({ type: "expense", amount: Math.round(between(900, 1500) * seasonal(m0, "cat-bills")), date: day, note: "Electricity", categoryId: "cat-bills", accountId: "acc-salary", payeeId: "pay-power" });

    for (const s of spendDefs) {
      if (!s.perWeek || day === todayStr) continue;
      const p = (s.perWeek / 7) * (weekend && (s.cat === "cat-eatout" || s.cat === "cat-fun" || s.cat === "cat-shopping") ? 1.8 : 1);
      if (rnd() < p * Math.min(1.6, seasonal(m0, s.cat))) {
        const payer = pick(s.pay);
        const amt = Math.round(between(s.min, s.max) * drift * (seasonal(m0, s.cat) > 1 ? 1.15 : 1));
        const payee = pick(s.payees);
        const tags = weekend && rnd() > 0.6 ? ["tag-weekend"] : s.cat === "cat-cabs" && rnd() > 0.75 ? ["tag-work"] : [];
        push({ type: "expense", amount: amt, date: day, note: "", categoryId: s.cat, payeeId: payee, ...(payer.startsWith("card") ? { cardId: payer } : { accountId: payer }), tagIds: tags });
      }
    }
    // festive gifting
    if ((m0 === 9 || m0 === 10) && rnd() < 0.12) push({ type: "expense", amount: between(800, 3500, 50), date: day, note: "Festival gifts", categoryId: "cat-gifts", cardId: "card-everyday" });
    // a trip in some months
    if (dom === 20 && (m0 === 4 || m0 === 11) && day <= todayStr && monthsAgo > 0) push({ type: "expense", amount: between(9000, 16000, 100), date: day, note: "Weekend trip", categoryId: "cat-travel", cardId: "card-travel", tagIds: ["tag-goa"] });

    // pay credit cards in full on due day (card_payment is NOT an expense)
    for (const c of d.cards) {
      if (c.kind !== "credit" || dom !== c.dueDay) continue;
      const stmtEnd = toISO(new Date(dt.getFullYear(), dt.getMonth() - 1, c.billingDay));
      const stmtStart = addMonths(stmtEnd, -1);
      const due = tx.filter((t) => t.cardId === c.id && t.type === "expense" && t.date > stmtStart && t.date <= stmtEnd).reduce((s, t) => s + t.amount, 0);
      if (due > 0) push({ type: "card_payment", amount: due, date: day, note: `${c.name} bill`, accountId: "acc-salary", cardId: c.id });
    }
  }

  // this month: food is running hot so the demo shows a pace warning
  const t = parseISO(todayStr);
  for (let i = 0; i < 4; i++) {
    const day = toISO(new Date(t.getFullYear(), t.getMonth(), Math.max(1, t.getDate() - 1 - i * 3)));
    push({ type: "expense", amount: between(900, 1600), date: day, note: i === 0 ? "Team dinner" : "", categoryId: "cat-eatout", payeeId: "pay-noodlebar", cardId: "card-everyday", tagIds: i === 0 ? ["tag-work", "tag-reimb"] : [] });
  }

  push({ type: "expense", amount: 180, date: todayStr, note: "", categoryId: "cat-eatout", payeeId: "pay-brewlab", accountId: "acc-upi" });
  push({ type: "expense", amount: 96, date: todayStr, note: "", categoryId: "cat-cabs", payeeId: "pay-metro", accountId: "acc-upi" });

  d.transactions = tx.sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : b.date.localeCompare(a.date)));

  d.budgets = [
    { id: "bud-overall", name: "Monthly spending", scope: "overall", amount: 85000, alertAt: 0.85, sortOrder: 0 },
    { id: "bud-food", name: "Food", scope: "category", categoryId: "cat-food", amount: 22000, alertAt: 0.8, sortOrder: 1 },
    { id: "bud-shopping", name: "Shopping", scope: "category", categoryId: "cat-shopping", amount: 9000, alertAt: 0.8, sortOrder: 2 },
    { id: "bud-transport", name: "Transport", scope: "category", categoryId: "cat-transport", amount: 13000, alertAt: 0.8, sortOrder: 3 },
    { id: "bud-fun", name: "Fun", scope: "category", categoryId: "cat-fun", amount: 4000, alertAt: 0.8, sortOrder: 4 },
    { id: "bud-upi", name: "UPI wallet", scope: "account", accountId: "acc-upi", amount: 19000, alertAt: 0.9, sortOrder: 5 },
  ];

  const contribs = (total: number, count: number, from: string) =>
    Array.from({ length: count }, (_, i) => ({ id: `gc-${from}-${i}`, amount: Math.round(total / count), date: addMonths(from, i) }));
  const ago = (m: number) => addMonths(todayStr, -m);
  d.goals = [
    { id: "goal-emergency", name: "Emergency fund", target: 150000, deadline: addMonths(todayStr, 8), color: "#0E7C66", icon: "ShieldCheck", contributions: contribs(96000, 8, ago(8)), sortOrder: 0 },
    { id: "goal-laptop", name: "New laptop", target: 85000, deadline: addMonths(todayStr, 4), color: "#4C7A9B", icon: "Laptop", contributions: contribs(31500, 3, ago(3)), sortOrder: 1 },
    { id: "goal-goa", name: "Goa with friends", target: 30000, deadline: addMonths(todayStr, 1), color: "#D9822B", icon: "Plane", contributions: contribs(28000, 4, ago(4)), sortOrder: 2 },
  ];

  d.friends = [
    { id: "fr-riya", name: "Riya", color: "#B5556B" },
    { id: "fr-kabir", name: "Kabir", color: "#4C7A9B" },
    { id: "fr-ananya", name: "Ananya", color: "#D9822B" },
    { id: "fr-dev", name: "Dev", color: "#3E8E7E" },
  ];
  d.groups = [
    { id: "grp-flat", name: "Flatmates", memberIds: ["fr-riya", "fr-kabir"], icon: "House" },
    { id: "grp-goa", name: "Goa trip", memberIds: ["fr-riya", "fr-kabir", "fr-ananya", "fr-dev"], icon: "Plane" },
  ];
  const all = ["me", "fr-riya", "fr-kabir", "fr-ananya", "fr-dev"];
  d.splits = [
    { id: "sp-1", title: "Groceries run", date: addDays(todayStr, -12), total: 2340, paidBy: "me", mode: "equal", shares: ["me", "fr-riya", "fr-kabir"].map((p) => ({ personId: p, value: 0 })), groupId: "grp-flat" },
    { id: "sp-2", title: "Wi-Fi router", date: addDays(todayStr, -20), total: 3600, paidBy: "fr-kabir", mode: "equal", shares: ["me", "fr-riya", "fr-kabir"].map((p) => ({ personId: p, value: 0 })), groupId: "grp-flat" },
    { id: "sp-3", title: "Villa booking", date: addDays(todayStr, -6), total: 24000, paidBy: "fr-ananya", mode: "equal", shares: all.map((p) => ({ personId: p, value: 0 })), groupId: "grp-goa" },
    { id: "sp-4", title: "Flight tickets", date: addDays(todayStr, -5), total: 31250, paidBy: "me", mode: "percent", shares: all.map((p) => ({ personId: p, value: 20 })), groupId: "grp-goa" },
    { id: "sp-5", title: "Birthday dinner", date: addDays(todayStr, -2), total: 4200, paidBy: "fr-dev", mode: "amount", shares: [{ personId: "me", value: 1600 }, { personId: "fr-dev", value: 1400 }, { personId: "fr-riya", value: 1200 }], groupId: null },
  ];
  d.settlements = [{ id: "st-1", date: addDays(todayStr, -1), from: "fr-riya", to: "me", amount: 780 }];

  return d;
}

export function daysInCurrentMonth(s: string) {
  const d = parseISO(s);
  return daysInMonth(d.getFullYear(), d.getMonth());
}
