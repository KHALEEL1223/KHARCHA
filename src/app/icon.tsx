import {
  Baby, Banknote, BookOpen, Briefcase, Bus, Car, Coffee, Coins, CreditCard, Droplets, Dumbbell, Film, Flame, Fuel, Gamepad2, Gift,
  GraduationCap, HeartPulse, House, Landmark, Laptop, Lightbulb, Music, PawPrint, PiggyBank, Pill, Plane, Popcorn, Receipt, Shirt,
  ShieldCheck, ShoppingBag, Smartphone, Sparkles, Store, Tag, Target, Train, Utensils, Wallet, Wifi, Wrench, Zap, Users, ArrowLeftRight, type LucideIcon,
} from "lucide-react";

// One icon set (Lucide), referenced by name so it can be stored in the database.
export const ICONS: Record<string, LucideIcon> = {
  Utensils, ShoppingBag, Coffee, House, Car, Fuel, Train, Bus, Zap, Wifi, Droplets, Flame, Lightbulb, Shirt, Film, Popcorn, Music,
  Gamepad2, HeartPulse, Pill, Dumbbell, GraduationCap, BookOpen, Plane, Gift, Baby, PawPrint, Wrench, Receipt, Store, Tag, Sparkles,
  Landmark, PiggyBank, Wallet, Banknote, Smartphone, CreditCard, Coins, Briefcase, Laptop, ShieldCheck, Target, Users, ArrowLeftRight,
};
export const ICON_NAMES = Object.keys(ICONS);

export function Icon({ name, className, strokeWidth = 1.75 }: { name?: string | null; className?: string; strokeWidth?: number }) {
  const C = (name && ICONS[name]) || Tag;
  return <C className={className} strokeWidth={strokeWidth} aria-hidden />;
}

/** Tinted rounded square with an icon. */
export function IconTile({ name, color, size = 36, className = "" }: { name?: string | null; color: string; size?: number; className?: string }) {
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-[10px] ${className}`}
      style={{ width: size, height: size, background: `color-mix(in oklab, ${color} 14%, transparent)`, color: `color-mix(in oklab, ${color} 82%, var(--ink))` }}
    >
      <Icon name={name} className={size > 32 ? "size-[18px]" : "size-4"} />
    </span>
  );
}
