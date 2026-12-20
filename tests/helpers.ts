import type { Transaction } from "@/lib/types";
let n = 0;
export function tx(p: Partial<Transaction> & Pick<Transaction, "type" | "amount" | "date">): Transaction {
  return { id: `t${++n}`, note: "", tagIds: [], categoryId: null, accountId: null, cardId: null, toAccountId: null, payeeId: null, recurringId: null, splitId: null, incomeSourceId: null, createdAt: "", ...p };
}
