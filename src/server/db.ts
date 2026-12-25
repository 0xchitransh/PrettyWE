import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { dbConfigFromEnv } from "./db-url";

function createClient() {
  const config = dbConfigFromEnv();
  if (!config) throw new Error("DATABASE_URL is not set.");
  return new PrismaClient({ adapter: new PrismaPg(config) });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** One client per process; reused across hot reloads in development. */
export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
