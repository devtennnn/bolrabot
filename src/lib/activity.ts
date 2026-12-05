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

/** Human labels for the action codes shown in the activity tables. */
export const ACTION_LABELS: Record<string, string> = {
  "account.signup": "Created an account",
  "account.login": "Signed in",
  "bot.connect": "Connected a bot",
  "bot.delete": "Deleted a bot",
  "bot.pause": "Paused a bot",
  "bot.resume": "Resumed a bot",
  "bot.webhook": "Re-registered the webhook",
  "bot.webhook_error": "Webhook registration failed",
  "module.install": "Installed a feature",
  "module.uninstall": "Uninstalled a feature",
  "module.enable": "Enabled a feature",
  "module.disable": "Disabled a feature",
  "module.configure": "Updated feature settings",
  "module.error": "A feature failed while handling a message",
  "broadcast.sent": "Sent a broadcast",
  "billing.checkout": "Started a payment",
  "billing.paid": "Payment received",
  "admin.suspend": "Suspended a user",
  "admin.activate": "Re-activated a user",
  "admin.grant": "Granted subscription days",
  "admin.role": "Changed a user's role",
};
