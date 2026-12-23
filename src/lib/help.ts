import "server-only";
import { and, count, desc, eq, gt, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { bots, helpMessages, users, type HelpMessage, type User } from "@/db/schema";
import { logActivity } from "./activity";
import { hasActivePlan } from "./auth";
import { config } from "./config";
import { canDecrypt, decrypt } from "./crypto";
import { PLANS, planOf } from "./plans";
import { SUPPORT_EMAIL } from "./receipt";
import { tg, type TgMessage } from "./telegram";
import { getLoginBot } from "./tg-login";

export const HELP_MAX_LEN = 3000;
/** A customer may send this many messages in ten minutes. */
const BURST = 10;

/** What the sign-in bot says about support. Customers' language is not known in Telegram, so both are sent. */
export const HELP_TEXT = {
  welcome:
    "👋 សួស្តី {name}!\nសរសេរសំណួររបស់អ្នកនៅទីនេះ ផ្នែកជំនួយ KHGRAM នឹងឆ្លើយក្នុងឆាតនេះ។\n\n👋 Hi {name}!\nWrite your question here and KHGRAM support will answer in this chat.",
  received: "✅ បានទទួល! យើងនឹងឆ្លើយនៅទីនេះឆាប់ៗ។\n✅ Received! We will answer here soon.",
  tooMany: "⏳ អ្នកផ្ញើសារច្រើនពេក។ សូមរង់ចាំបន្តិច។\n⏳ Too many messages. Please wait a little.",
  notLinked:
    "👋 នេះជា bot របស់ KHGRAM។\nដើម្បីទាក់ទងផ្នែកជំនួយ សូមភ្ជាប់ Telegram នេះទៅគណនី KHGRAM របស់អ្នក (គណនី → Telegram) ឬសរសេរមក {email}។\n\n👋 This is the KHGRAM bot.\nTo contact support, link this Telegram to your KHGRAM account (Account → Telegram) or write to {email}.\n\n{url}",
  answer: "💬 <b>ផ្នែកជំនួយ KHGRAM · KHGRAM Support</b>\n\n{text}",
  answerFile: "💬 <b>ផ្នែកជំនួយ KHGRAM · KHGRAM Support</b>",
  adminNew: "🆘 <b>សារជំនួយថ្មី · Support</b>{star}\n👤 {who}\n📦 {plan} · {bots} bot · {state}\n\n{text}\n\n↩️ <i>Reply ទៅសារនេះ ដើម្បីឆ្លើយ · Reply to answer</i>",
  adminSentTg: "✅ បានផ្ញើទៅ {name} (Telegram + វេបសាយ)",
  adminSentWeb: "✅ បានរក្សាទុក។ {name} មិនបានភ្ជាប់ Telegram ទេ គាត់នឹងឃើញចម្លើយនៅលើវេបសាយ។",
  adminBlocked: "⚠️ {name} បានបិទ bot។ ចម្លើយត្រូវបានរក្សាទុកនៅលើវេបសាយ។",
  adminHint: "ℹ️ ដើម្បីឆ្លើយអតិថិជន សូមចុច Reply លើសារ 🆘 របស់គាត់។\nReply to a customer's 🆘 message to answer.\n\n{url}/admin/support",
  adminUnknown: "⚠️ រកមិនឃើញអតិថិជនសម្រាប់សារនេះទេ។ សូមឆ្លើយនៅ {url}/admin/support",
} as const;

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const displayName = (u: Pick<User, "name" | "email" | "telegramUsername">) => u.name || u.email || (u.telegramUsername ? `@${u.telegramUsername}` : "—");

/** The kind of file a Telegram message carries, if any. */
export function mediaOf(m: TgMessage): string | null {
  for (const k of ["photo", "video", "document", "voice", "audio", "animation", "video_note", "sticker", "location", "contact"] as const)
    if (m[k]) return k;
  return null;
}

async function botToken() {
  const bot = await getLoginBot();
  // A token saved under an earlier ENCRYPTION_KEY can't be read: skip Telegram until an admin saves it again.
  return bot && canDecrypt(bot.tokenEnc) ? { token: decrypt(bot.tokenEnc), username: bot.username } : null;
}

/** The sign-in bot's address with a start parameter that opens support. */
export async function helpBotLink() {
  const bot = await getLoginBot();
  return bot ? `https://t.me/${bot.username}?start=help` : null;
}

async function admins() {
  return db.select().from(users).where(and(eq(users.role, "admin"), eq(users.status, "active"), isNotNull(users.telegramId)));
}

export type PostResult = { ok: true; message: HelpMessage } | { ok: false; error: "empty" | "too_many" };

/**
 * Stores a customer's message and passes it to every admin who linked Telegram, with who they are and their plan.
 * `from` is the customer's own Telegram message when they wrote to the bot: a file in it is copied to the admins.
 */
export async function postFromCustomer(u: User, text: string, via: "web" | "telegram", from?: TgMessage): Promise<PostResult> {
  const body = text.trim().slice(0, HELP_MAX_LEN);
  const media = from ? mediaOf(from) : null;
  if (!body && !media) return { ok: false, error: "empty" };
  const [{ n }] = await db
    .select({ n: count() })
    .from(helpMessages)
    .where(and(eq(helpMessages.userId, u.id), eq(helpMessages.direction, "in"), gt(helpMessages.createdAt, new Date(Date.now() - 10 * 60_000))));
  if (n >= BURST) return { ok: false, error: "too_many" };

  const [msg] = await db.insert(helpMessages).values({ userId: u.id, direction: "in", text: body, media, via }).returning();
  await logActivity({ actor: "user", action: "help.message", userId: u.id, details: { via } });

  const bot = await botToken();
  const list = bot ? await admins() : [];
  if (bot && list.length) {
    const plan = planOf(u);
    const [{ nb }] = await db.select({ nb: count() }).from(bots).where(eq(bots.userId, u.id));
    const who = [esc(u.name || "—"), u.email ? esc(u.email) : null, u.telegramUsername ? `@${esc(u.telegramUsername)}` : null].filter(Boolean).join(" · ");
    const head = fill(HELP_TEXT.adminNew, {
      star: plan === "business" ? " ⭐ Business" : "",
      who,
      plan: plan[0].toUpperCase() + plan.slice(1),
      bots: `${nb}/${PLANS[plan].bots}`,
      state: hasActivePlan(u) ? "✅" : "⛔",
      text: body ? esc(body) : `[${media}]`,
    });
    const relays: { chat: number; msg: number }[] = [];
    for (const a of list) {
      if (a.id === u.id) continue; // an admin testing the help page does not message themselves
      try {
        const sent = await tg<{ message_id: number }>(bot.token, "sendMessage", { chat_id: a.telegramId, text: head, parse_mode: "HTML", link_preview_options: { is_disabled: true } });
        relays.push({ chat: a.telegramId!, msg: sent.message_id });
        if (media && from) {
          const c = await tg<{ message_id: number }>(bot.token, "copyMessage", { chat_id: a.telegramId, from_chat_id: from.chat.id, message_id: from.message_id, reply_parameters: { message_id: sent.message_id } });
          relays.push({ chat: a.telegramId!, msg: c.message_id });
        }
      } catch (e) {
        console.error("help relay", (e as Error).message);
      }
    }
    if (relays.length) {
      await db.update(helpMessages).set({ relays }).where(eq(helpMessages.id, msg.id));
      msg.relays = relays;
    }
  }
  return { ok: true, message: msg };
}

export type ReplyResult = { ok: true; telegram: "sent" | "not_linked" | "blocked" } | { ok: false; error: "empty" | "not_found" };

/**
 * Stores support's answer and sends it to the customer's Telegram when it is linked. `from` is the admin's own
 * Telegram message when they replied in Telegram: a file in it is copied to the customer.
 */
export async function replyFromAdmin(admin: User, userId: string, text: string, via: "web" | "telegram", from?: TgMessage): Promise<ReplyResult> {
  const body = text.trim().slice(0, HELP_MAX_LEN);
  const media = from ? mediaOf(from) : null;
  if (!body && !media) return { ok: false, error: "empty" };
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u) return { ok: false, error: "not_found" };
  await db.insert(helpMessages).values({ userId, direction: "out", text: body, media, via, adminId: admin.id });
  await db.update(helpMessages).set({ readAt: new Date() }).where(and(eq(helpMessages.userId, userId), eq(helpMessages.direction, "in"), isNull(helpMessages.readAt)));
  await logActivity({ actor: "admin", action: "help.reply", userId, details: { via } });

  const bot = await botToken();
  if (!bot || !u.telegramId) return { ok: true, telegram: "not_linked" };
  try {
    if (media && from) {
      await tg(bot.token, "sendMessage", { chat_id: u.telegramId, text: HELP_TEXT.answerFile, parse_mode: "HTML" });
      await tg(bot.token, "copyMessage", { chat_id: u.telegramId, from_chat_id: from.chat.id, message_id: from.message_id });
    } else {
      await tg(bot.token, "sendMessage", { chat_id: u.telegramId, text: fill(HELP_TEXT.answer, { text: esc(body) }), parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    }
    return { ok: true, telegram: "sent" };
  } catch (e) {
    console.error("help answer", (e as Error).message);
    return { ok: true, telegram: "blocked" };
  }
}

/** The customer whose relayed message an admin replied to in Telegram. */
async function customerForRelay(chat: number, msg: number) {
  const [row] = await db
    .select({ userId: helpMessages.userId })
    .from(helpMessages)
    .where(sql`${helpMessages.relays} @> ${JSON.stringify([{ chat, msg }])}::jsonb`)
    .orderBy(desc(helpMessages.createdAt))
    .limit(1);
  return row?.userId ?? null;
}

/**
 * The sign-in bot's messages that are not sign-in links: customers writing to support, admins answering them.
 * Returns after answering in the chat.
 */
export async function handleHelpMessage(token: string, msg: TgMessage) {
  const from = msg.from!;
  const [u] = await db.select().from(users).where(and(eq(users.telegramId, from.id), eq(users.status, "active"))).limit(1);
  const text = (msg.text ?? msg.caption ?? "").trim();
  const send = (t: string, extra: Record<string, unknown> = {}) => tg(token, "sendMessage", { chat_id: msg.chat.id, text: t, ...extra });

  if (!u) {
    await send(fill(HELP_TEXT.notLinked, { email: SUPPORT_EMAIL, url: config.appUrl() }));
    return;
  }

  if (u.role === "admin" && msg.reply_to_message) {
    const customer = await customerForRelay(msg.chat.id, msg.reply_to_message.message_id);
    if (!customer) {
      await send(fill(HELP_TEXT.adminUnknown, { url: config.appUrl() }));
      return;
    }
    const r = await replyFromAdmin(u, customer, msg.text ?? msg.caption ?? "", "telegram", msg);
    if (!r.ok) return;
    const [c] = await db.select().from(users).where(eq(users.id, customer)).limit(1);
    const name = c ? displayName(c) : "—";
    await send(fill(r.telegram === "sent" ? HELP_TEXT.adminSentTg : r.telegram === "blocked" ? HELP_TEXT.adminBlocked : HELP_TEXT.adminSentWeb, { name }), {
      reply_parameters: { message_id: msg.message_id },
    });
    return;
  }

  if (/^\/(start|help)(@\w+)?(\s+help)?$/.test(text)) {
    await send(fill(u.role === "admin" ? HELP_TEXT.adminHint : HELP_TEXT.welcome, { name: u.name || from.first_name, url: config.appUrl() }));
    return;
  }

  if (u.role === "admin") {
    await send(fill(HELP_TEXT.adminHint, { url: config.appUrl() }));
    return;
  }

  // Acknowledge the first message of a conversation in words; later ones only with a reaction, so the chat stays quiet.
  const [prev] = await db
    .select({ at: helpMessages.createdAt })
    .from(helpMessages)
    .where(and(eq(helpMessages.userId, u.id), eq(helpMessages.direction, "in")))
    .orderBy(desc(helpMessages.createdAt))
    .limit(1);
  const r = await postFromCustomer(u, msg.text ?? msg.caption ?? "", "telegram", msg);
  if (!r.ok) {
    if (r.error === "too_many") await send(HELP_TEXT.tooMany);
    return;
  }
  if (!prev || Date.now() - prev.at.getTime() > 30 * 60_000) await send(HELP_TEXT.received);
  else await tg(token, "setMessageReaction", { chat_id: msg.chat.id, message_id: msg.message_id, reaction: [{ type: "emoji", emoji: "👍" }] }).catch(() => {});
}

/** Unread answers for a customer (shown on the Help link) and unread questions for admins. */
export async function unreadForCustomer(userId: string) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(helpMessages)
    .where(and(eq(helpMessages.userId, userId), eq(helpMessages.direction, "out"), isNull(helpMessages.readAt)));
  return n;
}
export async function unreadForAdmins() {
  const [{ n }] = await db.select({ n: count() }).from(helpMessages).where(and(eq(helpMessages.direction, "in"), isNull(helpMessages.readAt)));
  return n;
}
