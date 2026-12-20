"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { t, reveal } from "@/lib/motion";

export function PageHeader({ title, sub, actions, eyebrow }: { title: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode; eyebrow?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1.5 text-[12px] font-medium uppercase tracking-[0.1em] text-faint">{eyebrow}</p>}
        <h1 className="display text-[30px] leading-[1.05] md:text-[38px]">{title}</h1>
        {sub && <p className="mt-2 max-w-[560px] text-[14px] text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A section surface. `bare` drops the border/background so layouts don't become a grid of identical cards. */
export function Panel({
  title,
  action,
  href,
  children,
  className = "",
  bare,
  pad = true,
  delay = 0,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  href?: string;
  children: React.ReactNode;
  className?: string;
  bare?: boolean;
  pad?: boolean;
  delay?: number;
}) {
  return (
    <motion.section
      variants={reveal}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-40px" }}
      transition={{ ...t.slow, delay }}
      className={`min-w-0 ${bare ? "" : "rounded-[16px] border border-line bg-surface shadow-sm"} ${pad && !bare ? "p-5" : ""} ${className}`}
    >
      {(title || action || href) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {typeof title === "string" ? <h2 className="text-[14px] font-semibold tracking-[-0.005em] text-ink">{title}</h2> : title}
          {action}
          {href && !action && (
            <Link href={href} className="group flex items-center gap-0.5 rounded-[6px] text-[12.5px] text-muted transition-colors hover:text-ink">
              View all <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </header>
      )}
      {children}
    </motion.section>
  );
}

export function Stat({ label, children, hint }: { label: string; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div>
      <p className="text-[12px] text-muted">{label}</p>
      <p className="mt-0.5 text-[17px] font-medium">{children}</p>
      {hint && <p className="text-[11.5px] text-faint">{hint}</p>}
    </div>
  );
}
