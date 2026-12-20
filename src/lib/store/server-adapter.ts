"use client";
import type { SyncAdapter } from "./adapter";
import { forecastAction, loadAction, removeAction, reorderAction, replaceAllAction, saveSettingsAction, upsertAction } from "@/server/actions";
import { useStore } from "./store";

/** Signed-in mode: every change goes through a server action. The forecast is refreshed from the server after writes. */
export function createServerAdapter(): SyncAdapter {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const refreshForecast = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      forecastAction()
        .then((f) => useStore.getState().setServerForecast(f))
        .catch(() => useStore.getState().setServerForecast(undefined)); // fall back to computing locally
    }, 600);
  };
  const after = <T,>(p: Promise<T>) => p.then((v) => (refreshForecast(), v));
  return {
    kind: "server",
    load: () => after(loadAction()),
    upsert: (c, items) => after(upsertAction(c, items)),
    remove: (c, ids) => after(removeAction(c, ids)),
    reorder: (c, ids) => reorderAction(c, ids),
    saveSettings: (s) => saveSettingsAction(s),
    replaceAll: (d) => after(replaceAllAction(d)),
  };
}
