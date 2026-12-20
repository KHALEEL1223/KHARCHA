"use client";
import { create } from "zustand";
import type { CollectionName, Dataset, ID, ItemOf, Settings } from "../types";
import type { SyncAdapter } from "./adapter";
import { defaultDataset } from "../demo/seed";
import { toast } from "./toast";
import type { Forecast } from "../prediction";

type Status = "idle" | "loading" | "ready" | "error";

export type SheetState =
  | { kind: "none" }
  | { kind: CollectionName | "quickadd" | "transfer"; id?: ID | null; preset?: Record<string, unknown> };

interface State {
  data: Dataset;
  status: Status;
  slowStart: boolean; // database waking up
  error?: string;
  mode: "demo" | "server";
  adapter?: SyncAdapter;
  lastSaved?: number;
  /** ids that were just created, for "landed" micro-animations */
  fresh: Set<ID>;
  sheet: SheetState;
  paletteOpen: boolean;
  shortcutsOpen: boolean;
  /** In signed-in mode the forecast is computed on the server and stored here. */
  serverForecast?: Forecast;
  setServerForecast: (f: Forecast | undefined) => void;

  init: (adapter: SyncAdapter) => Promise<void>;
  upsert: <C extends CollectionName>(c: C, item: ItemOf<C>, opts?: { silent?: boolean; label?: string }) => Promise<boolean>;
  upsertMany: <C extends CollectionName>(c: C, items: ItemOf<C>[]) => Promise<boolean>;
  remove: <C extends CollectionName>(c: C, ids: ID[], opts?: { label?: string }) => Promise<void>;
  reorder: <C extends CollectionName>(c: C, ordered: ItemOf<C>[]) => Promise<void>;
  saveSettings: (s: Partial<Settings>) => Promise<void>;
  replaceAll: (d: Dataset) => Promise<void>;
  openSheet: (s: SheetState) => void;
  closeSheet: () => void;
  setPalette: (v: boolean) => void;
  setShortcuts: (v: boolean) => void;
}

function replaceIn<T extends { id: ID }>(list: T[], items: T[]) {
  const map = new Map(items.map((i) => [i.id, i]));
  const out = list.map((x) => (map.has(x.id) ? (map.get(x.id) as T) : x));
  const existing = new Set(list.map((x) => x.id));
  const added = items.filter((i) => !existing.has(i.id));
  return [...added, ...out];
}

export const useStore = create<State>((set, get) => {
  /** Optimistic mutation: apply locally, call the adapter, roll back with a toast on failure. */
  async function mutate(c: CollectionName | "settings", next: Partial<Dataset>, call: () => Promise<void>, retry?: () => void) {
    const prev = get().data;
    set({ data: { ...prev, ...next } });
    try {
      await call();
      set({ lastSaved: Date.now() });
      return true;
    } catch (e) {
      console.error(e);
      // roll back only this collection, keep anything else that changed meanwhile
      set({ data: { ...get().data, [c]: prev[c as keyof Dataset] } as Dataset });
      toast("Couldn't save that change", {
        tone: "error",
        description: navigator.onLine ? "Your change was undone. Try again in a moment." : "You're offline. Your change was undone.",
        action: retry ? { label: "Retry", onClick: retry } : undefined,
      });
      return false;
    }
  }

  return {
    data: defaultDataset(),
    status: "idle",
    slowStart: false,
    mode: "demo",
    fresh: new Set(),
    sheet: { kind: "none" },
    paletteOpen: false,
    shortcutsOpen: false,

    async init(adapter) {
      if (get().status === "loading" || (get().status === "ready" && get().adapter?.kind === adapter.kind)) return;
      set({ status: "loading", adapter, mode: adapter.kind });
      const slow = setTimeout(() => set({ slowStart: true }), 1800);
      try {
        const data = await adapter.load();
        set({ data, status: "ready", slowStart: false, lastSaved: Date.now() });
      } catch (e) {
        set({ status: "error", error: e instanceof Error ? e.message : String(e), slowStart: false });
      } finally {
        clearTimeout(slow);
      }
    },

    async upsert(c, item, opts) {
      const list = get().data[c] as ItemOf<typeof c>[];
      const isNew = !list.some((x) => x.id === item.id);
      if (isNew) {
        const fresh = new Set(get().fresh);
        fresh.add(item.id);
        set({ fresh });
        setTimeout(() => {
          const f = new Set(get().fresh);
          f.delete(item.id);
          set({ fresh: f });
        }, 1600);
      }
      const ok = await mutate(c, { [c]: replaceIn(list as { id: ID }[], [item as { id: ID }]) } as Partial<Dataset>, () => get().adapter!.upsert(c, [item]), () => get().upsert(c, item, opts));
      if (ok && !opts?.silent && opts?.label) toast(opts.label, { tone: "success" });
      return ok;
    },

    async upsertMany(c, items) {
      const list = get().data[c] as { id: ID }[];
      return mutate(c, { [c]: replaceIn(list, items as { id: ID }[]) } as Partial<Dataset>, () => get().adapter!.upsert(c, items));
    },

    async remove(c, ids, opts) {
      const list = get().data[c] as { id: ID }[];
      const removed = list.filter((x) => ids.includes(x.id));
      const ok = await mutate(c, { [c]: list.filter((x) => !ids.includes(x.id)) } as Partial<Dataset>, () => get().adapter!.remove(c, ids));
      if (!ok) return;
      toast(opts?.label ?? (ids.length === 1 ? "Deleted" : `Deleted ${ids.length} items`), {
        action: {
          label: "Undo",
          onClick: () => {
            const cur = get().data[c] as { id: ID }[];
            // put items back at their original positions
            const restored = [...cur];
            for (const r of removed) {
              const idx = list.findIndex((x) => x.id === r.id);
              restored.splice(Math.min(idx, restored.length), 0, r);
            }
            mutate(c, { [c]: restored } as Partial<Dataset>, () => get().adapter!.upsert(c, removed)).then((ok) => ok && toast("Restored", { tone: "success" }));
          },
        },
      });
    },

    async reorder(c, ordered) {
      const withOrder = (ordered as unknown as { id: ID; sortOrder?: number }[]).map((x, i) => ({ ...x, sortOrder: i }));
      await mutate(c, { [c]: withOrder } as Partial<Dataset>, () => get().adapter!.reorder(c, withOrder.map((x) => x.id)));
    },

    async saveSettings(s) {
      const settings = { ...get().data.settings, ...s };
      await mutate("settings", { settings }, () => get().adapter!.saveSettings(settings));
    },

    async replaceAll(d) {
      const prev = get().data;
      set({ data: d });
      try {
        await get().adapter!.replaceAll(d);
        set({ lastSaved: Date.now() });
      } catch (e) {
        set({ data: prev });
        throw e;
      }
    },

    setServerForecast: (serverForecast) => set({ serverForecast }),
    openSheet: (sheet) => set({ sheet, paletteOpen: false }),
    closeSheet: () => set({ sheet: { kind: "none" } }),
    setPalette: (paletteOpen) => set({ paletteOpen }),
    setShortcuts: (shortcutsOpen) => set({ shortcutsOpen }),
  };
});

export const useData = <T,>(sel: (d: Dataset) => T) => useStore((s) => sel(s.data));
