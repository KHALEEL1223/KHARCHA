"use client";
import { useStore } from "@/lib/store/store";
import { QuickAdd } from "./quick-add";
import { AccountForm, BudgetForm, CardForm, CategoryForm, FriendForm, GoalForm, GroupForm, IncomeSourceForm, RecurringForm, SettleForm, SplitForm, TagForm } from "./entity-forms";

/** Renders every sheet once; the store decides which one is open. */
export function SheetHost() {
  const sheet = useStore((s) => s.sheet);
  const close = useStore((s) => s.closeSheet);
  const k = sheet.kind;
  const id = sheet.kind !== "none" ? sheet.id : null;
  const preset = sheet.kind !== "none" ? sheet.preset : undefined;
  const p = (kind: string) => ({ open: k === kind, onClose: close, id, preset });
  return (
    <>
      <QuickAdd open={k === "quickadd" || k === "transactions"} onClose={close} editId={k === "transactions" ? id : null} preset={preset} />
      <AccountForm {...p("accounts")} />
      <CardForm {...p("cards")} />
      <CategoryForm {...p("categories")} />
      <BudgetForm {...p("budgets")} />
      <IncomeSourceForm {...p("incomeSources")} />
      <RecurringForm {...p("recurring")} />
      <GoalForm {...p("goals")} />
      <FriendForm {...p("friends")} />
      <GroupForm {...p("groups")} />
      <SplitForm {...p("splits")} />
      <SettleForm {...p("settlements")} />
      <TagForm {...p("tags")} />
    </>
  );
}
