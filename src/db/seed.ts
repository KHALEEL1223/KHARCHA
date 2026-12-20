/**
 * Seed demo data into the database for one user.
 *   npm run db:seed -- you@example.com
 * The user must have signed in once (so the auth_users row exists).
 */
import "dotenv/config";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { eq } from "drizzle-orm";
import * as s from "./schema";
import { demoDataset } from "../lib/demo/seed";
import { COLLECTIONS } from "../lib/types";

const TABLES = {
  accounts: s.accounts, cards: s.cards, categories: s.categories, budgets: s.budgets, incomeSources: s.incomeSources,
  transactions: s.transactions, payees: s.payees, tags: s.tags, recurring: s.recurringItems, goals: s.goals,
  friends: s.friends, groups: s.splitGroups, splits: s.splits, settlements: s.settlements,
} as const;

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error("Usage: npm run db:seed -- you@example.com");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set (copy .env.example to .env.local)");
  const db = drizzle(neon(process.env.DATABASE_URL), { schema: s, casing: "snake_case" });
  const [user] = await db.select().from(s.users).where(eq(s.users.email, email));
  if (!user) throw new Error(`No user with email ${email}. Sign in to the app once first.`);
  const data = demoDataset();
  for (const c of COLLECTIONS) {
    const table = TABLES[c];
    await db.delete(table).where(eq(table.userId, user.id));
    const rows = (data[c] as unknown as Record<string, unknown>[]).map((r) => ({ ...r, userId: user.id }));
    for (let i = 0; i < rows.length; i += 400) await db.insert(table).values(rows.slice(i, i + 400) as never);
    console.log(`  ${c.padEnd(14)} ${rows.length}`);
  }
  await db.insert(s.settings).values({ userId: user.id, ...data.settings }).onConflictDoUpdate({ target: s.settings.userId, set: data.settings });
  console.log(`Seeded demo data for ${email}`);
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
