"use client";
import { forwardRef } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { t } from "@/lib/motion";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "accent";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,border-color,color,box-shadow] duration-150 disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]";
const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-ink hover:bg-primary-strong dark:hover:bg-primary-strong shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.12)]",
  accent: "bg-accent text-accent-ink hover:brightness-[1.04]",
  secondary: "bg-surface text-ink hairline hover:bg-surface-2 shadow-sm",
  ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink",
  danger: "bg-down-soft text-down hover:bg-down hover:text-white",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] rounded-[8px]",
  md: "h-10 px-4 text-sm rounded-[10px]",
  lg: "h-12 px-5 text-[15px] rounded-[12px]",
  icon: "size-10 rounded-[10px]",
  "icon-sm": "size-8 rounded-[8px]",
};

export interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: Variant;
  size?: Size;
  children?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = "secondary", size = "md", className = "", type = "button", ...rest }, ref) {
  return <motion.button ref={ref} type={type} whileTap={{ scale: 0.97 }} transition={t.fast} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...rest} />;
});

export function Kbd({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd className={`inline-grid h-5 min-w-5 place-items-center rounded-[5px] border border-line-strong bg-surface px-1 font-mono text-[11px] leading-none text-muted shadow-[0_1px_0_var(--line-strong)] ${className}`}>
      {children}
    </kbd>
  );
}
