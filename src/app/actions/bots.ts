"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { botModules, bots } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { encrypt, decrypt, randomToken } from "@/lib/crypto";
import { registerWebhook } from "@/lib/engine";
import { tg, TelegramError, TOKEN_RE, type TgUser } from "@/lib/telegram";
import { getManifest } from "@/modules/manifests";
import type { FormState } from "./auth";

const MAX_BOTS = 5;

async function ownBot(userId: string, botId: string) {
  const [bot] = await db.select().from(bots).where(and(eq(bots.id, botId), eq(bots.userId, userId))).limit(1);
  if (!bot) throw new Error("Bot not found");
  return bot;
}

export async function connectBot(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const token = String(form.get("token") ?? "").trim();
  if (!TOKEN_RE.test(token)) return { error: "That doesn't look like a bot token. It should look like 123456789:AAH…" };

  const mine = await db.select({ id: bots.id }).from(bots).where(eq(bots.userId, user.id));
  if (mine.length >= MAX_BOTS) return { error: `You can connect up to ${MAX_BOTS} bots.` };

  let me: TgUser;
  try {
    me = await tg<TgUser>(token, "getMe");
  } catch (e) {
    if (e instanceof TelegramError && (e.code === 401 || e.code === 404)) return { error: "Telegram rejected this token. Copy it again from @BotFather." };
    return { error: "Could not reach Telegram. Please try again in a moment." };
  }

  const [taken] = await db.select({ id: bots.id, userId: bots.userId }).from(bots).where(eq(bots.tgBotId, me.id)).limit(1);
  if (taken) return { error: taken.userId === user.id ? "This bot is already connected." : "This bot is already connected to another account." };

  const [bot] = await db
    .insert(bots)
    .values({
      userId: user.id, tgBotId: me.id, username: me.username ?? String(me.id), name: me.first_name,
      tokenEnc: encrypt(token), webhookSecret: randomToken(32),
    })
    .returning();

  // Every new bot starts with a welcome message and a menu, so it does something useful right away.
  for (const id of ["welcome", "inline_menu"]) {
    const m = getManifest(id)!;
    await db.insert(botModules).values({ botId: bot.id, moduleId: id, config: m.defaults });
  }

  const wh = await registerWebhook(bot);
  await logActivity({ actor: "user", action: "bot.connect", userId: user.id, botId: bot.id, details: { username: bot.username } });
  if (!wh.ok) await logActivity({ actor: "system", action: "bot.webhook_error", userId: user.id, botId: bot.id, details: { error: wh.error } });
  revalidatePath("/dashboard");
  redirect(`/dashboard/bots/${bot.id}?connected=1`);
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
  await tg(decrypt(bot.tokenEnc), "deleteWebhook").catch(() => {});
  await logActivity({ actor: "user", action: "bot.delete", userId: user.id, details: { username: bot.username } });
  await db.delete(bots).where(eq(bots.id, botId));
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
