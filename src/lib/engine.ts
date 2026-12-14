import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { botChats, botModules, bots, users, type Bot } from "@/db/schema";
import { HANDLERS, ownerReply } from "@/modules/handlers";
import { ensureMenu } from "./commands";
import { getManifest } from "@/modules/manifests";
import type { Config } from "@/modules/types";
import { logActivity } from "./activity";
import { decrypt, randomToken } from "./crypto";
import { getDemoBot } from "./demo-bot";
import { isOwnerStartPayload } from "./leads";
import { config } from "./config";
import { allowsModule, planOf, PLANS } from "./plans";
import { tg, TelegramError, type TgChat, type TgUpdate } from "./telegram";

export const ALLOWED_UPDATES = ["message", "edited_message", "callback_query", "my_chat_member"];

export const webhookUrl = (botId: string) => `${config.appUrl()}/api/telegram/${botId}`;

/** Registers (or re-registers) the bot's webhook with a fresh secret token. Records the outcome on the bot row. */
export async function registerWebhook(bot: Bot): Promise<{ ok: true } | { ok: false; error: string }> {
  const secret = randomToken(32);
  try {
    await tg(decrypt(bot.tokenEnc), "setWebhook", {
      url: webhookUrl(bot.id),
      secret_token: secret,
      allowed_updates: ALLOWED_UPDATES,
      drop_pending_updates: true,
    });
    await db.update(bots).set({ webhookSecret: secret, status: "active", lastError: null }).where(eq(bots.id, bot.id));
    return { ok: true };
  } catch (e) {
    const error = e instanceof TelegramError ? e.description : (e as Error).message;
    await db.update(bots).set({ status: "error", lastError: error }).where(eq(bots.id, bot.id));
    return { ok: false, error };
  }
}

async function rememberChat(botId: string, chat: TgChat, blocked = false) {
  const title = chat.title ?? [chat.first_name, chat.last_name].filter(Boolean).join(" ");
  await db
    .insert(botChats)
    .values({ botId, chatId: chat.id, type: chat.type, title, username: chat.username ?? null, blocked })
    .onConflictDoUpdate({
      target: [botChats.botId, botChats.chatId],
      set: { title, username: chat.username ?? null, lastSeen: new Date(), blocked },
    });
}

/**
 * Runs one Telegram update through the bot's enabled features, in priority order, until one handles it.
 * Never throws: a failing feature is logged and the next one still runs.
 */
export async function processUpdate(bot: Bot, update: TgUpdate): Promise<void> {
  const [owner] = await db.select().from(users).where(eq(users.id, bot.userId)).limit(1);
  // The home page demo bot (an admin's bot, chosen in the admin panel) runs without a plan, with every feature.
  const isDemo = !!owner && owner.role === "admin" && (await getDemoBot())?.id === bot.id;
  const active = !!owner && owner.status === "active" && (isDemo || (!!owner.planUntil && owner.planUntil.getTime() > Date.now()));

  await db
    .update(bots)
    .set({ updatesCount: sql`${bots.updatesCount} + 1`, lastUpdateAt: new Date() })
    .where(eq(bots.id, bot.id));

  // Audience tracking: who has talked to the bot, and who blocked it.
  const chat = update.message?.chat ?? update.callback_query?.message?.chat ?? update.my_chat_member?.chat;
  if (chat) {
    const blocked = update.my_chat_member?.new_chat_member.status === "kicked";
    await rememberChat(bot.id, chat, blocked).catch((e) => console.error("rememberChat", e.message));
  }

  const token = decrypt(bot.tokenEnc);
  const api = <T,>(method: string, params?: Record<string, unknown>) => tg<T>(token, method, params);

  // The owner tapped "Connect my Telegram" in the dashboard: this chat now receives the bot's notifications.
  const m = update.message;
  const payload = m?.chat.type === "private" && /^\/start(@\w+)?\s+own_/.test(m.text ?? "") ? (m.text ?? "").trim().split(/\s+/)[1] : "";
  if (m && payload && isOwnerStartPayload(bot.id, payload)) {
    await db.update(bots).set({ notifyChatId: m.chat.id }).where(eq(bots.id, bot.id));
    await logActivity({ actor: "user", action: "bot.notify_connected", userId: bot.userId, botId: bot.id });
    await api("sendMessage", {
      chat_id: m.chat.id,
      text:
        "✅ Connected! New leads and customer messages from this bot will arrive in this chat. Reply to a customer's message to answer them.\n\n" +
        "✅ បានភ្ជាប់! ទិន្នន័យថ្មី និងសាររបស់អតិថិជន នឹងផ្ញើមក chat នេះ។ ចុច Reply លើសាររបស់អតិថិជន ដើម្បីឆ្លើយតប។",
    }).catch(() => {});
    return;
  }

  if (!active || bot.status === "paused") return;

  // The plan decides how many bots answer (the oldest ones) and which features run.
  const plan = isDemo ? "business" : planOf(owner!);
  const allowedBots = await db.select({ id: bots.id }).from(bots).where(eq(bots.userId, bot.userId)).orderBy(asc(bots.createdAt), asc(bots.id)).limit(PLANS[plan].bots);
  if (!allowedBots.some((b) => b.id === bot.id)) return;

  const rows = (
    await db
      .select()
      .from(botModules)
      .where(and(eq(botModules.botId, bot.id), eq(botModules.enabled, true)))
  ).filter((r) => allowsModule(plan, r.moduleId));
  const enabled = new Map<string, Config>(rows.map((r) => [r.moduleId, r.config]));
  const ordered = rows
    .map((r) => ({ row: r, manifest: getManifest(r.moduleId) }))
    .filter((x) => x.manifest)
    .sort((a, b) => a.manifest!.priority - b.manifest!.priority);

  // Bots connected before a feature changed its commands get their Telegram menu and description updated here.
  await ensureMenu(bot, rows);

  const notifyBot = { id: bot.id, notifyChatId: bot.notifyChatId };
  // Live Chat: the owner's reply to a forwarded message goes back to that customer before any feature sees it.
  if (enabled.has("live_chat")) {
    try {
      if (await ownerReply({ update, api, bot: notifyBot })) return;
    } catch (e) {
      console.error("owner reply failed", bot.id, (e as Error).message);
    }
  }

  for (const { row } of ordered) {
    const handler = HANDLERS[row.moduleId];
    if (!handler) continue;
    try {
      if (await handler({ update, config: row.config, api, enabled, bot: notifyBot })) return;
    } catch (e) {
      // The user blocked the bot (or kicked it from a group): remember it, it is not a feature failure.
      if (e instanceof TelegramError && e.code === 403 && chat) {
        await rememberChat(bot.id, chat, true).catch(() => {});
        return;
      }
      const error = e instanceof TelegramError ? e.message : (e as Error).message;
      console.error("module failed", bot.id, row.moduleId, error);
      await logActivity({ actor: "bot", action: "module.error", userId: bot.userId, botId: bot.id, details: { module: row.moduleId, error } });
    }
  }

  // Nobody handled a button tap: stop the spinner on the user's button.
  if (update.callback_query) await api("answerCallbackQuery", { callback_query_id: update.callback_query.id }).catch(() => {});
}
