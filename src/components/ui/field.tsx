"use client";
import { forwardRef, useId } from "react";
import { motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { spring } from "@/lib/motion";
import { ICON_NAMES, Icon } from "./icon";

export const inputCls =
  "h-10 w-full rounded-[10px] border border-line bg-surface px-3 text-sm text-ink placeholder:text-faint transition-[border-color,box-shadow] duration-150 hover:border-line-strong focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-[color-mix(in_oklab,var(--primary)_18%,transparent)] disabled:opacity-50";

export function Field({ label, hint, error, children, className = "" }: { label: string; hint?: React.ReactNode; error?: string | null; children: (id: string) => React.ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-2">
        {label}
      </label>
      {children(id)}
      {error ? (
        <p className="text-[12px] text-down" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className = "", ...p }, ref) {
  return <input ref={ref} className={`${inputCls} ${className}`} {...p} />;
});

export function Select({ className = "", children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={`${inputCls} appearance-none pr-9 ${className}`} {...p}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
    </div>
  );
}

/** Pill segmented control with a gliding indicator. */
export function Segmented<T extends string>({ value, onChange, options, size = "md", className = "", name }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; size?: "sm" | "md"; className?: string; name?: string }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={name} className={`inline-flex max-w-full overflow-x-auto scrollbar-none rounded-[10px] bg-surface-2 p-[3px] ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative flex-1 whitespace-nowrap rounded-[8px] font-medium transition-colors duration-150 ${size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3 text-[13px]"} ${active ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-[8px] bg-surface shadow-sm hairline" transition={spring} />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export const SWATCHES = ["#0E7C66", "#3E8E7E", "#4C7A9B", "#2F8FA3", "#5A6E8C", "#7C6AA8", "#B5556B", "#C46A4A", "#D9822B", "#8A7F3D", "#4F9A5B", "#2F4858", "#14231F", "#6B3F2A"];

export function ColorPicker({ value, onChange, colors = SWATCHES }: { value: string; onChange: (c: string) => void; colors?: string[] }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
      {colors.map((c) => (
        <button
          key={c}
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className="relative grid size-7 place-items-center rounded-full transition-transform duration-150 hover:scale-110"
          style={{ background: c }}
        >
          {value === c && (
            <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}>
              <Check className="size-3.5 text-white" strokeWidth={3} />
            </motion.span>
          )}
        </button>
      ))}
    </div>
  );
}

export function IconPicker({ value, onChange, color = "var(--primary)" }: { value: string; onChange: (n: string) => void; color?: string }) {
  return (
    <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Icon">
      {ICON_NAMES.map((n) => (
        <button
          key={n}
          role="radio"
          aria-checked={value === n}
          aria-label={n}
          onClick={() => onChange(n)}
          className={`grid aspect-square place-items-center rounded-[8px] transition-colors duration-150 ${value === n ? "text-white" : "text-muted hover:bg-surface-2 hover:text-ink"}`}
          style={value === n ? { background: color } : undefined}
        >
          <Icon name={n} className="size-4" />
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-6 w-10 rounded-full transition-colors duration-200 ${checked ? "bg-primary" : "bg-surface-3"}`}>
      <motion.span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-sm" animate={{ x: checked ? 16 : 0 }} transition={spring} />
    </button>
  );
}

/** Big amount-first input used by quick add and forms. */
export const AmountInput = forwardRef<HTMLInputElement, { value: string; onChange: (v: string) => void; symbol: string; size?: "lg" | "md"; id?: string; autoFocus?: boolean; "aria-label"?: string }>(function AmountInput(
  { value, onChange, symbol, size = "md", id, autoFocus, ...rest },
  ref,
) {
  return (
    <div className={`flex items-baseline gap-1 rounded-[12px] border border-line bg-surface px-3 transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-[3px] focus-within:ring-[color-mix(in_oklab,var(--primary)_18%,transparent)] ${size === "lg" ? "py-2" : "h-10 items-center"}`}>
      <span className={`text-muted ${size === "lg" ? "display text-3xl" : "text-sm"}`}>{symbol}</span>
      <input
        ref={ref}
        id={id}
        autoFocus={autoFocus}
        data-autofocus={autoFocus ? "" : undefined}
        inputMode="decimal"
        placeholder="0"
        value={value}
        aria-label={rest["aria-label"] ?? "Amount"}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1"))}
        className={`tnum w-full bg-transparent text-ink placeholder:text-faint focus:outline-none ${size === "lg" ? "display h-14 text-[44px] leading-none" : "text-sm"}`}
      />
    </div>
  );
});
