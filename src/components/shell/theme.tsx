"use client";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { t } from "@/lib/motion";

const listeners = new Set<() => void>();
export function setTheme(dark: boolean) {
  const html = document.documentElement;
  html.classList.add("theme-transition");
  html.classList.toggle("dark", dark);
  localStorage.setItem("kharcha:theme", dark ? "dark" : "light");
  listeners.forEach((l) => l());
  setTimeout(() => html.classList.remove("theme-transition"), 260);
}
export function useDark() {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = useDark();
  return (
    <button
      onClick={() => setTheme(!dark)}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={`relative grid size-9 place-items-center overflow-hidden rounded-[10px] text-muted transition-colors hover:bg-surface-2 hover:text-ink ${className}`}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={dark ? "m" : "s"} initial={{ y: 14, opacity: 0, rotate: -40 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ y: -14, opacity: 0, rotate: 40 }} transition={t.slow}>
          {dark ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
