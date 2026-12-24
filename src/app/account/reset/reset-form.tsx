"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
export function ResetForm({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password"));
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string; issues?: { message: string }[] };
      if (res.ok) setDone(true);
      else setError(data.issues?.[0]?.message ?? data.error ?? "Something went wrong.");
    } catch {
      setError("We couldn't reach the server. Please try again.");
    }
    setBusy(false);
  }
  if (!token) return <p className="rounded-card border border-line bg-pearl p-6">This link is missing its code. Please use the link from your email, or <Link href="/account" className="font-semibold text-berry underline">request a new one</Link>.</p>;
  if (done) return <p role="status" className="rounded-card border border-line bg-pearl p-6">Your password has been changed. <Link href="/account" className="font-semibold text-berry underline">Sign in</Link> with the new one.</p>;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-card border border-line bg-pearl p-6">
      <label htmlFor="pw" className="text-sm font-semibold">New password (8 or more characters)</label>
      <input id="pw" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} className="min-h-12 w-full rounded-xl border border-line bg-pearl px-4 text-base outline-none focus:border-berry" />
      {error && <p role="alert" className="text-sm font-semibold text-cherry">{error}</p>}
      <Button type="submit" loading={busy}>Change password</Button>
    </form>
  );
}
