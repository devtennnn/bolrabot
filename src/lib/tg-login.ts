import "server-only";
import { createHash } from "node:crypto";
import { and, eq, gt, isNull, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { appSettings, loginRequests, type LoginRequest } from "@/db/schema";
import type { Locale } from "@/i18n";
import { config } from "./config";
import { tg, type TgCallbackQuery, type TgMessage, type TgUpdate } from "./telegram";

/** The platform's own sign-in bot, set by an admin. Separate from the bots customers connect. */
export type LoginBot = { id: number; username: string; tokenEnc: string; secret: string };

const KEY = "login_bot";
export const LOGIN_TTL_MS = 10 * 60_000;
export const loginWebhookUrl = () => `${config.appUrl()}/api/auth/telegram`;
export const sha256 = (s: string) => createHash("sha256").update(s).digest("base64url");

export async function getLoginBot(): Promise<LoginBot | null> {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, KEY)).limit(1);
  const v = row?.value as Partial<LoginBot> | undefined;
  return v?.tokenEnc && v.username && v.secret && v.id ? (v as LoginBot) : null;
}

export async function setLoginBot(bot: LoginBot | null) {
  if (!bot) {
    await db.delete(appSettings).where(eq(appSettings.key, KEY));
    return;
  }
  await db
    .insert(appSettings)
    .values({ key: KEY, value: bot })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: bot, updatedAt: new Date() } });
}

/** "Chrome on Android" from a user agent, so the person can tell in Telegram which device is signing in. */
export function deviceLabel(ua: string): string {
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /Telegram/i.test(ua)
    ? "Telegram"
    : /SamsungBrowser/.test(ua)
      ? "Samsung Internet"
      : /Edg\//.test(ua)
        ? "Edge"
        : /OPR\/|Opera/.test(ua)
          ? "Opera"
          : /Firefox|FxiOS/.test(ua)
            ? "Firefox"
            : /Chrome|CriOS/.test(ua)
              ? "Chrome"
              : /Safari/.test(ua)
                ? "Safari"
                : "";
  return [browser, os].filter(Boolean).join(browser && os ? " · " : "") || "Browser";
}

export const LOGIN_TEXT = {
  km: {
    ask: "🔐 ចូល BolraBot\n\nមាននរណាម្នាក់កំពុងចូលគណនី BolraBot របស់អ្នកដោយប្រើ Telegram នេះ។\nឧបករណ៍៖ {device}\n\nចុច «✅ បញ្ជាក់» តែពេលដែលអ្នកទើបតែចុច «ចូលជាមួយ Telegram» នៅលើវេបសាយដោយខ្លួនឯងប៉ុណ្ណោះ។ បើមាននរណាផ្ញើតំណនេះមកអ្នក សូមចុច «❌ មិនមែនខ្ញុំ»។",
    askLink: "🔗 ភ្ជាប់ Telegram ទៅគណនី BolraBot\n\nឧបករណ៍៖ {device}\n\nបន្ទាប់ពីភ្ជាប់ អ្នកអាចចូលវេបសាយដោយចុច «ចូលជាមួយ Telegram»។ ចុច «✅ បញ្ជាក់» តែពេលដែលអ្នកទើបតែស្នើដោយខ្លួនឯង។",
    yes: "✅ បញ្ជាក់",
    no: "❌ មិនមែនខ្ញុំ",
    approved: "✅ បានបញ្ជាក់! សូមត្រឡប់ទៅ browser វិញ វានឹងចូលដោយស្វ័យប្រវត្តិ។",
    denied: "❌ បានបដិសេធ។ គ្មាននរណាបានចូលទេ។",
    expired: "⌛ តំណចូលនេះហួសពេល ឬបានប្រើរួចហើយ។ សូមត្រឡប់ទៅវេបសាយ ហើយចុច «ចូលជាមួយ Telegram» ម្តងទៀត។",
    other: "⚠️ តំណចូលនេះត្រូវបានបើកដោយគណនី Telegram ផ្សេង។",
    hello: "👋 នេះជា bot សម្រាប់ចូល BolraBot។\n\nបើកវេបសាយ {url} ហើយចុច «ចូលជាមួយ Telegram»។",
  },
  en: {
    ask: "🔐 Sign in to BolraBot\n\nSomeone is signing in to BolraBot with this Telegram account.\nDevice: {device}\n\nOnly press “✅ Confirm” if you just pressed “Sign in with Telegram” on the website yourself. If someone sent you this link, press “❌ Not me”.",
    askLink: "🔗 Link Telegram to your BolraBot account\n\nDevice: {device}\n\nAfter linking, you can sign in to the website with “Sign in with Telegram”. Only press “✅ Confirm” if you just asked for this yourself.",
    yes: "✅ Confirm",
    no: "❌ Not me",
    approved: "✅ Confirmed! Go back to your browser — it signs you in by itself.",
    denied: "❌ Declined. Nobody was signed in.",
    expired: "⌛ This sign-in link has expired or was already used. Go back to the website and press “Sign in with Telegram” again.",
    other: "⚠️ This sign-in link was opened by a different Telegram account.",
    hello: "👋 This bot signs you in to BolraBot.\n\nOpen {url} and press “Sign in with Telegram”.",
  },
} as const;

const L = (r: Pick<LoginRequest, "locale"> | null) => LOGIN_TEXT[(r?.locale === "en" ? "en" : "km") as Locale];
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

async function pending(where: SQL) {
  const [r] = await db
    .select()
    .from(loginRequests)
    .where(and(where, eq(loginRequests.status, "pending"), gt(loginRequests.expiresAt, new Date())))
    .limit(1);
  return r ?? null;
}

async function onMessage(token: string, msg: TgMessage) {
  if (msg.chat.type !== "private" || !msg.from || msg.from.is_bot) return;
  const m = /^\/start(?:@\w+)?\s+login_([A-Za-z0-9_-]{20,60})$/.exec((msg.text ?? "").trim());
  if (!m) {
    await tg(token, "sendMessage", { chat_id: msg.chat.id, text: fill(LOGIN_TEXT.km.hello, { url: config.appUrl() }) + "\n\n" + fill(LOGIN_TEXT.en.hello, { url: config.appUrl() }) });
    return;
  }
  const r = await pending(eq(loginRequests.tokenHash, sha256(m[1])));
  if (!r) {
    await tg(token, "sendMessage", { chat_id: msg.chat.id, text: LOGIN_TEXT.km.expired + "\n\n" + LOGIN_TEXT.en.expired });
    return;
  }
  // The first Telegram account to open the link claims it; the confirm button only works for that account.
  const [claimed] = await db
    .update(loginRequests)
    .set({ telegramId: msg.from.id })
    .where(and(eq(loginRequests.id, r.id), eq(loginRequests.status, "pending"), or(isNull(loginRequests.telegramId), eq(loginRequests.telegramId, msg.from.id))))
    .returning({ id: loginRequests.id });
  if (!claimed) {
    await tg(token, "sendMessage", { chat_id: msg.chat.id, text: L(r).other });
    return;
  }
  const T = L(r);
  await tg(token, "sendMessage", {
    chat_id: msg.chat.id,
    text: fill(r.userId ? T.askLink : T.ask, { device: r.device || "Browser" }),
    reply_markup: { inline_keyboard: [[{ text: T.yes, callback_data: `L:y:${r.id}` }, { text: T.no, callback_data: `L:n:${r.id}` }]] },
  });
}

async function onCallback(token: string, q: TgCallbackQuery) {
  const m = /^L:([yn]):([0-9a-f-]{36})$/.exec(q.data ?? "");
  if (!m) return tg(token, "answerCallbackQuery", { callback_query_id: q.id });
  const r = await pending(eq(loginRequests.id, m[2]));
  let text: string;
  if (!r) text = LOGIN_TEXT.km.expired + "\n\n" + LOGIN_TEXT.en.expired;
  else if (r.telegramId !== q.from.id) text = L(r).other;
  else {
    const yes = m[1] === "y";
    const name = [q.from.first_name, q.from.last_name].filter(Boolean).join(" ").slice(0, 80);
    const [done] = await db
      .update(loginRequests)
      .set(yes ? { status: "approved", telegramName: name, telegramUsername: q.from.username ?? null } : { status: "denied" })
      .where(and(eq(loginRequests.id, r.id), eq(loginRequests.status, "pending"), eq(loginRequests.telegramId, q.from.id)))
      .returning({ id: loginRequests.id });
    text = !done ? L(r).expired : yes ? L(r).approved : L(r).denied;
  }
  await tg(token, "answerCallbackQuery", { callback_query_id: q.id }).catch(() => {});
  if (q.message) await tg(token, "editMessageText", { chat_id: q.message.chat.id, message_id: q.message.message_id, text }).catch(() => {});
}

/** Handles one update of the sign-in bot: /start login_<token> asks to confirm, the buttons approve or decline. */
export async function handleLoginUpdate(token: string, update: TgUpdate) {
  if (update.message) await onMessage(token, update.message);
  else if (update.callback_query) await onCallback(token, update.callback_query);
}
