"use client";
import type { SyncAdapter } from "./adapter";
import type { Dataset } from "../types";
import { demoDataset } from "../demo/seed";

const KEY = "kharcha:demo:v1";

/** Demo mode: a temporary dataset that lives only in this browser. */
export function createLocalAdapter(getData: () => Dataset): SyncAdapter {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const persist = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now(), data: getData() }));
      } catch {
        /* storage full or private mode: keep working in memory */
      }
    }, 250);
    return Promise.resolve();
  };
  return {
    kind: "demo",
    async load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) return JSON.parse(raw).data as Dataset;
      } catch {}
      const d = demoDataset();
      localStorage.setItem(KEY, JSON.stringify({ savedAt: Date.now(), data: d }));
      return d;
    },
    upsert: persist,
    remove: persist,
    reorder: persist,
    saveSettings: persist,
    replaceAll: persist,
  };
}

export function resetDemo() {
  localStorage.removeItem(KEY);
}
