/**
 * Creates (or promotes) an owner/admin account:
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long passphrase' ADMIN_NAME='Your Name' npm run admin:create
 * The password comes from the environment so it doesn't land in shell history via arguments or in logs.
 */
import "dotenv/config";
import { z } from "zod";
import { hashPassword } from "../../src/server/auth/password";
import { scriptClient } from "./client";

const input = z.object({
  ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
  ADMIN_PASSWORD: z.string().min(12, "Use at least 12 characters for an admin password."),
  ADMIN_NAME: z.string().trim().min(2).default("Owner"),
});

async function main() {
  const parsed = input.safeParse(process.env);
  if (!parsed.success) {
    console.error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n"));
    process.exit(1);
  }
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: name } = parsed.data;
  const db = scriptClient();
  try {
    const passwordHash = await hashPassword(password);
    const user = await db.user.upsert({ where: { email }, create: { email, name, passwordHash, role: "ADMIN" }, update: { passwordHash, role: "ADMIN" } });
    await db.session.deleteMany({ where: { userId: user.id } });
    console.log(`Admin ready: ${user.email}`);
  } finally {
    await db.$disconnect();
  }
}
void main();
