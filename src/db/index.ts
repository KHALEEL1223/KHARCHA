import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export const dbConfigured = !!process.env.DATABASE_URL;

let _db: ReturnType<typeof make> | null = null;
function make() {
  return drizzle(neon(process.env.DATABASE_URL!), { schema, casing: "snake_case" });
}
/** Lazily created so the app still runs (in demo mode) when DATABASE_URL is not set. */
export function db() {
  if (!dbConfigured) throw new Error("DATABASE_URL is not set");
  return (_db ??= make());
}
export type DB = ReturnType<typeof make>;
