/**
 * Turns the environment's database settings into a pg connection config.
 *
 * - `DATABASE_URL` wins. If it is missing, `POSTGRES_URL` is used, which is the
 *   name the Supabase and Vercel integrations create.
 * - Those integrations add `sslmode=require` and `supa=...` to the URL. Node's pg
 *   driver reads `sslmode=require` as "verify the server certificate", and
 *   Supabase's pooler certificate is not in Node's trust store, so the connection
 *   would fail. We strip both parameters and keep the connection encrypted
 *   without verifying the certificate.
 *   TODO: pin Supabase's CA certificate and turn verification back on.
 * - URLs without `sslmode` are passed through unchanged (local development).
 */
export interface DbConfig {
  connectionString: string;
  ssl?: { rejectUnauthorized: false };
}

export function dbConfigFromEnv(env: Record<string, string | undefined> = process.env): DbConfig | null {
  const raw = env.DATABASE_URL || env.POSTGRES_URL;
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { connectionString: raw };
  }
  const sslmode = url.searchParams.get("sslmode");
  if (sslmode === null && !url.searchParams.has("supa")) return { connectionString: raw };
  url.searchParams.delete("sslmode");
  url.searchParams.delete("supa");
  const encrypted = sslmode !== null && sslmode !== "disable";
  return { connectionString: url.toString(), ...(encrypted ? { ssl: { rejectUnauthorized: false as const } } : {}) };
}
