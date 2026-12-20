"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { spring, t } from "@/lib/motion";
import { Button } from "./button";
import { useIsMobile } from "@/lib/hooks";

/** Slide-over on desktop, bottom sheet on mobile. Esc / backdrop closes. Focus is trapped while open. */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 460,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
}) {
  const mobile = useIsMobile();
  const reduce = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement as HTMLElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>('button:not([disabled]),[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0],
          last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    const id = setTimeout(() => {
      const el = panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? panel.current?.querySelector<HTMLElement>("input,select,textarea,button");
      el?.focus();
    }, 60);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey, true);
      clearTimeout(id);
      document.body.style.overflow = "";
      returnFocus.current?.focus?.();
    };
  }, [open, onClose]);

  const variants = mobile
    ? { hidden: { y: "100%" }, show: { y: 0 } }
    : { hidden: { x: reduce ? 0 : 40, opacity: 0 }, show: { x: 0, opacity: 1 } };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-[rgb(10_12_11/0.38)] dark:bg-[rgb(0_0_0/0.6)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.base} onClick={onClose} />
          <motion.div
            ref={panel}
            className={
              mobile
                ? "absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-[22px] border-t border-line bg-bg-elev shadow-lg"
                : "absolute inset-y-2 right-2 flex flex-col rounded-[18px] border border-line bg-bg-elev shadow-lg"
            }
            style={mobile ? undefined : { width: `min(${width}px, calc(100vw - 16px))` }}
            variants={variants}
            initial="hidden"
            animate="show"
            exit="hidden"
            transition={mobile ? spring : { ...spring, opacity: t.base }}
            drag={mobile ? "y" : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => {
              if (i.offset.y > 120 || i.velocity.y > 600) onClose();
            }}
          >
            {mobile && <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line-strong" />}
            <header className="flex items-start justify-between gap-4 px-6 pb-4 pt-5">
              <div>
                <h2 className="display-sm text-[22px] leading-tight">{title}</h2>
                {description && <p className="mt-1 text-[13px] text-muted">{description}</p>}
              </div>
              <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
                <X className="size-4" />
              </Button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
            {footer && <footer className="flex items-center justify-end gap-2 border-t border-line px-6 py-4 pb-[max(16px,env(safe-area-inset-bottom))]">{footer}</footer>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Modal({ open, onClose, children, label, width = 560 }: { open: boolean; onClose: () => void; children: React.ReactNode; label: string; width?: number }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[12vh]" role="dialog" aria-modal="true" aria-label={label}>
          <motion.div className="absolute inset-0 bg-[rgb(10_12_11/0.38)] dark:bg-[rgb(0_0_0/0.6)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={t.base} onClick={onClose} />
          <motion.div
            className="relative w-full overflow-hidden rounded-[16px] border border-line bg-bg-elev shadow-lg"
            style={{ maxWidth: width }}
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            transition={t.base}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
