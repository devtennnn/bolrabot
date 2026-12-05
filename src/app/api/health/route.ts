import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** Setup check: reports which required settings are missing and whether the database answers. Never returns values. */
export async function GET() {
  const need = ["DATABASE_URL", "APP_URL", "AUTH_SECRET", "ENCRYPTION_KEY"] as const;
  const env = Object.fromEntries(
    need.map((k) => {
      const v = process.env[k] ?? "";
      const ok = k === "AUTH_SECRET" || k === "ENCRYPTION_KEY" ? v.length >= 32 : v.length > 0;
      return [k, ok ? "ok" : "missing or too short"];
    }),
  );
  const url = process.env.DATABASE_URL ?? "";
  let host = "";
  try {
    const u = new URL(url);
    host = `${u.hostname}:${u.port || "5432"}`;
  } catch {
    host = url ? "invalid URL (percent-encode special characters in the password)" : "";
  }

  let database: string;
  const started = Date.now();
  try {
    const { db } = await import("@/db");
    await Promise.race([
      db.execute(sql`select 1 from users limit 1`),
      new Promise((_, no) => setTimeout(() => no(new Error("no answer within 12 seconds")), 12000)),
    ]);
    database = `ok (${Date.now() - started} ms)`;
  } catch (e) {
    const err = e as Error & { code?: string; cause?: { code?: string; message?: string } };
    database = `error: ${err.cause?.code ?? err.code ?? ""} ${err.cause?.message ?? err.message}`.trim();
  }

  const ok = Object.values(env).every((v) => v === "ok") && database.startsWith("ok");
  return Response.json({ ok, env, databaseHost: host, database }, { status: ok ? 200 : 500 });
}
