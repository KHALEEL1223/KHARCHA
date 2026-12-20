import "server-only";
import { cookies } from "next/headers";
import { auth, authConfigured } from "@/auth";

export const DEMO_COOKIE = "kharcha_demo";

export interface Viewer {
  demo: boolean;
  userId: string | null;
  name: string;
  email: string | null;
}

/** Who is looking at the app: a signed-in user, a demo visitor, or nobody. */
export async function getViewer(): Promise<Viewer | null> {
  if (authConfigured) {
    const session = await auth();
    if (session?.user?.id) return { demo: false, userId: session.user.id, name: session.user.name ?? session.user.email?.split("@")[0] ?? "You", email: session.user.email ?? null };
  }
  const jar = await cookies();
  if (jar.get(DEMO_COOKIE)?.value === "1") return { demo: true, userId: null, name: "Aarav (demo)", email: null };
  return null;
}
