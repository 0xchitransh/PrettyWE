import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { dbConfigFromEnv } from "../../src/server/db-url";

/** Prisma client for CLI scripts (seed, maintenance). App code uses src/server/db.ts. */
export function scriptClient(url = process.env.DATABASE_URL) {
  const config = dbConfigFromEnv({ DATABASE_URL: url });
  if (!config) throw new Error("DATABASE_URL is not set.");
  return new PrismaClient({ adapter: new PrismaPg(config) });
}
