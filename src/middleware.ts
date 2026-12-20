import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge gate: app pages need a session cookie (Auth.js) or the demo cookie.
 * This is only the first line of defence. The (app) layout verifies the session on the server,
 * and every server action calls requireUser() before touching the database.
 */
const PUBLIC = ["/signin", "/api/auth", "/api/demo", "/_next", "/icon", "/favicon"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();
  const hasSession = req.cookies.has("authjs.session-token") || req.cookies.has("__Secure-authjs.session-token") || req.cookies.get("kharcha_demo")?.value === "1";
  if (!hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = "/signin";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  if (pathname === "/") return NextResponse.redirect(new URL("/dashboard", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|ico)$).*)"] };
