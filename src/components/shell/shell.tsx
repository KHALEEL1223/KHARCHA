"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { CloudOff, Command, LogOut, Plus, Search } from "lucide-react";
import { NAV } from "./nav";
import { ThemeToggle } from "./theme";
import { Kbd } from "../ui/button";
import { useStore } from "@/lib/store/store";
import { useNow, useOnline, isTypingTarget } from "@/lib/hooks";
import { spring, t } from "@/lib/motion";
import { Toaster } from "../ui/toaster";
import { CommandPalette } from "./command-palette";
import { ShortcutsSheet } from "./shortcuts";
import { SheetHost } from "../forms/sheet-host";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 64 64" className="size-7" aria-hidden>
        <rect width="64" height="64" rx="16" fill="var(--primary)" />
        <path d="M22 16v32M22 33l15-17M27 28l13 20" stroke="var(--primary-ink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <circle cx="46" cy="18" r="5" fill="var(--accent)" />
      </svg>
      <span className="display text-[21px] leading-none">kharcha</span>
    </span>
  );
}

function SaveIndicator() {
  const lastSaved = useStore((s) => s.lastSaved);
  const mode = useStore((s) => s.mode);
  const online = useOnline();
  const now = useNow(10000);
  if (!online)
    return (
      <span className="flex items-center gap-1.5 text-[12px] text-warn">
        <CloudOff className="size-3.5" /> Offline
      </span>
    );
  const secs = lastSaved ? Math.round((now - lastSaved) / 1000) : null;
  const label = secs == null ? "" : secs < 20 ? "Saved just now" : secs < 3600 ? `Saved ${Math.max(1, Math.round(secs / 60))} min ago` : "Saved";
  return (
    <span className="flex items-center gap-1.5 text-[12px] text-faint" title={mode === "demo" ? "Demo data is saved in this browser only" : "Synced to your account"}>
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-40 motion-reduce:hidden" style={{ animationIterationCount: 2 }} key={lastSaved} />
        <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
      </span>
      {label}
    </span>
  );
}

function Sidebar({ user }: { user: { name: string; email?: string | null; demo: boolean } }) {
  const path = usePathname();
  const openSheet = useStore((s) => s.openSheet);
  const setPalette = useStore((s) => s.setPalette);
  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-line bg-bg-elev/60 px-3 pb-3 pt-5 md:flex">
      <div className="flex items-center justify-between px-2">
        <Link href="/dashboard" aria-label="Kharcha home">
          <Logo />
        </Link>
        <ThemeToggle />
      </div>

      <button onClick={() => setPalette(true)} className="mx-1 mt-5 flex h-9 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-[13px] text-faint transition-colors hover:border-line-strong hover:text-muted">
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Search…</span>
        <Kbd>
          <Command className="size-3" />
        </Kbd>
        <Kbd>K</Kbd>
      </button>

      <motion.button
        whileTap={{ scale: 0.98 }}
        onClick={() => openSheet({ kind: "quickadd" })}
        className="mx-1 mt-3 flex h-10 items-center gap-2 rounded-[10px] bg-primary px-3 text-[14px] font-medium text-primary-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.14)] transition-colors hover:bg-primary-strong"
      >
        <Plus className="size-4" strokeWidth={2.4} />
        <span className="flex-1 text-left">Add expense</span>
        <kbd className="rounded-[5px] bg-white/15 px-1.5 font-mono text-[11px]">N</kbd>
      </motion.button>

      <nav className="mt-5 flex flex-col gap-0.5" aria-label="Main">
        {NAV.map((n) => {
          const active = path === n.href || path.startsWith(n.href + "/");
          return (
            <Link key={n.href} href={n.href} className={`group relative flex h-9 items-center gap-3 rounded-[9px] px-3 text-[13.5px] transition-colors ${active ? "text-ink" : "text-muted hover:text-ink"}`} aria-current={active ? "page" : undefined}>
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-[9px] bg-surface shadow-sm hairline" transition={spring} />}
              <n.icon className={`relative size-[17px] transition-colors ${active ? "text-primary" : "text-faint group-hover:text-muted"}`} strokeWidth={1.8} />
              <span className="relative">{n.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3 px-2">
        <SaveIndicator />
        <div className="flex items-center gap-2.5 rounded-[12px] border border-line bg-surface p-2.5">
          <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-[color-mix(in_oklab,var(--accent)_60%,var(--ink))]">{(user.name || "Y").slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium">{user.name || "You"}</p>
            <p className="truncate text-[11.5px] text-faint">{user.demo ? "Demo · this browser only" : user.email}</p>
          </div>
          <a href={user.demo ? "/api/demo/exit" : "/api/auth/signout"} aria-label="Sign out" className="grid size-7 place-items-center rounded-[8px] text-faint transition-colors hover:bg-surface-2 hover:text-ink">
            <LogOut className="size-3.5" />
          </a>
        </div>
      </div>
    </aside>
  );
}

function BottomNav() {
  const path = usePathname();
  const openSheet = useStore((s) => s.openSheet);
  const items = NAV.filter((n) => n.mobile);
  const left = items.slice(0, 2);
  const right = items.slice(2, 4);
  const Item = (n: (typeof items)[number]) => {
    const active = path.startsWith(n.href);
    return (
      <Link key={n.href} href={n.href} className="relative flex h-14 flex-1 flex-col items-center justify-center gap-1 text-[10.5px]" aria-current={active ? "page" : undefined}>
        {active && <motion.span layoutId="mnav" className="absolute top-0 h-[2px] w-8 rounded-full bg-primary" transition={spring} />}
        <n.icon className={`size-[20px] ${active ? "text-primary" : "text-faint"}`} strokeWidth={1.8} />
        <span className={active ? "text-ink" : "text-muted"}>{n.label === "Transactions" ? "Activity" : n.label}</span>
      </Link>
    );
  };
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-line bg-bg-elev/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="Main">
      {left.map(Item)}
      <div className="flex flex-1 items-center justify-center">
        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={() => openSheet({ kind: "quickadd" })}
          aria-label="Add expense"
          className="-mt-5 grid size-14 place-items-center rounded-[18px] bg-primary text-primary-ink shadow-md ring-4 ring-bg"
        >
          <Plus className="size-6" strokeWidth={2.4} />
        </motion.button>
      </div>
      {right.map(Item)}
    </nav>
  );
}

function MobileTop() {
  const setPalette = useStore((s) => s.setPalette);
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/85 px-4 backdrop-blur-md md:hidden">
      <Link href="/dashboard">
        <Logo />
      </Link>
      <div className="flex items-center gap-1">
        <button onClick={() => setPalette(true)} aria-label="Search" className="grid size-10 place-items-center rounded-[10px] text-muted hover:bg-surface-2">
          <Search className="size-[18px]" />
        </button>
        <ThemeToggle className="size-10" />
        <Link href="/settings" aria-label="Menu" className="grid size-10 place-items-center rounded-[10px] text-muted hover:bg-surface-2">
          <svg viewBox="0 0 20 20" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h12M4 13h8" /></svg>
        </Link>
      </div>
    </header>
  );
}

/** Global keyboard: N quick add, ⌘K palette, ? shortcuts, G then a letter to navigate. */
function useShortcuts() {
  const router = useRouter();
  const pending = useRef<number | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        s.setPalette(!s.paletteOpen);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (s.sheet.kind !== "none" || s.paletteOpen) return;
      if (pending.current) {
        const n = NAV.find((x) => x.key === e.key.toLowerCase());
        clearTimeout(pending.current);
        pending.current = null;
        if (n) {
          e.preventDefault();
          router.push(n.href);
        }
        return;
      }
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        s.openSheet({ kind: "quickadd" });
      } else if (e.key === "?") {
        e.preventDefault();
        s.setShortcuts(true);
      } else if (e.key === "g") {
        pending.current = window.setTimeout(() => (pending.current = null), 900);
      } else if (e.key === "/") {
        const el = document.querySelector<HTMLInputElement>("[data-search]");
        if (el) {
          e.preventDefault();
          el.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
}

function WakeBanner() {
  const status = useStore((s) => s.status);
  const slow = useStore((s) => s.slowStart);
  return (
    <AnimatePresence>
      {status === "loading" && slow && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={t.slow} className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-full border border-line bg-bg-elev px-4 py-2 text-[13px] shadow-md">
          <span className="mr-2 inline-block size-2 animate-pulse rounded-full bg-accent" />
          Waking up your database. The first load after a quiet spell takes a few seconds.
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AppShell({ children, user }: { children: React.ReactNode; user: { name: string; email?: string | null; demo: boolean } }) {
  useShortcuts();
  return (
    <div className="grain relative flex min-h-dvh">
      <Sidebar user={user} />
      <div className="relative z-[1] flex min-w-0 flex-1 flex-col">
        <MobileTop />
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-8">{children}</main>
      </div>
      <BottomNav />
      <WakeBanner />
      <SheetHost />
      <CommandPalette />
      <ShortcutsSheet />
      <Toaster />
    </div>
  );
}
