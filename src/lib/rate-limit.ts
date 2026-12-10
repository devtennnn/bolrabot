import "server-only";
import { and, count, eq, gt, lt } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { authAttempts } from "@/db/schema";

/**
 * The visitor's IP as Vercel reports it (Vercel overwrites x-forwarded-for, so it cannot be forged there).
 * Null when there is no such header, as on a local server: IP limits are then skipped, per-email limits still apply.
 */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip")?.trim() || "";
  return ip ? ip.slice(0, 64) : null;
}

/** How many attempts were recorded under the key within the window. */
export async function attempts(key: string, windowMs: number): Promise<number> {
  const [{ n }] = await db
    .select({ n: count() })
    .from(authAttempts)
    .where(and(eq(authAttempts.key, key), gt(authAttempts.createdAt, new Date(Date.now() - windowMs))));
  return n;
}

export async function recordAttempt(...keys: string[]) {
  if (!keys.length) return;
  await db.insert(authAttempts).values(keys.map((key) => ({ key })));
  // Old rows are no longer counted; clear them out now and then.
  if (Math.random() < 0.05) await db.delete(authAttempts).where(lt(authAttempts.createdAt, new Date(Date.now() - 86_400_000)));
}

export async function clearAttempts(key: string) {
  await db.delete(authAttempts).where(eq(authAttempts.key, key));
}
