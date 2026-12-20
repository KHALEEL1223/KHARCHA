import { and, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import * as s from "./schema";
import { COLLECTIONS, type CollectionName, type Dataset, type Settings } from "@/lib/types";
import { defaultDataset } from "@/lib/demo/seed";

/**
 * Data-access layer. The only code that touches the database.
 * Every function takes the userId from the server session (never from the client) and every
 * query is filtered by it.
 */

type OwnedTable = PgTable & { userId: typeof s.accounts.userId; id: typeof s.accounts.id };

const TABLES: Record<CollectionName, OwnedTable> = {
  accounts: s.accounts,
  cards: s.cards,
  categories: s.categories,
  budgets: s.budgets,
  incomeSources: s.incomeSources,
  transactions: s.transactions,
  payees: s.payees,
  tags: s.tags,
  recurring: s.recurringItems,
  goals: s.goals,
  friends: s.friends,
  groups: s.splitGroups,
  splits: s.splits,
  settlements: s.settlements,
} as unknown as Record<CollectionName, OwnedTable>;

const ORDERED = new Set<CollectionName>(["accounts", "cards", "categories", "budgets", "incomeSources", "recurring", "goals"]);

/** Keep only real columns, force user_id from the session. */
function toRow(table: OwnedTable, item: Record<string, unknown>, userId: string) {
  const cols = getTableColumns(table);
  const row: Record<string, unknown> = {};
  for (const key of Object.keys(cols)) {
    if (key === "userId") continue;
    if (key in item) row[key] = item[key] ?? null;
  }
  if (typeof row.id !== "string" || !row.id || row.id.length > 100) throw new Error("Invalid id");
  row.userId = userId;
  return row;
}

function fromRow<T>(row: Record<string, unknown>): T {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { userId, ...rest } = row;
  return rest as T;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = any;

/** Built from a db getter so tests can run the same code against an in-memory Postgres (PGlite). */
export function makeRepo(db: () => AnyDb) {
  return {
  async loadDataset(userId: string): Promise<Dataset> {
    const d = db();
    const out = defaultDataset();
    const results = await Promise.all(COLLECTIONS.map((c) => d.select().from(TABLES[c]).where(eq(TABLES[c].userId, userId))));
    COLLECTIONS.forEach((c, i) => {
      let rows = results[i].map((r: Record<string, unknown>) => fromRow(r)) as { sortOrder?: number; date?: string; id: string }[];
      if (ORDERED.has(c)) rows = rows.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      if (c === "transactions" || c === "splits" || c === "settlements") rows = rows.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
      (out as unknown as Record<string, unknown>)[c] = rows;
    });
    const [st] = await d.select().from(s.settings).where(eq(s.settings.userId, userId));
    out.settings = st ? (fromRow<Settings>(st as Record<string, unknown>)) : { ...out.settings };
    return out;
  },

  async isEmpty(userId: string) {
    const [r] = await db().select({ n: sql<number>`count(*)` }).from(s.categories).where(eq(s.categories.userId, userId));
    return Number(r?.n ?? 0) === 0;
  },

  async upsert(userId: string, c: CollectionName, items: Record<string, unknown>[]) {
    if (!items.length) return;
    const table = TABLES[c];
    const rows = items.map((it) => toRow(table, it, userId));
    const cols = Object.keys(rows[0]).filter((k) => k !== "id" && k !== "userId");
    const set = Object.fromEntries(cols.map((k) => [k, sql.raw(`excluded."${snake(k)}"`)]));
    await db()
      .insert(table)
      .values(rows as never)
      .onConflictDoUpdate({ target: [table.userId, table.id], set: set as never });
  },

  async remove(userId: string, c: CollectionName, ids: string[]) {
    if (!ids.length) return;
    const table = TABLES[c];
    await db()
      .delete(table)
      .where(and(eq(table.userId, userId), inArray(table.id, ids)));
  },

  async reorder(userId: string, c: CollectionName, ids: string[]) {
    if (!ORDERED.has(c)) return;
    const table = TABLES[c] as OwnedTable & { sortOrder: typeof s.accounts.sortOrder };
    // one statement: UPDATE ... SET sort_order = CASE id WHEN ... END
    const cases = sql.join(
      ids.map((id, i) => sql`when ${id} then ${i}`),
      sql` `,
    );
    await db()
      .update(table)
      .set({ sortOrder: sql`case ${table.id} ${cases} else ${table.sortOrder} end` } as never)
      .where(and(eq(table.userId, userId), inArray(table.id, ids)));
  },

  async saveSettings(userId: string, st: Settings) {
    const row = { userId, currency: st.currency, name: st.name ?? "", monthStartDay: st.monthStartDay ?? 1 };
    await db().insert(s.settings).values(row).onConflictDoUpdate({ target: s.settings.userId, set: { currency: row.currency, name: row.name, monthStartDay: row.monthStartDay } });
  },

  /** Replace everything (import / restore / seeding). */
  async replaceAll(userId: string, data: Dataset) {
    const d = db();
    // neon-http has no interactive transactions; batch runs the statements atomically.
    const build = (q: AnyDb) => [
      ...COLLECTIONS.map((c) => q.delete(TABLES[c]).where(eq(TABLES[c].userId, userId))),
      ...COLLECTIONS.flatMap((c) => {
        const items = data[c] as unknown as Record<string, unknown>[];
        const rows = items.map((it) => toRow(TABLES[c], it, userId));
        const chunks: (typeof rows)[] = [];
        for (let i = 0; i < rows.length; i += 500) chunks.push(rows.slice(i, i + 500));
        return chunks.map((ch) => q.insert(TABLES[c]).values(ch as never));
      }),
      q
        .insert(s.settings)
        .values({ userId, ...data.settings })
        .onConflictDoUpdate({ target: s.settings.userId, set: { currency: data.settings.currency, name: data.settings.name, monthStartDay: data.settings.monthStartDay } }),
    ];
    if (typeof d.batch === "function") await d.batch(build(d) as never); // Neon HTTP: one atomic round trip
    else
      await d.transaction(async (tx: AnyDb) => {
        for (const st of build(tx)) await st;
      });
  },
  };
}

function snake(k: string) {
  return k.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase()).replace(/(\d+)/g, "$1");
}
