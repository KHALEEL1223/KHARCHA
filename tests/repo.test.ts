/** Runs the real data-access layer against an in-memory Postgres (PGlite) with the generated migration. */
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import fs from "fs";
import path from "path";
import * as schema from "@/db/schema";
import { makeRepo } from "@/db/repo-core";
import { demoDataset } from "@/lib/demo/seed";

let repo: ReturnType<typeof makeRepo>;

beforeAll(async () => {
  const client = new PGlite();
  const dir = path.resolve(__dirname, "../drizzle");
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort())
    for (const stmt of fs.readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) await client.exec(stmt);
  await client.exec(`insert into auth_users(id, email) values ('alice', 'a@x.dev'), ('bob', 'b@x.dev')`);
  const db = drizzle(client, { schema, casing: "snake_case" });
  repo = makeRepo(() => db);
});

describe("repository", () => {
  it("round-trips a whole dataset for one user", async () => {
    const d = demoDataset("2026-12-19");
    await repo.replaceAll("alice", d);
    const back = await repo.loadDataset("alice");
    expect(back.transactions).toHaveLength(d.transactions.length);
    expect(back.accounts.map((a) => a.id)).toEqual(d.accounts.map((a) => a.id));
    expect(back.goals[0].contributions.length).toBe(d.goals[0].contributions.length);
    expect(back.settings.currency).toBe("INR");
  });

  it("scopes every read and write to the user", async () => {
    await repo.upsert("bob", "accounts", [{ id: "acc-salary", name: "Bob's bank", type: "bank", color: "#000", icon: "Landmark", openingBalance: 1, sortOrder: 0 }]);
    const alice = await repo.loadDataset("alice");
    const bob = await repo.loadDataset("bob");
    expect(alice.accounts.find((a) => a.id === "acc-salary")?.name).toBe("Salary account");
    expect(bob.accounts).toHaveLength(1);
    await repo.remove("bob", "accounts", ["acc-salary", "acc-savings"]);
    expect((await repo.loadDataset("alice")).accounts.length).toBe(4);
  });

  it("upserts (insert then update) and ignores unknown fields", async () => {
    await repo.upsert("bob", "tags", [{ id: "t1", name: "trip", color: "#111", hacked: true }]);
    await repo.upsert("bob", "tags", [{ id: "t1", name: "trip-2025", color: "#222" }]);
    const tags = (await repo.loadDataset("bob")).tags;
    expect(tags).toEqual([{ id: "t1", name: "trip-2025", color: "#222" }]);
  });

  it("cannot be tricked into writing another user's id via the payload", async () => {
    await repo.upsert("bob", "tags", [{ id: "t2", name: "x", color: "#000", userId: "alice" }]);
    expect((await repo.loadDataset("alice")).tags.some((t) => t.id === "t2")).toBe(false);
  });

  it("reorders in one statement", async () => {
    await repo.reorder("alice", "accounts", ["acc-cash", "acc-upi", "acc-savings", "acc-salary"]);
    expect((await repo.loadDataset("alice")).accounts.map((a) => a.id)).toEqual(["acc-cash", "acc-upi", "acc-savings", "acc-salary"]);
  });
});
