"use server";
import { auth } from "@/auth";
import { repo } from "@/db/repo";
import { COLLECTIONS, type CollectionName, type Dataset, type Settings } from "@/lib/types";
import { defaultDataset } from "@/lib/demo/seed";
import { forecastNextMonth, type Forecast } from "@/lib/prediction";
import { money } from "@/lib/format";

/**
 * Server actions: the only way the browser reaches the database.
 * Each one resolves the user from the server-side session. A user id sent by the client is never used.
 */
async function requireUser() {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) throw new Error("Not signed in");
  return id;
}

function assertCollection(c: string): asserts c is CollectionName {
  if (!COLLECTIONS.includes(c as CollectionName)) throw new Error("Unknown collection");
}

function assertItems(items: unknown): asserts items is Record<string, unknown>[] {
  if (!Array.isArray(items) || items.length > 5000) throw new Error("Invalid payload");
  for (const it of items) if (!it || typeof it !== "object" || typeof (it as { id?: unknown }).id !== "string") throw new Error("Invalid item");
}

export async function loadAction(): Promise<Dataset> {
  const userId = await requireUser();
  if (await repo.isEmpty(userId)) {
    // first sign-in: start with default categories (no fake data)
    await repo.replaceAll(userId, defaultDataset());
  }
  return repo.loadDataset(userId);
}

export async function upsertAction(c: string, items: unknown) {
  const userId = await requireUser();
  assertCollection(c);
  assertItems(items);
  await repo.upsert(userId, c, items);
}

export async function removeAction(c: string, ids: unknown) {
  const userId = await requireUser();
  assertCollection(c);
  if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string")) throw new Error("Invalid ids");
  await repo.remove(userId, c, ids);
}

export async function reorderAction(c: string, ids: unknown) {
  const userId = await requireUser();
  assertCollection(c);
  if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string")) throw new Error("Invalid ids");
  await repo.reorder(userId, c, ids);
}

export async function saveSettingsAction(s: Settings) {
  const userId = await requireUser();
  if (!["INR", "USD", "EUR", "GBP", "AED"].includes(s.currency)) throw new Error("Invalid currency");
  await repo.saveSettings(userId, s);
}

export async function replaceAllAction(data: Dataset) {
  const userId = await requireUser();
  for (const c of COLLECTIONS) assertItems(data[c]);
  await repo.replaceAll(userId, data);
}

/** The forecast runs here, on the server, against the user's own rows. */
export async function forecastAction(): Promise<Forecast> {
  const userId = await requireUser();
  const d = await repo.loadDataset(userId);
  return forecastNextMonth(d, { currencyFmt: (n) => money(n, d.settings.currency) });
}
