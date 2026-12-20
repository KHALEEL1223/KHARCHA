"use client";
import { X } from "lucide-react";
import { Modal } from "../ui/sheet";
import { Button, Kbd } from "../ui/button";
import { useStore } from "@/lib/store/store";
import { NAV } from "./nav";

const GROUPS: { title: string; items: { keys: string[]; label: string }[] }[] = [
  {
    title: "Anywhere",
    items: [
      { keys: ["N"], label: "Add an expense" },
      { keys: ["Ctrl", "K"], label: "Command palette" },
      { keys: ["/"], label: "Search this page" },
      { keys: ["?"], label: "Show this sheet" },
      { keys: ["Esc"], label: "Close panel" },
    ],
  },
  {
    title: "Quick add",
    items: [
      { keys: ["Enter"], label: "Save" },
      { keys: ["Ctrl", "Enter"], label: "Save and add another" },
      { keys: ["Alt", "1–6"], label: "Pick a suggested category" },
      { keys: ["T"], label: "Date: today (when not typing)" },
      { keys: ["Y"], label: "Date: yesterday (when not typing)" },
    ],
  },
  { title: "Go to", items: NAV.map((n) => ({ keys: ["G", n.key.toUpperCase()], label: n.label })) },
];

export function ShortcutsSheet() {
  const open = useStore((s) => s.shortcutsOpen);
  const set = useStore((s) => s.setShortcuts);
  return (
    <Modal open={open} onClose={() => set(false)} label="Keyboard shortcuts" width={720}>
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <h2 className="display-sm text-xl">Keyboard shortcuts</h2>
        <Button variant="ghost" size="icon-sm" onClick={() => set(false)} aria-label="Close">
          <X className="size-4" />
        </Button>
      </div>
      <div className="grid gap-6 p-6 sm:grid-cols-3">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-faint">{g.title}</h3>
            <ul className="space-y-2">
              {g.items.map((i) => (
                <li key={i.label} className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="text-ink-2">{i.label}</span>
                  <span className="flex shrink-0 gap-1">
                    {i.keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
