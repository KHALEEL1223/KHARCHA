import { Suspense } from "react";
import { TransactionsView } from "./view";
import { Skeleton } from "@/components/ui/empty";

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-[16px]" />}>
      <TransactionsView />
    </Suspense>
  );
}
