import type { CollectionName, Dataset, ID, Settings } from "../types";

/** The UI talks to data only through this interface. Two implementations:
 *  - LocalAdapter  : demo mode, kept in this browser only (no account, no server)
 *  - ServerAdapter : signed-in mode, calls server actions -> repository -> Postgres (Neon) */
export interface SyncAdapter {
  kind: "demo" | "server";
  load(): Promise<Dataset>;
  upsert(collection: CollectionName, items: unknown[]): Promise<void>;
  remove(collection: CollectionName, ids: ID[]): Promise<void>;
  reorder(collection: CollectionName, ids: ID[]): Promise<void>;
  saveSettings(settings: Settings): Promise<void>;
  replaceAll(data: Dataset): Promise<void>;
}
