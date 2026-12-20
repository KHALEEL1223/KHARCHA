import { NextResponse } from "next/server";
import { DEMO_COOKIE } from "@/server/viewer";

export async function GET(req: Request) {
  const res = NextResponse.redirect(new URL("/signin?demo=ended", req.url), 303);
  res.cookies.delete(DEMO_COOKIE);
  return res;
}
