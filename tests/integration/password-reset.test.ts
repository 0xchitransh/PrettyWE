import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { db } from "@/server/db";
import { requestPasswordReset, resetPassword } from "@/server/services/password-reset";
import { resetDatabase } from "../support/db";
let userId: string;
beforeEach(async () => {
  await resetDatabase();
  userId = (await db.user.create({ data: { email: "asha@example.com", name: "Asha", passwordHash: await hashPassword("old password 1") } })).id;
  await db.session.create({ data: { tokenHash: "t1", userId, expiresAt: new Date(Date.now() + 1e6) } });
});
/** Captures the token from the logged dev link, since no email provider is configured in tests. */
async function requestAndCaptureToken(email = "asha@example.com") {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  await requestPasswordReset(email, "https://shop.test");
  const line = warn.mock.calls.map((c) => String(c[0])).find((l) => l.includes("DEV ONLY reset link"));
  warn.mockRestore();
  return line?.match(/token=([\w-]+)/)?.[1];
}
describe("password reset", () => {
  it("changes the password once and signs the user out everywhere", async () => {
    const token = await requestAndCaptureToken();
    expect(token).toBeTruthy();
    expect(await resetPassword(token!, "new password 2")).toBe(true);
    const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(await verifyPassword("new password 2", u.passwordHash)).toBe(true);
    expect(await db.session.count({ where: { userId } })).toBe(0);
    expect(await resetPassword(token!, "another one 3")).toBe(false);
  });
  it("only one of two simultaneous uses succeeds", async () => {
    const token = (await requestAndCaptureToken())!;
    const r = await Promise.all([resetPassword(token, "password aaaa"), resetPassword(token, "password bbbb")]);
    expect(r.filter(Boolean)).toHaveLength(1);
  });
  it("rejects expired and unknown tokens, and stores only a hash", async () => {
    const token = (await requestAndCaptureToken())!;
    expect((await db.passwordReset.findFirstOrThrow()).tokenHash).not.toContain(token);
    await db.passwordReset.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await resetPassword(token, "new password 2")).toBe(false);
    expect(await resetPassword("x".repeat(43), "new password 2")).toBe(false);
  });
  it("does nothing for unknown emails and a new request invalidates the old link", async () => {
    expect(await requestAndCaptureToken("nobody@example.com")).toBeUndefined();
    const first = (await requestAndCaptureToken())!;
    const second = (await requestAndCaptureToken())!;
    expect(await resetPassword(first, "new password 2")).toBe(false);
    expect(await resetPassword(second, "new password 2")).toBe(true);
  });
});
