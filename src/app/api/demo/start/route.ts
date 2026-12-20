import { NextResponse } from "next/server";
import { DEMO_COOKIE } from "@/server/viewer";

/** "Try demo": a temporary, browser-only session with sample data. No account, nothing stored on the server. */
export async function POST(req: Request) {
  const res = NextResponse.redirect(new URL("/dashboard", req.url), 303);
  res.cookies.set(DEMO_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24, secure: process.env.NODE_ENV === "production" });
  return res;
}
export const GET = POST;
