/**
 * Kharcha database schema (PostgreSQL on Neon, via Drizzle ORM).
 *
 * Rules:
 *  - Every app table has user_id and a composite primary key (user_id, id), so rows can never
 *    collide across users and every query is naturally scoped to one user.
 *  - Money is numeric(14,2). Dates are ISO date strings.
 *  - Property names match the TypeScript domain types in src/lib/types.ts. Column names are
 *    snake_case (Drizzle `casing: "snake_case"`).
 */
import { boolean, date, index, integer, jsonb, numeric, pgTable, primaryKey, real, text, timestamp } from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import type { GoalContribution, SplitShare } from "@/lib/types";

const money = () => numeric({ precision: 14, scale: 2, mode: "number" });

/* ---------------- Auth.js tables ---------------- */
export const users = pgTable("auth_users", {
  id: text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text(),
  email: text().unique(),
  emailVerified: timestamp({ mode: "date" }),
  image: text(),
});

export const authAccounts = pgTable(
  "auth_accounts",
  {
    userId: text()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text().$type<AdapterAccountType>().notNull(),
    provider: text().notNull(),
    providerAccountId: text().notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("auth_sessions", {
  sessionToken: text().primaryKey(),
  userId: text()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp({ mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "auth_verification_tokens",
  {
    identifier: text().notNull(),
    token: text().notNull(),
    expires: timestamp({ mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

/* ---------------- App tables ---------------- */
const owner = () =>
  text()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

export const settings = pgTable("settings", {
  userId: owner().primaryKey(),
  currency: text().notNull().default("INR"),
  name: text().notNull().default(""),
  monthStartDay: integer().notNull().default(1),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    type: text().notNull(), // bank | cash | upi | savings
    color: text().notNull(),
    icon: text().notNull(),
    openingBalance: money().notNull().default(0),
    sortOrder: integer().notNull().default(0),
    archived: boolean().notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const cards = pgTable(
  "cards",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    kind: text().notNull(), // credit | debit
    network: text().notNull(),
    last4: text().notNull(),
    billingDay: integer().notNull(),
    dueDay: integer().notNull(),
    creditLimit: money().notNull().default(0),
    color: text().notNull(),
    linkedAccountId: text(),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const categories = pgTable(
  "categories",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    color: text().notNull(),
    icon: text().notNull(),
    parentId: text(),
    kind: text().notNull().default("expense"),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const budgets = pgTable(
  "budgets",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    scope: text().notNull(), // overall | category | account
    categoryId: text(),
    accountId: text(),
    amount: money().notNull(),
    alertAt: real().notNull().default(0.8),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const incomeSources = pgTable(
  "income_sources",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    expectedMonthly: money().notNull().default(0),
    color: text().notNull(),
    icon: text().notNull(),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const transactions = pgTable(
  "transactions",
  {
    userId: owner(),
    id: text().notNull(),
    type: text().notNull(), // expense | income | transfer | card_payment
    amount: money().notNull(),
    date: date({ mode: "string" }).notNull(),
    note: text().notNull().default(""),
    categoryId: text(),
    incomeSourceId: text(),
    accountId: text(),
    cardId: text(),
    toAccountId: text(),
    payeeId: text(),
    tagIds: jsonb().$type<string[]>().notNull().default([]),
    recurringId: text(),
    splitId: text(),
    createdAt: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] }), index("tx_user_date_idx").on(t.userId, t.date)],
);

export const payees = pgTable(
  "payees",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    defaultCategoryId: text(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const tags = pgTable(
  "tags",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    color: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const recurringItems = pgTable(
  "recurring_items",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    kind: text().notNull(),
    amount: money().notNull(),
    frequency: text().notNull(),
    nextDue: date({ mode: "string" }).notNull(),
    categoryId: text(),
    accountId: text(),
    cardId: text(),
    active: boolean().notNull().default(true),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const goals = pgTable(
  "goals",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    target: money().notNull(),
    deadline: date({ mode: "string" }),
    color: text().notNull(),
    icon: text().notNull(),
    contributions: jsonb().$type<GoalContribution[]>().notNull().default([]),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const friends = pgTable(
  "friends",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    color: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const splitGroups = pgTable(
  "split_groups",
  {
    userId: owner(),
    id: text().notNull(),
    name: text().notNull(),
    memberIds: jsonb().$type<string[]>().notNull().default([]),
    icon: text().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const splits = pgTable(
  "splits",
  {
    userId: owner(),
    id: text().notNull(),
    title: text().notNull(),
    date: date({ mode: "string" }).notNull(),
    total: money().notNull(),
    paidBy: text().notNull(),
    mode: text().notNull(), // equal | amount | percent
    shares: jsonb().$type<SplitShare[]>().notNull().default([]),
    groupId: text(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);

export const settlements = pgTable(
  "settlements",
  {
    userId: owner(),
    id: text().notNull(),
    date: date({ mode: "string" }).notNull(),
    from: text().notNull(),
    to: text().notNull(),
    amount: money().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);
