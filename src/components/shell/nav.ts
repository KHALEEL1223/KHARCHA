import { ArrowLeftRight, ChartColumn, LayoutDashboard, PiggyBank, Repeat, Settings, Sparkles, Target, Users, Wallet, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  key: string; // "g then <key>" shortcut
  mobile?: boolean;
}

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, key: "o", mobile: true },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight, key: "t", mobile: true },
  { href: "/accounts", label: "Accounts & cards", icon: Wallet, key: "a" },
  { href: "/budgets", label: "Budgets", icon: PiggyBank, key: "b", mobile: true },
  { href: "/recurring", label: "Bills & recurring", icon: Repeat, key: "r" },
  { href: "/goals", label: "Goals", icon: Target, key: "g" },
  { href: "/splits", label: "Split with friends", icon: Users, key: "s" },
  { href: "/forecast", label: "Forecast", icon: Sparkles, key: "f", mobile: true },
  { href: "/reports", label: "Reports", icon: ChartColumn, key: "p" },
  { href: "/settings", label: "Settings", icon: Settings, key: "," },
];
