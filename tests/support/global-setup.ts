import { execSync } from "node:child_process";

const DEFAULT_URL = "postgresql://prettywe:prettywe_local_only@127.0.0.1:55433/prettywe_test";

/** Applies migrations to the throwaway test database (docker compose service `db-test`). */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? DEFAULT_URL;
  if (!/_test\b|localhost|127\.0\.0\.1/.test(url)) throw new Error(`Refusing to run integration tests against ${url}`);
  execSync("npx prisma migrate reset --force", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url, PRISMA_SKIP_SEED: "1" } });
}
