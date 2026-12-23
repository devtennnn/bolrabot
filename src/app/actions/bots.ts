"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { botModules, bots } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { encrypt, decrypt, randomToken } from "@/lib/crypto";
import { ensureMenu } from "@/lib/commands";
import { registerWebhook } from "@/lib/engine";
import { planOf, PLANS } from "@/lib/plans";
import { tg, TelegramError, TOKEN_RE, type TgUser } from "@/lib/telegram";
import { getManifest } from "@/modules/manifests";
import type { FormState } from "./auth";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import { deleteBotFiles } from "@/lib/image-store";

async function ownBot(userId: string, botId: string) {
  const [bot] = await db.select().from(bots).where(and(eq(bots.id, botId), eq(bots.userId, userId))).limit(1);
  if (!bot) throw new Error("Bot not found");
  return bot;
}

export async function connectBot(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const { t, locale } = await getT();
  const E = t.connect.errors;
  const token = String(form.get("token") ?? "").trim();
  if (!TOKEN_RE.test(token)) return { error: E.format };

  const mine = await db.select({ id: bots.id }).from(bots).where(eq(bots.userId, user.id));
  const max = PLANS[planOf(user)].bots;
  if (mine.length >= max) return { error: f(E.max, { n: max }) };

  let me: TgUser;
  try {
    me = await tg<TgUser>(token, "getMe");
  } catch (e) {
    if (e instanceof TelegramError && (e.code === 401 || e.code === 404)) return { error: E.rejected };
    return { error: E.unreachable };
  }

  const [taken] = await db.select({ id: bots.id, userId: bots.userId }).from(bots).where(eq(bots.tgBotId, me.id)).limit(1);
  if (taken) return { error: taken.userId === user.id ? E.mine : E.other };

  const [bot] = await db
    .insert(bots)
    .values({
      userId: user.id, tgBotId: me.id, username: me.username ?? String(me.id), name: me.first_name,
      tokenEnc: encrypt(token), webhookSecret: randomToken(32),
    })
    .returning();

  // Every new bot starts with a welcome message and a menu (in the user's language), so it does something useful right away.
  for (const id of ["welcome", "inline_menu"]) {
    const m = getManifest(id, locale)!;
    await db.insert(botModules).values({ botId: bot.id, moduleId: id, config: m.defaults });
  }

  const wh = await registerWebhook(bot);
  if (wh.ok) await ensureMenu(bot, undefined, true);
  await logActivity({ actor: "user", action: "bot.connect", userId: user.id, botId: bot.id, details: { username: bot.username } });
  if (!wh.ok) await logActivity({ actor: "system", action: "bot.webhook_error", userId: user.id, botId: bot.id, details: { error: wh.error } });
  revalidatePath("/dashboard");
  redirect(`/dashboard/bots/${bot.id}?connected=1`);
}

/**
 * Saves a new token for an existing bot: after the owner revoked it in @BotFather, or when the stored one
 * can no longer be read (a new ENCRYPTION_KEY). The token must belong to the same Telegram bot.
 */
export async function replaceToken(botId: string, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const { t } = await getT();
  const E = t.connect.errors;
  const token = String(form.get("token") ?? "").trim();
  if (!TOKEN_RE.test(token)) return { error: E.format };
  const [bot] = await db.select().from(bots).where(and(eq(bots.id, botId), eq(bots.userId, user.id))).limit(1);
  if (!bot) return { error: E.rejected };

  let me: TgUser;
  try {
    me = await tg<TgUser>(token, "getMe");
  } catch (e) {
    if (e instanceof TelegramError && (e.code === 401 || e.code === 404)) return { error: E.rejected };
    return { error: E.unreachable };
  }
  if (me.id !== bot.tgBotId) return { error: f(t.bot.tokenOtherBot, { u: bot.username }) };

  const [updated] = await db
    .update(bots)
    .set({ tokenEnc: encrypt(token), username: me.username ?? bot.username, name: me.first_name })
    .where(eq(bots.id, bot.id))
    .returning();
  const wh = await registerWebhook(updated);
  if (wh.ok) await ensureMenu(updated, undefined, true);
  await logActivity({ actor: "user", action: "bot.token_replaced", userId: user.id, botId: bot.id, details: { username: updated.username } });
  revalidatePath(`/dashboard/bots/${bot.id}`);
  return wh.ok ? { ok: t.bot.tokenSaved } : { error: wh.error };
}

export async function retryWebhook(botId: string) {
  const user = await requireUser();
  const bot = await ownBot(user.id, botId);
  const wh = await registerWebhook(bot);
  await logActivity({ actor: "user", action: wh.ok ? "bot.webhook" : "bot.webhook_error", userId: user.id, botId, details: wh.ok ? {} : { error: wh.error } });
  revalidatePath(`/dashboard/bots/${botId}`);
}

export async function setBotPaused(botId: string, paused: boolean) {
  const user = await requireUser();
  const bot = await ownBot(user.id, botId);
  if (bot.status === "error" && !paused) return retryWebhook(botId);
  await db.update(bots).set({ status: paused ? "paused" : "active" }).where(eq(bots.id, botId));
  await logActivity({ actor: "user", action: paused ? "bot.pause" : "bot.resume", userId: user.id, botId });
  revalidatePath(`/dashboard/bots/${botId}`);
  revalidatePath("/dashboard");
}

export async function deleteBot(botId: string) {
  const user = await requireUser();
  const bot = await ownBot(user.id, botId);
  // Best effort: stop Telegram from calling us. The bot is removed either way.
  await Promise.resolve().then(() => tg(decrypt(bot.tokenEnc), "deleteWebhook")).catch(() => {});
  await logActivity({ actor: "user", action: "bot.delete", userId: user.id, details: { username: bot.username } });
  await deleteBotFiles(botId).catch(() => {});
  await db.delete(bots).where(eq(bots.id, botId));
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
