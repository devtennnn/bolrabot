import "server-only";
import type { InlineButton, TgCallbackQuery, TgMessage, TgUpdate } from "@/lib/telegram";
import { fillVariables, type Config } from "./types";

export type Ctx = {
  update: TgUpdate;
  config: Config;
  /** Calls a Bot API method with this bot's token. */
  api: <T = unknown>(method: string, params?: Record<string, unknown>) => Promise<T>;
  /** Every enabled feature of this bot, so features can work together (a welcome button opening a menu). */
  enabled: Map<string, Config>;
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

export const HANDLERS: Record<string, Handler | undefined> = {
  welcome,
  inline_menu: inlineMenu,
  auto_reply: autoReply,
  anti_link: antiLink,
  broadcast: undefined, // dashboard-only feature
};
