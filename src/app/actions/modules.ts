"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { botChats, botModules, bots } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { ensureMenu } from "@/lib/commands";
import { hasActivePlan, requireUser } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { tg, TelegramError } from "@/lib/telegram";
import { allowsModule, planOf } from "@/lib/plans";
import { getManifest } from "@/modules/manifests";
import { sanitizeConfig } from "@/modules/types";
import { getT } from "@/i18n/server";

async function ownBot(userId: string, botId: string) {
  const [bot] = await db.select().from(bots).where(and(eq(bots.id, botId), eq(bots.userId, userId))).limit(1);
  if (!bot) throw new Error("Bot not found");
  return bot;
}

const refresh = (botId: string) => {
  revalidatePath(`/dashboard/bots/${botId}`, "layout");
  revalidatePath("/dashboard/marketplace");
};

export async function installModule(botId: string, moduleId: string) {
  const user = await requireUser();
  const bot = await ownBot(user.id, botId);
  const { locale } = await getT();
  const m = getManifest(moduleId, locale); // example texts in the user's language
  if (!m) throw new Error("Unknown feature");
  if (!allowsModule(planOf(user), moduleId)) return; // the page offers an upgrade instead
  await db.insert(botModules).values({ botId, moduleId, config: m.defaults }).onConflictDoNothing();
  await ensureMenu(bot);
  await logActivity({ actor: "user", action: "module.install", userId: user.id, botId, details: { module: moduleId } });
  refresh(botId);
}

export async function uninstallModule(botId: string, moduleId: string) {
  const user = await requireUser();
  const bot = await ownBot(user.id, botId);
  await db.delete(botModules).where(and(eq(botModules.botId, botId), eq(botModules.moduleId, moduleId)));
  await ensureMenu(bot);
  await logActivity({ actor: "user", action: "module.uninstall", userId: user.id, botId, details: { module: moduleId } });
  refresh(botId);
}

export async function setModuleEnabled(botId: string, moduleId: string, enabled: boolean) {
  const user = await requireUser();
  await ownBot(user.id, botId);
  if (enabled && !allowsModule(planOf(user), moduleId)) return;
  await db
    .update(botModules)
    .set({ enabled, updatedAt: new Date() })
    .where(and(eq(botModules.botId, botId), eq(botModules.moduleId, moduleId)));
  await ensureMenu(await ownBot(user.id, botId));
  await logActivity({ actor: "user", action: enabled ? "module.enable" : "module.disable", userId: user.id, botId, details: { module: moduleId } });
  refresh(botId);
}

export async function saveModuleConfig(botId: string, moduleId: string, json: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  await ownBot(user.id, botId);
  const { t } = await getT();
  const m = getManifest(moduleId);
  if (!m) return { ok: false, error: t.form.errors.unknown };
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: t.form.errors.invalid };
  }
  const config = sanitizeConfig(m.fields, raw);
  const up = await db
    .update(botModules)
    .set({ config, updatedAt: new Date() })
    .where(and(eq(botModules.botId, botId), eq(botModules.moduleId, moduleId)))
    .returning({ id: botModules.id });
  if (!up.length) return { ok: false, error: t.form.errors.installFirst };
  await ensureMenu(await ownBot(user.id, botId));
  await logActivity({ actor: "user", action: "module.configure", userId: user.id, botId, details: { module: moduleId } });
  refresh(botId);
  return { ok: true };
}

/** Sends one message to every private chat of the bot. Chats that blocked the bot are marked and skipped next time. */
export async function sendBroadcast(botId: string, text: string): Promise<{ ok: boolean; sent?: number; failed?: number; error?: string }> {
  const user = await requireUser();
  const E = (await getT()).t.broadcast.errors;
  if (!hasActivePlan(user)) return { ok: false, error: E.expired };
  if (!allowsModule(planOf(user), "broadcast")) return { ok: false, error: E.upgrade };
  const bot = await ownBot(user.id, botId);
  const [mod] = await db
    .select()
    .from(botModules)
    .where(and(eq(botModules.botId, botId), eq(botModules.moduleId, "broadcast"), eq(botModules.enabled, true)))
    .limit(1);
  if (!mod) return { ok: false, error: E.enable };
  const body = text.trim().slice(0, 3500);
  if (!body) return { ok: false, error: E.empty };
  const footer = String(mod.config.footer ?? "").trim();
  const message = footer ? `${body}\n\n${footer}` : body;

  const chats = await db
    .select({ id: botChats.id, chatId: botChats.chatId })
    .from(botChats)
    .where(and(eq(botChats.botId, botId), eq(botChats.type, "private"), eq(botChats.blocked, false)))
    .limit(1000);
  const token = decrypt(bot.tokenEnc);
  let sent = 0, failed = 0;
  for (const c of chats) {
    try {
      await tg(token, "sendMessage", { chat_id: c.chatId, text: message });
      sent++;
    } catch (e) {
      failed++;
      if (e instanceof TelegramError && e.code === 403) await db.update(botChats).set({ blocked: true }).where(eq(botChats.id, c.id));
    }
    await new Promise((r) => setTimeout(r, 40)); // stay under Telegram's ~30 messages/second limit
  }
  await logActivity({ actor: "user", action: "broadcast.sent", userId: user.id, botId, details: { sent, failed } });
  revalidatePath(`/dashboard/bots/${botId}`, "layout");
  return { ok: true, sent, failed };
}

/** Stops sending the bot's notifications (new leads) to the owner's Telegram chat. */
export async function disconnectNotify(botId: string) {
  const user = await requireUser();
  await ownBot(user.id, botId);
  await db.update(bots).set({ notifyChatId: null }).where(eq(bots.id, botId));
  await logActivity({ actor: "user", action: "bot.notify_disconnected", userId: user.id, botId });
  refresh(botId);
}
