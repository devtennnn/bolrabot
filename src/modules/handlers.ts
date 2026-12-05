import "server-only";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { botChats, leads, supportMessages, type ChatState, type LeadAnswer } from "@/db/schema";
import { TelegramError, type InlineButton, type TgCallbackQuery, type TgMessage, type TgUpdate, type TgUser } from "@/lib/telegram";
import { acceptAnswer, splitChoices, type Question } from "./lead";
import { fillVariables, type Config } from "./types";

export type Ctx = {
  update: TgUpdate;
  config: Config;
  /** Calls a Bot API method with this bot's token. */
  api: <T = unknown>(method: string, params?: Record<string, unknown>) => Promise<T>;
  /** Every enabled feature of this bot, so features can work together (a welcome button opening a menu). */
  enabled: Map<string, Config>;
  /** The bot the update is for. */
  bot: { id: string; notifyChatId: number | null };
};

/** Returns true when the update was fully handled and later features should not see it. */
export type Handler = (ctx: Ctx) => Promise<boolean>;

type Btn = { text?: string; action?: string; value?: string };

export const normCommand = (c: unknown) =>
  String(c ?? "")
    .trim()
    .replace(/^\//, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 32);

function safeUrl(v: unknown): string | null {
  try {
    const u = new URL(String(v ?? "").trim());
    return ["http:", "https:", "tg:"].includes(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Turns configured buttons into a Telegram inline keyboard. Invalid buttons are skipped rather than failing the message.
 * Callback data: "m:<command>" opens a menu as a new message (buttons of other features),
 * "n:<command>" navigates by editing the current menu in place (buttons inside a menu),
 * "r:<menu>:<button>" sends a menu button's reply text.
 */
export function keyboard(buttons: Btn[] | undefined, columns: unknown, menuIndex?: number): InlineButton[][] | undefined {
  const n = Math.max(1, Math.min(3, Number(columns) || 1));
  const list: InlineButton[] = [];
  (buttons ?? []).forEach((b, i) => {
    const text = String(b.text ?? "").trim();
    if (!text) return;
    if (b.action === "url") {
      const url = safeUrl(b.value);
      if (url) list.push({ text, url });
    } else if (b.action === "menu") {
      const cmd = normCommand(b.value);
      if (cmd) list.push({ text, callback_data: `${menuIndex === undefined ? "m" : "n"}:${cmd}` });
    } else if (b.action === "reply" && menuIndex !== undefined) {
      list.push({ text, callback_data: `r:${menuIndex}:${i}` });
    }
  });
  if (!list.length) return undefined;
  const rows: InlineButton[][] = [];
  for (let i = 0; i < list.length; i += n) rows.push(list.slice(i, i + n));
  return rows;
}

const markup = (kb: InlineButton[][] | undefined) => (kb ? { reply_markup: { inline_keyboard: kb } } : {});

const varsOf = (m: Pick<TgMessage, "from" | "chat">) => ({
  first_name: m.from?.first_name,
  username: m.from?.username,
  chat_title: m.chat.title ?? m.chat.first_name,
});

/** "/start", "/start@MyBot payload" → "start" */
function commandOf(text: string | undefined): string | null {
  const m = /^\/([A-Za-z0-9_]{1,32})(?:@\w+)?(?:\s|$)/.exec(text ?? "");
  return m ? m[1].toLowerCase() : null;
}

/* ---------------- Welcome ---------------- */
const welcome: Handler = async ({ update, config, api }) => {
  const m = update.message;
  if (!m) return false;
  if (m.new_chat_members?.length && config.greetGroups) {
    for (const u of m.new_chat_members.filter((x) => !x.is_bot).slice(0, 5)) {
      const text = fillVariables(String(config.groupText ?? ""), { first_name: u.first_name, username: u.username, chat_title: m.chat.title });
      if (text.trim()) await api("sendMessage", { chat_id: m.chat.id, text });
    }
    return true;
  }
  if (commandOf(m.text) !== "start" || m.chat.type !== "private") return false;
  const text = fillVariables(String(config.text ?? ""), varsOf(m));
  if (!text.trim()) return false;
  await api("sendMessage", { chat_id: m.chat.id, text, ...markup(keyboard(config.buttons as Btn[], config.columns)) });
  return true;
};

/* ---------------- Inline keyboard menus ---------------- */
type Menu = { command?: string; text?: string; buttons?: Btn[]; columns?: string };

function renderMenu(menus: Menu[], idx: number, vars: Parameters<typeof fillVariables>[1]) {
  const menu = menus[idx];
  return {
    text: fillVariables(String(menu.text ?? "") || "Menu", vars),
    ...markup(keyboard(menu.buttons, menu.columns, idx)),
  };
}

/** Opens or follows menus. Also answers "m:" callbacks sent by other features (e.g. a welcome button). */
const inlineMenu: Handler = async ({ update, config, api }) => {
  const menus = (config.menus as Menu[] | undefined) ?? [];
  const find = (cmd: string) => menus.findIndex((x) => normCommand(x.command) === cmd);

  const m = update.message;
  if (m) {
    const cmd = commandOf(m.text);
    if (!cmd) return false;
    const idx = find(cmd);
    if (idx < 0) return false;
    await api("sendMessage", { chat_id: m.chat.id, ...renderMenu(menus, idx, varsOf(m)) });
    return true;
  }

  const q: TgCallbackQuery | undefined = update.callback_query;
  if (!q?.data || !q.message) return false;
  const vars = { first_name: q.from.first_name, username: q.from.username, chat_title: q.message.chat.title };

  if (q.data.startsWith("m:") || q.data.startsWith("n:")) {
    const idx = find(q.data.slice(2));
    if (idx < 0) return false;
    await api("answerCallbackQuery", { callback_query_id: q.id });
    const body = renderMenu(menus, idx, vars);
    // Inside a menu, navigation edits the message in place so the chat is not flooded.
    if (q.data.startsWith("n:")) {
      try {
        await api("editMessageText", { chat_id: q.message.chat.id, message_id: q.message.message_id, ...body });
        return true;
      } catch {
        /* e.g. the message is too old to edit: send a new one */
      }
    }
    await api("sendMessage", { chat_id: q.message.chat.id, ...body });
    return true;
  }

  const r = /^r:(\d+):(\d+)$/.exec(q.data);
  if (r) {
    const btn = menus[Number(r[1])]?.buttons?.[Number(r[2])];
    if (!btn || btn.action !== "reply") return false;
    await api("answerCallbackQuery", { callback_query_id: q.id });
    const text = fillVariables(String(btn.value ?? ""), vars);
    if (text.trim()) await api("sendMessage", { chat_id: q.message.chat.id, text });
    return true;
  }
  return false;
};

/* ---------------- Auto reply ---------------- */
type Rule = { keywords?: string; match?: string; reply?: string };

const autoReply: Handler = async ({ update, config, api }) => {
  const m = update.message;
  const text = m?.text?.trim();
  if (!m || !text || text.startsWith("/")) return false;
  if (m.chat.type !== "private" && !config.groups) return false;
  const t = text.toLowerCase();
  for (const rule of (config.rules as Rule[] | undefined) ?? []) {
    const kws = String(rule.keywords ?? "")
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    const hit = rule.match === "exact" ? kws.includes(t) : kws.some((k) => t.includes(k));
    if (!hit) continue;
    const reply = fillVariables(String(rule.reply ?? ""), varsOf(m));
    if (!reply.trim()) continue;
    await api("sendMessage", {
      chat_id: m.chat.id,
      text: reply,
      ...(m.chat.type !== "private" ? { reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true } } : {}),
    });
    return true;
  }
  return false;
};

/* ---------------- Anti-link ---------------- */
const LINK_RE = /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|net|org|io|me|xyz|top|info|ru|link|click|site|online|shop|app)\b|t\.me\/\S+/i;

const antiLink: Handler = async ({ update, config, api }) => {
  const m = update.message ?? update.edited_message;
  if (!m || !m.from || (m.chat.type !== "group" && m.chat.type !== "supergroup")) return false;
  const text = m.text ?? m.caption ?? "";
  const ents = [...(m.entities ?? []), ...(m.caption_entities ?? [])];
  const hasLink = ents.some((e) => e.type === "url" || e.type === "text_link") || LINK_RE.test(text);
  const hasMention = !!config.blockMentions && ents.some((e) => e.type === "mention");
  if (!hasLink && !hasMention) return false;

  const member = await api<{ status: string }>("getChatMember", { chat_id: m.chat.id, user_id: m.from.id }).catch(() => null);
  if (!member || member.status === "creator" || member.status === "administrator") return false;

  await api("deleteMessage", { chat_id: m.chat.id, message_id: m.message_id });
  if (config.warn) {
    const warn = fillVariables(String(config.warnText ?? ""), varsOf(m));
    if (warn.trim()) await api("sendMessage", { chat_id: m.chat.id, text: warn });
  }
  return true;
};

/* ---------------- Lead form ---------------- */
/** A form left unanswered for this long is forgotten, so an old step never swallows a new message. */
const FORM_TTL_MS = 60 * 60 * 1000;

async function loadState(botId: string, chatId: number): Promise<ChatState | null> {
  const [row] = await db.select({ state: botChats.state }).from(botChats).where(and(eq(botChats.botId, botId), eq(botChats.chatId, chatId))).limit(1);
  return row?.state ?? null;
}
const saveState = (botId: string, chatId: number, state: ChatState | null) =>
  db.update(botChats).set({ state }).where(and(eq(botChats.botId, botId), eq(botChats.chatId, chatId)));

/** The reply keyboard under a question: a share-phone button, the choices, or none. */
function answerKeyboard(q: Question, config: Config) {
  if (q.type === "phone")
    return { keyboard: [[{ text: String(config.phoneButton || "📱"), request_contact: true }]], resize_keyboard: true, one_time_keyboard: true };
  const choices = splitChoices(q.choices);
  if (q.type === "choice" && choices.length) {
    const keyboard: { text: string }[][] = [];
    for (let i = 0; i < choices.length; i += 2) keyboard.push(choices.slice(i, i + 2).map((text) => ({ text })));
    return { keyboard, resize_keyboard: true, one_time_keyboard: true };
  }
  return { remove_keyboard: true };
}

const personName = (u: TgUser) => [u.first_name, u.last_name].filter(Boolean).join(" ");

/**
 * Asks the configured questions one at a time in a private chat, then saves the answers as a lead and tells the owner.
 * Starts on its command, on "/start <command>" (a t.me link), or on a Welcome/Menu button that opens that command.
 */
const leadForm: Handler = async ({ update, config, api, bot }) => {
  const cmd = normCommand(config.command) || "order";
  const questions = ((config.questions as Question[] | undefined) ?? []).filter((q) => String(q.text ?? "").trim());
  if (!questions.length) return false;

  const ask = (chatId: number, i: number) =>
    api("sendMessage", { chat_id: chatId, text: String(questions[i].text), reply_markup: answerKeyboard(questions[i], config) });
  const start = async (chatId: number, from: TgUser) => {
    const intro = fillVariables(String(config.intro ?? ""), { first_name: from.first_name, username: from.username });
    if (intro.trim()) await api("sendMessage", { chat_id: chatId, text: intro });
    await saveState(bot.id, chatId, { form: "lead", step: 0, answers: [], at: Date.now() });
    await ask(chatId, 0);
  };

  const q = update.callback_query;
  if (q) {
    if (q.message?.chat.type !== "private" || q.data?.slice(2) !== cmd || !/^[mn]:/.test(q.data)) return false;
    await api("answerCallbackQuery", { callback_query_id: q.id });
    await start(q.message.chat.id, q.from);
    return true;
  }

  const m = update.message;
  if (!m?.from || m.chat.type !== "private") return false;
  const command = commandOf(m.text);
  const payload = command === "start" ? (m.text ?? "").trim().split(/\s+/)[1]?.toLowerCase() : undefined;
  if (command === cmd || payload === cmd) {
    await start(m.chat.id, m.from);
    return true;
  }

  const state = await loadState(bot.id, m.chat.id);
  if (state?.form !== "lead") return false;
  const question = questions[state.step];
  if (!question || Date.now() - state.at > FORM_TTL_MS) {
    await saveState(bot.id, m.chat.id, null);
    return false;
  }
  if (command === "cancel") {
    await saveState(bot.id, m.chat.id, null);
    await api("sendMessage", { chat_id: m.chat.id, text: String(config.cancelled || "OK"), reply_markup: { remove_keyboard: true } });
    return true;
  }
  if (command) {
    // Any other command leaves the form and is handled as usual.
    await saveState(bot.id, m.chat.id, null);
    return false;
  }

  const answer = acceptAnswer(question, m);
  if (answer === null) {
    if (String(config.retry ?? "").trim()) await api("sendMessage", { chat_id: m.chat.id, text: String(config.retry) });
    await ask(m.chat.id, state.step);
    return true;
  }
  const answers: LeadAnswer[] = [...state.answers, { q: String(question.text).trim(), a: answer }];
  if (state.step + 1 < questions.length) {
    await saveState(bot.id, m.chat.id, { form: "lead", step: state.step + 1, answers, at: Date.now() });
    await ask(m.chat.id, state.step + 1);
    return true;
  }

  await saveState(bot.id, m.chat.id, null);
  const name = personName(m.from);
  await db.insert(leads).values({ botId: bot.id, chatId: m.chat.id, name, username: m.from.username ?? null, answers });
  const done = fillVariables(String(config.done ?? ""), varsOf(m));
  await api("sendMessage", { chat_id: m.chat.id, text: done.trim() || "✅", reply_markup: { remove_keyboard: true } });

  if (bot.notifyChatId) {
    const who = name + (m.from.username ? ` (@${m.from.username})` : "");
    const lines = answers.map((x) => `${x.q}\n➜ ${x.a}`).join("\n\n");
    // Owner notification failures (e.g. the owner blocked the bot) must not fail the customer's form.
    await api("sendMessage", { chat_id: bot.notifyChatId, text: `📝 New lead · ទិន្នន័យថ្មី\n👤 ${who}\n\n${lines}`.slice(0, 4096) }).catch((e) =>
      console.error("lead notify failed", bot.id, (e as Error).message),
    );
  }
  return true;
};

/* ---------------- Live chat ---------------- */
/** A customer gets the "we got your message" reply again only after this much quiet time. */
const ACK_GAP_MS = 30 * 60 * 1000;

/** Message kinds that can carry a caption, so the sender's name fits on the copy itself. */
const CAPTIONED = ["photo", "video", "animation", "document", "audio", "voice"] as const;
const OTHER = ["sticker", "video_note", "location", "contact"] as const;

/** What the dashboard shows for a message: its text, or its kind. */
export function messagePreview(m: TgMessage): string {
  const text = (m.text ?? m.caption ?? "").trim();
  if (text) return text.slice(0, 500);
  if (m.sticker) return `[sticker${m.sticker.emoji ? " " + m.sticker.emoji : ""}]`;
  const kind = [...CAPTIONED, ...OTHER].find((k) => m[k]);
  return kind ? `[${kind.replace("_", " ")}]` : "";
}

/**
 * Forwards a customer's private message to the owner's Telegram. Runs after every other feature, so a message
 * a menu, auto reply or form already answered is not forwarded. The owner answers by replying (see ownerReply).
 */
const liveChat: Handler = async ({ update, config, api, bot }) => {
  const m = update.message;
  if (!m?.from || m.chat.type !== "private" || m.from.is_bot) return false;
  // The owner's own chat is where messages arrive, not a customer.
  if (m.chat.id === bot.notifyChatId) return false;
  if (m.text?.startsWith("/")) return false;
  const preview = messagePreview(m);
  if (!preview) return false;

  const [recent] = await db
    .select({ id: supportMessages.id })
    .from(supportMessages)
    .where(and(eq(supportMessages.botId, bot.id), eq(supportMessages.chatId, m.chat.id), eq(supportMessages.direction, "in"), gt(supportMessages.createdAt, new Date(Date.now() - ACK_GAP_MS))))
    .limit(1);

  const ownerIds: number[] = [];
  if (bot.notifyChatId) {
    const who = `💬 ${personName(m.from)}${m.from.username ? ` (@${m.from.username})` : ""}`;
    const owner = bot.notifyChatId;
    try {
      if (m.text) {
        const sent = await api<{ message_id: number }>("sendMessage", { chat_id: owner, text: `${who}\n\n${m.text}`.slice(0, 4096) });
        ownerIds.push(sent.message_id);
      } else if (CAPTIONED.some((k) => m[k])) {
        const caption = m.caption ? `${who}\n\n${m.caption}` : who;
        const sent = await api<{ message_id: number }>("copyMessage", { chat_id: owner, from_chat_id: m.chat.id, message_id: m.message_id, caption: caption.slice(0, 1024) });
        ownerIds.push(sent.message_id);
      } else {
        // Stickers, locations and the like take no caption: the name goes just above them.
        const head = await api<{ message_id: number }>("sendMessage", { chat_id: owner, text: who });
        ownerIds.push(head.message_id);
        const sent = await api<{ message_id: number }>("copyMessage", {
          chat_id: owner,
          from_chat_id: m.chat.id,
          message_id: m.message_id,
          reply_parameters: { message_id: head.message_id, allow_sending_without_reply: true },
        });
        ownerIds.push(sent.message_id);
      }
    } catch (e) {
      // The owner may have blocked the bot: the customer's message is still kept in the dashboard.
      console.error("live chat forward failed", bot.id, (e as Error).message);
    }
  }
  const rows = (ownerIds.length ? ownerIds : [null]).map((ownerMessageId) => ({ botId: bot.id, chatId: m.chat.id, direction: "in" as const, ownerMessageId, text: preview }));
  await db.insert(supportMessages).values(rows);

  const ack = fillVariables(String(config.ack ?? ""), varsOf(m));
  if (!recent && ack.trim()) await api("sendMessage", { chat_id: m.chat.id, text: ack });
  return true;
};

/**
 * The owner replied, in their own chat with the bot, to a forwarded customer message: send the reply to that customer.
 * Returns false when the message is not such a reply, so it is handled like any other message.
 */
export async function ownerReply({ update, api, bot }: Pick<Ctx, "update" | "api" | "bot">): Promise<boolean> {
  const m = update.message;
  const to = m?.reply_to_message?.message_id;
  if (!m || !to || !bot.notifyChatId || m.chat.id !== bot.notifyChatId) return false;
  const [target] = await db
    .select({ chatId: supportMessages.chatId })
    .from(supportMessages)
    .where(and(eq(supportMessages.botId, bot.id), eq(supportMessages.ownerMessageId, to), eq(supportMessages.direction, "in")))
    .orderBy(desc(supportMessages.createdAt))
    .limit(1);
  if (!target) return false;

  try {
    await api("copyMessage", { chat_id: target.chatId, from_chat_id: m.chat.id, message_id: m.message_id });
  } catch (e) {
    const blocked = e instanceof TelegramError && e.code === 403;
    await api("sendMessage", {
      chat_id: m.chat.id,
      text: blocked
        ? "⚠️ Not delivered: this customer has blocked the bot.\n⚠️ មិនអាចផ្ញើបានទេ៖ អតិថិជននេះបានបិទ Bot។"
        : "⚠️ Not delivered, please try again.\n⚠️ ផ្ញើមិនបានទេ សូមព្យាយាមម្តងទៀត។",
      reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true },
    }).catch(() => {});
    if (!blocked) console.error("live chat reply failed", bot.id, (e as Error).message);
    return true;
  }
  await db.insert(supportMessages).values({ botId: bot.id, chatId: target.chatId, direction: "out", ownerMessageId: m.message_id, text: messagePreview(m) });
  // A small "delivered" mark on the owner's message; older Telegram clients may not show reactions, which is fine.
  await api("setMessageReaction", { chat_id: m.chat.id, message_id: m.message_id, reaction: [{ type: "emoji", emoji: "👍" }] }).catch(() => {});
  return true;
}

export const HANDLERS: Record<string, Handler | undefined> = {
  welcome,
  inline_menu: inlineMenu,
  auto_reply: autoReply,
  anti_link: antiLink,
  lead_form: leadForm,
  live_chat: liveChat,
  broadcast: undefined, // dashboard-only feature
};
