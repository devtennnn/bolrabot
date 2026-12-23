"use server";
import { and, count, eq, gt, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { bots, loginRequests, users } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { getCurrentUser, requireAdmin, requireUser, startSession } from "@/lib/auth";
import { config } from "@/lib/config";
import { decrypt, encrypt, randomToken, safeEqual } from "@/lib/crypto";
import { deviceLabel, getLoginBot, LOGIN_TTL_MS, loginWebhookUrl, setLoginBot, sha256 } from "@/lib/tg-login";
import { tg, TelegramError, TOKEN_RE } from "@/lib/telegram";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";

const COOKIE = "bolra_tgl";

export type StartResult = { url: string } | { error: string };
export type PollResult = { status: "pending" | "expired" | "denied" | "taken" | "suspended" | "linked" } | { status: "ok"; to: string };

/**
 * Starts a Telegram sign-in (or, with mode "link", links Telegram to the signed-in account). Returns the t.me link
 * that opens the sign-in bot. The browser is bound to the request by a secret in an httpOnly cookie, so only the
 * browser that started it can use the approval.
 */
export async function startTelegramLogin(mode: "login" | "link"): Promise<StartResult> {
  const { t, locale } = await getT();
  const bot = await getLoginBot();
  if (!bot) return { error: t.tgLogin.unavailable };
  const user = mode === "link" ? await requireUser() : null;

  const token = randomToken(24);
  const browser = randomToken(24);
  // Old requests are only useful for a few minutes; clear them out now and then.
  await db.delete(loginRequests).where(lt(loginRequests.expiresAt, new Date(Date.now() - 86_400_000)));
  const [r] = await db
    .insert(loginRequests)
    .values({
      tokenHash: sha256(token),
      browserHash: sha256(browser),
      userId: user?.id ?? null,
      locale,
      device: deviceLabel((await headers()).get("user-agent") ?? ""),
      expiresAt: new Date(Date.now() + LOGIN_TTL_MS),
    })
    .returning({ id: loginRequests.id });
  (await cookies()).set(COOKIE, `${r.id}.${browser}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: LOGIN_TTL_MS / 1000,
  });
  return { url: `https://t.me/${bot.username}?start=login_${token}` };
}

/** Called by the waiting page every few seconds. Once the request is approved in Telegram, signs in (or links). */
export async function pollTelegramLogin(): Promise<PollResult> {
  const jar = await cookies();
  const [id, browser] = (jar.get(COOKIE)?.value ?? "").split(".");
  if (!id || !browser || !/^[0-9a-f-]{36}$/.test(id)) return { status: "expired" };
  const [r] = await db.select().from(loginRequests).where(eq(loginRequests.id, id)).limit(1);
  if (!r || !safeEqual(sha256(browser), r.browserHash)) return { status: "expired" };
  if (r.status === "denied") return { status: "denied" };
  if (r.expiresAt.getTime() < Date.now() || r.status === "used") return { status: "expired" };
  if (r.status === "pending") return { status: "pending" };

  // Approved: use it exactly once.
  const [used] = await db
    .update(loginRequests)
    .set({ status: "used" })
    .where(and(eq(loginRequests.id, r.id), eq(loginRequests.status, "approved"), gt(loginRequests.expiresAt, new Date())))
    .returning();
  if (!used?.telegramId) return { status: "expired" };
  jar.delete(COOKIE);
  const tgId = used.telegramId;
  const [owner] = await db.select().from(users).where(eq(users.telegramId, tgId)).limit(1);

  if (used.userId) {
    const me = await getCurrentUser();
    if (!me || me.id !== used.userId) return { status: "expired" };
    if (owner && owner.id !== me.id) return { status: "taken" };
    await db.update(users).set({ telegramId: tgId, telegramUsername: used.telegramUsername }).where(eq(users.id, me.id));
    if (!owner) await logActivity({ actor: "user", action: "account.telegram_linked", userId: me.id, details: used.telegramUsername ? { username: used.telegramUsername } : {} });
    revalidatePath("/dashboard", "layout");
    return { status: "linked" };
  }

  let u = owner;
  if (u) {
    if (u.status !== "active") return { status: "suspended" };
    await db.update(users).set({ lastLoginAt: new Date(), telegramUsername: used.telegramUsername }).where(eq(users.id, u.id));
    await logActivity({ actor: "user", action: "account.login", userId: u.id, details: { via: "telegram" } });
  } else {
    const [{ n }] = await db.select({ n: count() }).from(users);
    const trial = config.trialDays();
    [u] = await db
      .insert(users)
      .values({
        name: used.telegramName || used.telegramUsername || "Telegram",
        telegramId: tgId,
        telegramUsername: used.telegramUsername,
        role: n === 0 ? "admin" : "user",
        planUntil: trial > 0 ? new Date(Date.now() + trial * 86_400_000) : null,
        lastLoginAt: new Date(),
      })
      .returning();
    await logActivity({ actor: "user", action: "account.signup", userId: u.id, details: { trialDays: trial, via: "telegram" } });
  }
  await startSession(u.id);
  return { status: "ok", to: "/dashboard" };
}

/** Unlinks Telegram. Only for accounts that can still sign in with email and password. */
export async function unlinkTelegram(): Promise<void> {
  const u = await requireUser();
  if (!u.email || !u.passwordHash || !u.telegramId) return;
  await db.update(users).set({ telegramId: null, telegramUsername: null }).where(eq(users.id, u.id));
  await logActivity({ actor: "user", action: "account.telegram_unlinked", userId: u.id });
  revalidatePath("/dashboard", "layout");
}

export type BotFormState = { error?: string; ok?: string } | undefined;

/** Admin: sets the platform's sign-in bot from its token, and points its webhook at this app. */
export async function saveLoginBot(_: BotFormState, form: FormData): Promise<BotFormState> {
  const admin = await requireAdmin();
  const { t } = await getT();
  const E = t.tgLogin.errors;
  const token = String(form.get("token") ?? "").trim();
  if (!TOKEN_RE.test(token)) return { error: E.token };
  try {
    const me = await tg<{ id: number; username: string }>(token, "getMe");
    const [customer] = await db.select({ id: bots.id }).from(bots).where(eq(bots.tgBotId, me.id)).limit(1);
    if (customer) return { error: E.customer };
    const secret = randomToken(32);
    await tg(token, "setWebhook", { url: loginWebhookUrl(), secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
    await tg(token, "setMyCommands", { commands: [] }).catch(() => {});
    await tg(token, "setMyDescription", {
      description: "🔐 KHGRAM — ចូលគណនីដោយ Telegram ហើយទទួលបង្កាន់ដៃ។ 💬 សរសេរមកទីនេះដើម្បីទាក់ទងផ្នែកជំនួយ។\n\n🔐 KHGRAM sign-in and receipts. 💬 Write here to reach KHGRAM support.",
    }).catch(() => {});
    await tg(token, "setMyShortDescription", { short_description: "🔐 KHGRAM sign-in & 💬 support · ចូល និងជំនួយ KHGRAM" }).catch(() => {});
    await setLoginBot({ id: me.id, username: me.username, tokenEnc: encrypt(token), secret });
    await logActivity({ actor: "admin", action: "admin.login_bot", userId: admin.id, details: { username: me.username } });
  } catch (e) {
    return { error: f(E.telegram, { e: e instanceof TelegramError ? e.description : (e as Error).message }) };
  }
  revalidatePath("/admin");
  return { ok: t.tgLogin.saved };
}

export async function removeLoginBot(): Promise<void> {
  await requireAdmin();
  const bot = await getLoginBot();
  if (bot) await Promise.resolve().then(() => tg(decrypt(bot.tokenEnc), "deleteWebhook")).catch(() => {});
  await setLoginBot(null);
  revalidatePath("/admin");
}
