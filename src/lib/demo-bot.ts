import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings, bots, users } from "@/db/schema";

const KEY = "demo_bot";

export type DemoBot = { id: string; username: string; name: string };

/**
 * The bot shown on the home page for visitors to try in Telegram. Chosen by an admin from their own bots.
 * Null when none is set, or when that bot is no longer connected and running, or no longer belongs to an admin.
 */
export async function getDemoBot(): Promise<DemoBot | null> {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, KEY)).limit(1);
  const id = (row?.value as { botId?: unknown } | undefined)?.botId;
  if (typeof id !== "string") return null;
  const [b] = await db
    .select({ id: bots.id, username: bots.username, name: bots.name })
    .from(bots)
    .innerJoin(users, eq(users.id, bots.userId))
    .where(and(eq(bots.id, id), eq(bots.status, "active"), eq(users.role, "admin"), eq(users.status, "active")))
    .limit(1);
  return b ?? null;
}

export async function setDemoBot(botId: string | null) {
  if (!botId) {
    await db.delete(appSettings).where(eq(appSettings.key, KEY));
    return;
  }
  await db
    .insert(appSettings)
    .values({ key: KEY, value: { botId } })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: { botId }, updatedAt: new Date() } });
}
