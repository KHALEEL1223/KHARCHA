import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/shell";
import { DataProvider } from "@/components/providers/data-provider";
import { getViewer } from "@/server/viewer";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  if (!viewer) redirect("/signin");
  return (
    <DataProvider mode={viewer.demo ? "demo" : "server"}>
      <AppShell user={{ name: viewer.name, email: viewer.email, demo: viewer.demo }}>{children}</AppShell>
    </DataProvider>
  );
}
