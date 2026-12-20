import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { DrizzleAdapter } from "@auth/drizzle-adapter";

/**
 * Auth.js (NextAuth v5). Google sign-in + passwordless email links (via Resend).
 * If AUTH_SECRET or DATABASE_URL are missing, auth is switched off and the app runs in demo mode only.
 */
export const authConfigured = !!(process.env.AUTH_SECRET && process.env.DATABASE_URL);
export const googleEnabled = !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
export const emailEnabled = !!process.env.AUTH_RESEND_KEY;

function config(): NextAuthConfig {
  // imported lazily so demo-only installs never touch the database driver
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { db } = require("./db") as typeof import("./db");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const s = require("./db/schema") as typeof import("./db/schema");
  return {
    adapter: DrizzleAdapter(db(), { usersTable: s.users, accountsTable: s.authAccounts, sessionsTable: s.sessions, verificationTokensTable: s.verificationTokens }),
    session: { strategy: "jwt" },
    providers: [
      ...(googleEnabled ? [Google] : []),
      ...(emailEnabled ? [Resend({ from: process.env.AUTH_EMAIL_FROM ?? "Kharcha <onboarding@resend.dev>" })] : []),
    ],
    pages: { signIn: "/signin", verifyRequest: "/signin?check=email", error: "/signin" },
    callbacks: {
      jwt({ token, user }) {
        if (user?.id) token.sub = user.id;
        return token;
      },
      session({ session, token }) {
        if (token.sub && session.user) session.user.id = token.sub;
        return session;
      },
    },
    trustHost: true,
  };
}

const disabled = {
  handlers: {
    GET: () => new Response("Auth is not configured", { status: 404 }),
    POST: () => new Response("Auth is not configured", { status: 404 }),
  },
  auth: async () => null,
  signIn: async () => {
    throw new Error("Auth is not configured");
  },
  signOut: async () => {},
};

const real = authConfigured ? NextAuth(config) : null;

export const handlers = real?.handlers ?? disabled.handlers;
export const auth = (real?.auth ?? disabled.auth) as () => Promise<{ user?: { id?: string; name?: string | null; email?: string | null } } | null>;
export const signIn = real?.signIn ?? disabled.signIn;
export const signOut = real?.signOut ?? disabled.signOut;
