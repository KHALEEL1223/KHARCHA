"use client";
import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, Check, X } from "lucide-react";
import { useToasts } from "@/lib/store/toast";
import { spring, t } from "@/lib/motion";

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[84px] z-[70] flex flex-col items-center gap-2 px-3 md:bottom-6 md:left-auto md:right-6 md:items-end" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((x) => (
          <motion.div
            key={x.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96, transition: t.fast }}
            transition={spring}
            className="pointer-events-auto relative flex w-full max-w-[380px] items-center gap-3 overflow-hidden rounded-[12px] border border-line bg-ink py-2.5 pl-3.5 pr-2 text-[13px] text-bg shadow-lg dark:bg-surface-3 dark:text-ink"
            role="status"
          >
            {x.tone === "success" && (
              <span className="grid size-5 place-items-center rounded-full bg-primary text-primary-ink">
                <Check className="size-3" strokeWidth={3} />
              </span>
            )}
            {x.tone === "error" && <CircleAlert className="size-4 text-down" />}
            <div className="min-w-0 flex-1">
              <p className="font-medium">{x.title}</p>
              {x.description && <p className="mt-0.5 text-[12px] opacity-70">{x.description}</p>}
            </div>
            {x.action && (
              <button
                onClick={() => {
                  x.action!.onClick();
                  dismiss(x.id);
                }}
                className="rounded-[8px] px-2.5 py-1.5 font-semibold text-accent transition-colors hover:bg-white/10 dark:text-accent"
              >
                {x.action.label}
              </button>
            )}
            <button onClick={() => dismiss(x.id)} aria-label="Dismiss" className="grid size-7 place-items-center rounded-[8px] opacity-60 transition-opacity hover:opacity-100">
              <X className="size-3.5" />
            </button>
            <motion.span className="absolute bottom-0 left-0 h-[2px] w-full origin-left bg-accent/70" initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ duration: x.duration / 1000, ease: "linear" }} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
