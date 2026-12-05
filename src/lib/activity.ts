import "server-only";
import { db } from "@/db";
import { activityLogs } from "@/db/schema";

type Entry = {
  actor: "user" | "admin" | "system" | "bot";
  action: string;
  userId?: string | null;
  botId?: string | null;
  details?: Record<string, unknown>;
};

/** Writes one activity log row. Logging never breaks the action it records. */
export async function logActivity(e: Entry) {
  try {
    await db.insert(activityLogs).values({
      actor: e.actor,
      action: e.action,
      userId: e.userId ?? null,
      botId: e.botId ?? null,
      details: e.details ?? {},
    });
  } catch (err) {
    console.error("activity log failed", e.action, (err as Error).message);
  }
}
