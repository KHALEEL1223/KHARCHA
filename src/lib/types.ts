// Domain types shared by the UI, the data-access layer and the prediction module.
// Field names match the Drizzle schema property names (src/db/schema.ts).

export type ID = string;
export type ISODate = string; // YYYY-MM-DD

export type Currency = "INR" | "USD" | "EUR" | "GBP" | "AED";

export type AccountType = "bank" | "cash" | "upi" | "savings";
export interface Account {
  id: ID;
  name: string;
  type: AccountType;
  color: string;
  icon: string;
  openingBalance: number;
  sortOrder: number;
  archived?: boolean;
}

export type CardKind = "credit" | "debit";
export type CardNetwork = "visa" | "mastercard" | "rupay" | "amex";
export interface Card {
  id: ID;
  name: string;
  kind: CardKind;
  network: CardNetwork;
  last4: string;
  billingDay: number; // 1-28
  dueDay: number; // 1-28
  creditLimit: number; // 0 for debit
  color: string;
  linkedAccountId?: ID | null; // debit cards draw from an account
  sortOrder: number;
}

export interface Category {
  id: ID;
  name: string;
  color: string;
  icon: string;
  parentId?: ID | null;
  kind: "expense" | "income";
  sortOrder: number;
}

export type BudgetScope = "overall" | "category" | "account";
export interface Budget {
  id: ID;
  name: string;
  scope: BudgetScope;
  categoryId?: ID | null;
  accountId?: ID | null;
  amount: number; // monthly
  alertAt: number; // 0-1, warn threshold
  sortOrder: number;
}

export interface IncomeSource {
  id: ID;
  name: string;
  expectedMonthly: number;
  color: string;
  icon: string;
  sortOrder: number;
}

export type TxType = "expense" | "income" | "transfer" | "card_payment";
export interface Transaction {
  id: ID;
  type: TxType;
  amount: number; // always positive
  date: ISODate;
  note: string;
  categoryId?: ID | null;
  incomeSourceId?: ID | null;
  accountId?: ID | null; // source account (or destination for income)
  cardId?: ID | null; // paid by card (expense) or card being paid (card_payment)
  toAccountId?: ID | null; // transfers
  payeeId?: ID | null;
  tagIds: ID[];
  recurringId?: ID | null;
  splitId?: ID | null;
  createdAt: string;
}

export interface Payee {
  id: ID;
  name: string;
  defaultCategoryId?: ID | null;
}

export interface Tag {
  id: ID;
  name: string;
  color: string;
}

export type Frequency = "weekly" | "monthly" | "quarterly" | "yearly";
export interface RecurringItem {
  id: ID;
  name: string;
  kind: "subscription" | "rent" | "emi" | "bill" | "income";
  amount: number;
  frequency: Frequency;
  nextDue: ISODate;
  categoryId?: ID | null;
  accountId?: ID | null;
  cardId?: ID | null;
  active: boolean;
  sortOrder: number;
}

export interface GoalContribution {
  id: ID;
  amount: number;
  date: ISODate;
}
export interface Goal {
  id: ID;
  name: string;
  target: number;
  deadline?: ISODate | null;
  color: string;
  icon: string;
  contributions: GoalContribution[];
  sortOrder: number;
}

export interface Friend {
  id: ID;
  name: string;
  color: string;
}

export interface SplitGroup {
  id: ID;
  name: string;
  memberIds: ID[]; // friend ids; "me" is implicit
  icon: string;
}

export type SplitMode = "equal" | "amount" | "percent";
export interface SplitShare {
  personId: ID; // friend id or "me"
  value: number; // amount or percent depending on mode (equal ignores it)
}
export interface Split {
  id: ID;
  title: string;
  date: ISODate;
  total: number;
  paidBy: ID; // "me" or friend id
  mode: SplitMode;
  shares: SplitShare[];
  groupId?: ID | null;
}

export interface Settlement {
  id: ID;
  date: ISODate;
  from: ID; // who pays ("me" or friend id)
  to: ID;
  amount: number;
}

export interface Settings {
  currency: Currency;
  name: string;
  monthStartDay: number;
}

export interface Dataset {
  accounts: Account[];
  cards: Card[];
  categories: Category[];
  budgets: Budget[];
  incomeSources: IncomeSource[];
  transactions: Transaction[];
  payees: Payee[];
  tags: Tag[];
  recurring: RecurringItem[];
  goals: Goal[];
  friends: Friend[];
  groups: SplitGroup[];
  splits: Split[];
  settlements: Settlement[];
  settings: Settings;
}

export type CollectionName = Exclude<keyof Dataset, "settings">;
export const COLLECTIONS: CollectionName[] = [
  "accounts",
  "cards",
  "categories",
  "budgets",
  "incomeSources",
  "transactions",
  "payees",
  "tags",
  "recurring",
  "goals",
  "friends",
  "groups",
  "splits",
  "settlements",
];

export type ItemOf<C extends CollectionName> = Dataset[C][number];
