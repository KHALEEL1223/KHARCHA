"use client";
import { useEffect } from "react";
import { useStore } from "@/lib/store/store";
import { createLocalAdapter } from "@/lib/store/local-adapter";

/** Picks the data adapter for this session and loads data into the store. */
export function DataProvider({ mode, children }: { mode: "demo" | "server"; children: React.ReactNode }) {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (mode === "server") {
        const { createServerAdapter } = await import("@/lib/store/server-adapter");
        if (!cancelled) useStore.getState().init(createServerAdapter());
      } else {
        useStore.getState().init(createLocalAdapter(() => useStore.getState().data));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode]);
  return <>{children}</>;
}
