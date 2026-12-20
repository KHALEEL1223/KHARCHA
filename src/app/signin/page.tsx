import { redirect } from "next/navigation";
import { authConfigured, emailEnabled, googleEnabled, signIn } from "@/auth";
import { getViewer } from "@/server/viewer";
import { SignInView } from "./view";

export const metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const viewer = await getViewer();
  if (viewer && !sp.demo) redirect("/dashboard");

  async function google() {
    "use server";
    await signIn("google", { redirectTo: "/dashboard" });
  }
  async function email(formData: FormData) {
    "use server";
    await signIn("resend", { email: String(formData.get("email") ?? ""), redirectTo: "/dashboard" });
  }

  return (
    <SignInView
      auth={{ configured: authConfigured, google: authConfigured && googleEnabled, email: authConfigured && emailEnabled }}
      checkEmail={sp.check === "email"}
      error={sp.error ?? null}
      googleAction={google}
      emailAction={email}
    />
  );
}
