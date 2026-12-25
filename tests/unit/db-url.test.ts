import { describe, expect, it } from "vitest";
import { dbConfigFromEnv } from "@/server/db-url";

describe("dbConfigFromEnv", () => {
  it("returns null when nothing is set", () => {
    expect(dbConfigFromEnv({})).toBeNull();
  });
  it("prefers DATABASE_URL over POSTGRES_URL", () => {
    const c = dbConfigFromEnv({ DATABASE_URL: "postgresql://u:p@a:5432/x", POSTGRES_URL: "postgresql://u:p@b:5432/x" });
    expect(c?.connectionString).toContain("@a:");
  });
  it("falls back to POSTGRES_URL", () => {
    expect(dbConfigFromEnv({ POSTGRES_URL: "postgresql://u:p@b:6543/x" })?.connectionString).toContain("@b:6543");
  });
  it("leaves a plain URL untouched, with no ssl override", () => {
    const url = "postgresql://prettywe:pw@127.0.0.1:55432/prettywe";
    expect(dbConfigFromEnv({ DATABASE_URL: url })).toEqual({ connectionString: url });
  });
  it("strips the integration's parameters and keeps the connection encrypted", () => {
    const c = dbConfigFromEnv({ POSTGRES_URL: "postgres://postgres.abc:p%40ss@h.pooler.supabase.com:6543/postgres?sslmode=require&supa=base-pooler.x" });
    expect(c?.connectionString).toBe("postgres://postgres.abc:p%40ss@h.pooler.supabase.com:6543/postgres");
    expect(c?.ssl).toEqual({ rejectUnauthorized: false });
  });
  it("does not enable ssl for sslmode=disable", () => {
    expect(dbConfigFromEnv({ DATABASE_URL: "postgresql://u:p@h:5432/x?sslmode=disable" })?.ssl).toBeUndefined();
  });
});
