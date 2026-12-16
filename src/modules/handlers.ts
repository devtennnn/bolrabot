import "server-only";
import { and, asc, desc, eq, gt, gte, max, sql, TransactionRollbackError } from "drizzle-orm";
import { db } from "@/db";
import { botChats, images, leads, orders, products, supportMessages, type Cart, type ChatState, type LeadAnswer, type Order, type ProductOption } from "@/db/schema";
import { config as env } from "@/lib/config";
import { changeOrderStatus, ownerButtons, ownerOrderText, sendImage } from "@/lib/orders";
import { TelegramError, type InlineButton, type TgCallbackQuery, type TgMessage, type TgUpdate, type TgUser } from "@/lib/telegram";
import { acceptAnswer, splitChoices, type Question } from "./lead";
import {
  cartCount, cartItems, categoriesOf, MAX_CART_LINES, choiceLabel, cleanCart, optionLines, priceLabel, productQty, qtyByProduct, couponsOf, findCoupon, fill, freeOverOf, fromCents, itemLines, itemName, lineKey, money, orderTotals, SHOP_BUTTONS, shopText, totalLines, zonesOf,
  type Coupon, type Currency, type ShopText, type Zone,
} from "./shop";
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
/**
 * The reply keyboard a private chat rests on: the "🛍 Shop" button under the message box when the shop offers it,
 * otherwise none. Features that show temporary buttons (phone, choices) put this back when they finish.
 */
export function restingKeyboard(enabled: Map<string, Config>) {
  const shop = enabled.get("shop");
  if (!shop || shop.keyboardButton === false) return { remove_keyboard: true as const };
  return { keyboard: [[{ text: shopText(shop.lang).shopButton }]], resize_keyboard: true, is_persistent: true };
}

/** Shows the "🛍 Shop" button with a one-line hint, when the shop offers it. */
async function sendShopHint(enabled: Map<string, Config>, api: Ctx["api"], chatId: number) {
  const shop = enabled.get("shop");
  if (!shop || shop.keyboardButton === false) return;
  await api("sendMessage", { chat_id: chatId, text: shopText(shop.lang).keyboardHint, reply_markup: restingKeyboard(enabled) });
}

const welcome: Handler = async ({ update, config, api, enabled }) => {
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
  await sendShopHint(enabled, api, m.chat.id);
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
const leadForm: Handler = async ({ update, config, api, bot, enabled }) => {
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
    await api("sendMessage", { chat_id: m.chat.id, text: String(config.cancelled || "OK"), reply_markup: restingKeyboard(enabled) });
    return true;
  }
  if (command || SHOP_BUTTONS.includes((m.text ?? "").trim())) {
    // Any other command (or the Shop button) leaves the form and is handled as usual.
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
  await api("sendMessage", { chat_id: m.chat.id, text: done.trim() || "✅", reply_markup: restingKeyboard(enabled) });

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

/* ---------------- Shop ---------------- */
const CHECKOUT_TTL_MS = 60 * 60 * 1000;
const RECEIPT_TTL_MS = 24 * 60 * 60 * 1000;

type ShopProduct = { id: string; name: string; description: string; price: string; options: ProductOption[]; category: string; stock: number | null; imageId: string | null };

const loadProducts = (botId: string): Promise<ShopProduct[]> =>
  db
    .select({ id: products.id, name: products.name, description: products.description, price: products.price, options: products.options, category: products.category, stock: products.stock, imageId: products.imageId })
    .from(products)
    .where(and(eq(products.botId, botId), eq(products.active, true)))
    .orderBy(asc(products.createdAt));

async function loadQrId(botId: string) {
  const [qr] = await db.select({ id: images.id }).from(images).where(and(eq(images.botId, botId), eq(images.kind, "qr"))).orderBy(desc(images.createdAt)).limit(1);
  return qr?.id ?? null;
}

async function loadCart(botId: string, chatId: number, list: ShopProduct[]): Promise<Cart> {
  const [row] = await db.select({ cart: botChats.cart }).from(botChats).where(and(eq(botChats.botId, botId), eq(botChats.chatId, chatId))).limit(1);
  return cleanCart(row?.cart, list);
}
const saveCart = (botId: string, chatId: number, cart: Cart | null) =>
  db.update(botChats).set(cart ? { cart } : { cart: null, coupon: null }).where(and(eq(botChats.botId, botId), eq(botChats.chatId, chatId)));
const loadCouponCode = async (botId: string, chatId: number) =>
  (await db.select({ coupon: botChats.coupon }).from(botChats).where(and(eq(botChats.botId, botId), eq(botChats.chatId, chatId))).limit(1))[0]?.coupon ?? null;
const saveCouponCode = (botId: string, chatId: number, coupon: string | null) =>
  db.update(botChats).set({ coupon }).where(and(eq(botChats.botId, botId), eq(botChats.chatId, chatId)));

type View = { text: string; reply_markup: { inline_keyboard: InlineButton[][] } };

/**
 * The product list. When products have categories, the first view lists the categories and `group` (an index into
 * them) lists one category's products.
 */
function catalogView(list: ShopProduct[], cart: Cart, intro: string, L: ShopText, cur: Currency, group?: number, appUrl?: string): View {
  if (!list.length) return { text: L.empty, reply_markup: { inline_keyboard: [] } };
  // The Mini App (a full-screen shop inside Telegram) is offered on top of the list.
  const appRow: InlineButton[][] = appUrl ? [[{ text: L.openApp, web_app: { url: appUrl } }]] : [];
  const cats = categoriesOf(list);
  const n = cartCount(cart);
  const cartRow: InlineButton[][] = n ? [[{ text: fill(L.cart, { n }), callback_data: "s:c" }]] : [];
  const head = intro.trim() || "🛍";
  if (cats.length && (group === undefined || !(group >= 0 && group < cats.length))) {
    const kb = cats.map((c, i) => [{ text: `${c || L.other} (${list.filter((p) => p.category.trim() === c).length})`.slice(0, 64), callback_data: `s:g:${i}` }]);
    return { text: `${head}\n\n${L.categories}`, reply_markup: { inline_keyboard: [...appRow, ...kb, ...cartRow] } };
  }
  const shown = cats.length ? list.filter((p) => p.category.trim() === cats[group!]) : list;
  const kb: InlineButton[][] = shown.map((p) => [{ text: `${p.name} · ${p.stock === 0 ? L.soldOutTag : priceLabel(p, cur, L.from)}`.slice(0, 64), callback_data: `s:v:${p.id}` }]);
  if (cats.length) kb.push([{ text: L.backCategories, callback_data: "s:l" }]);
  return { text: cats.length ? `📂 ${cats[group!] || L.other}` : head, reply_markup: { inline_keyboard: [...(group === undefined ? appRow : []), ...kb, ...cartRow] } };
}

/** Where a product's "back" button goes: its category when the shop has categories, else the product list. */
function backOf(list: ShopProduct[], p: ShopProduct) {
  const i = categoriesOf(list).indexOf(p.category.trim());
  return i >= 0 ? `s:g:${i}` : "s:l";
}

/** Whether one more of a product fits its stock; the notice to show when it does not. */
function stockNotice(p: ShopProduct, cart: Cart, L: ShopText): string | null {
  if (p.stock === null || productQty(cart, p.id) < p.stock) return null;
  return p.stock === 0 ? L.soldOut : fill(L.onlyLeft, { n: p.stock });
}

/** Promo codes and delivery settings the cart and checkout need. */
type ShopExtras = { coupon?: Coupon; hasCoupons: boolean; zones: Zone[]; freeOver: number | null };

function cartView(list: ShopProduct[], cart: Cart, L: ShopText, cur: Currency, x: ShopExtras): View {
  const items = cartItems(cart, list);
  if (!items.length) return { text: L.cartEmpty, reply_markup: { inline_keyboard: [[{ text: L.menu, callback_data: "s:l" }]] } };
  const t = orderTotals(items, { coupon: x.coupon });
  const kb: InlineButton[][] = items.map((i) => [
    { text: "➖", callback_data: `s:-:${i.id}` },
    { text: `${i.qty} × ${itemName(i)}`.slice(0, 40), callback_data: "s:c" },
    { text: "➕", callback_data: `s:+:${i.id}` },
  ]);
  if (x.coupon) kb.push([{ text: fill(L.removePromo, { code: x.coupon.code }), callback_data: "s:r" }]);
  else if (x.hasCoupons) kb.push([{ text: L.promo, callback_data: "s:p" }]);
  kb.push([{ text: L.clear, callback_data: "s:e" }, { text: L.menu, callback_data: "s:l" }]);
  kb.push([{ text: fill(L.checkout, { total: money(fromCents(t.total), cur) }), callback_data: "s:k" }]);
  const notes = [
    x.coupon && !t.discount ? fill(L.promoMin, { code: x.coupon.code, min: money(fromCents(x.coupon.minTotal), cur) }) : null,
    x.freeOver != null && x.zones.some((z) => z.fee > 0) ? fill(L.freeOver, { min: money(fromCents(x.freeOver), cur) }) : null,
  ].filter(Boolean);
  const text = `${L.cartTitle}\n\n${itemLines(items, cur)}\n\n${totalLines(t, L, cur, { code: x.coupon?.code })}${notes.length ? "\n\n" + notes.join("\n") : ""}`;
  return { text, reply_markup: { inline_keyboard: kb } };
}

/** Buttons for the choices of one option group, two per row: "S · 5,000៛", "M · 7,000៛". */
function choiceRows(p: ShopProduct, sel: string, cur: Currency): InlineButton[][] {
  const g = sel.length;
  const buttons = p.options[g].choices.map((c, i) => ({ text: choiceLabel(p, g, c, cur).slice(0, 40), callback_data: `s:a:${p.id}:${sel}${i}` }));
  const rows: InlineButton[][] = [];
  for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
  return rows;
}

/** After the first choice: what was picked so far, the next option's choices, and a way back. */
function pickerKeyboard(p: ShopProduct, sel: string, L: ShopText, cur: Currency) {
  const picked = [...sel].map((d, g) => p.options[g].choices[Number(d)]?.label ?? "").join(", ");
  const head = fill(L.picked, { choices: picked, name: p.options[sel.length].name });
  return { inline_keyboard: [[{ text: head.slice(0, 64), callback_data: "s:n" }], ...choiceRows(p, sel, cur), [{ text: "⬅️", callback_data: `s:b:${p.id}` }]] };
}

/**
 * The buttons under a product. A product with options shows its first option's choices right away (one tap to add
 * a size); `added` names what was just put in the cart, as a button to the cart.
 */
const productKeyboard = (p: ShopProduct, cart: Cart, L: ShopText, cur: Currency, back = "s:l", added?: string) => {
  const n = cartCount(cart);
  const rows: InlineButton[][] = [];
  if (added) rows.push([{ text: fill(L.addedItem, { item: added }).slice(0, 64), callback_data: "s:c" }]);
  if (p.stock === 0) rows.push([{ text: L.soldOut, callback_data: "s:n" }]);
  else if (p.options.length) rows.push([{ text: fill(L.choose, { name: p.options[0].name }).slice(0, 64), callback_data: "s:n" }], ...choiceRows(p, "", cur));
  else rows.push([{ text: L.addToCart, callback_data: `s:a:${p.id}` }]);
  rows.push([{ text: L.menu, callback_data: back }, ...(n ? [{ text: fill(L.cart, { n }), callback_data: "s:c" }] : [])]);
  return { inline_keyboard: rows };
};

const phoneKeyboard = (L: ShopText) => ({ keyboard: [[{ text: L.phoneButton, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true });
const addressKeyboard = (L: ShopText) => ({ keyboard: [[{ text: L.locationButton, request_location: true }]], resize_keyboard: true, one_time_keyboard: true });

/** The Mini App shop's address, unless the owner switched it off. */
export const miniAppUrl = (botId: string, config: Config) => (config.miniApp === false ? undefined : `${env.appUrl()}/shop/${botId}`);

/**
 * The Mini App's "continue" button: its cart becomes the customer's chat cart, and the bot shows it with the usual
 * checkout button, so delivery, promo codes, payment and the owner's order message work exactly as in the chat.
 */
export async function sendMiniAppCart(botId: string, config: Config, api: Ctx["api"], user: { id: number; first_name: string; last_name?: string; username?: string }, raw: unknown): Promise<boolean> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || Object.keys(raw).length > MAX_CART_LINES) return false;
  const L = shopText(config.lang);
  const cur: Currency = config.currency === "KHR" ? "KHR" : "USD";
  const list = await loadProducts(botId);
  const cart = cleanCart(raw as Cart, list);
  if (!cartCount(cart)) return false;
  const title = [user.first_name, user.last_name].filter(Boolean).join(" ").slice(0, 200);
  await db.insert(botChats).values({ botId, chatId: user.id, type: "private", title, username: user.username ?? null }).onConflictDoNothing();
  await saveCart(botId, user.id, cart);
  const extras: ShopExtras = { coupon: findCoupon(config, await loadCouponCode(botId, user.id)), hasCoupons: couponsOf(config).length > 0, zones: zonesOf(config), freeOver: freeOverOf(config) };
  const view = cartView(list, cart, L, cur, extras);
  await api("sendMessage", { chat_id: user.id, text: `${L.appCartSent}\n\n${view.text}`.slice(0, 4096), reply_markup: view.reply_markup });
  return true;
}

/**
 * A product list, cart and checkout inside the chat. Customers pay with the owner's own bank KHQR (then send a
 * screenshot the owner checks) or cash on delivery. The owner handles each order with buttons in their own chat.
 */
const shop: Handler = async ({ update, config, api, bot, enabled }) => {
  const L = shopText(config.lang);
  const cur: Currency = config.currency === "KHR" ? "KHR" : "USD";
  const cmd = normCommand(config.command) || "shop";
  const intro = String(config.intro ?? "");
  const zones = zonesOf(config);
  const freeOver = freeOverOf(config);
  const hasCoupons = couponsOf(config).length > 0;
  const appUrl = miniAppUrl(bot.id, config);
  const extrasFor = async (chatId: number): Promise<ShopExtras> => ({ coupon: findCoupon(config, await loadCouponCode(bot.id, chatId)), hasCoupons, zones, freeOver });
  /** The delivery area of a checkout: the one picked, or the only one there is. */
  const zoneOf = (state: { zone?: number }) => (zones.length === 1 ? zones[0] : state.zone !== undefined ? zones[state.zone] : undefined);
  const zoneButtons = () => ({
    inline_keyboard: zones.map((z, i) => [{ text: `${z.name} · ${z.fee ? money(fromCents(z.fee), cur) : L.free}`.slice(0, 64), callback_data: `s:z:${i}` }]),
  });
  /** After the phone (and address): the delivery area when there are several, else the summary and payment. */
  const afterContact = async (chatId: number, from: TgUser, state: Extract<ChatState, { form: "checkout" }>) => {
    if (zones.length > 1) {
      await saveState(bot.id, chatId, { ...state, step: "zone", at: Date.now() });
      await api("sendMessage", { chat_id: chatId, text: L.askZone, reply_markup: zoneButtons() });
      return;
    }
    await toPayment(chatId, from, state);
  };

  /** Shows a view in place of a text message, or as a new message under a photo. */
  const show = async (q: TgCallbackQuery, view: View) => {
    const msg = q.message!;
    if (msg.text !== undefined) await api("editMessageText", { chat_id: msg.chat.id, message_id: msg.message_id, ...view }).catch(() => {});
    else await api("sendMessage", { chat_id: msg.chat.id, ...view });
  };

  const placeOrder = async (chatId: number, from: TgUser, state: Extract<ChatState, { form: "checkout" }>, method: "khqr" | "cod", qrId: string | null) => {
    const list = await loadProducts(bot.id);
    const items = cartItems(await loadCart(bot.id, chatId, list), list);
    if (!items.length) {
      await saveState(bot.id, chatId, null);
      await api("sendMessage", { chat_id: chatId, text: L.cartEmpty, reply_markup: restingKeyboard(enabled) });
      return;
    }
    const coupon = findCoupon(config, await loadCouponCode(bot.id, chatId));
    const zone = zoneOf(state);
    const t = orderTotals(items, { zone, freeOver, coupon });
    const extras =
      t.discount || zone
        ? {
            subtotal: fromCents(t.subtotal),
            ...(zone ? { delivery: { zone: zone.name, fee: fromCents(t.delivery) } } : {}),
            ...(t.discount && coupon ? { discount: { code: coupon.code, amount: fromCents(t.discount) } } : {}),
          }
        : null;
    const values = {
      botId: bot.id,
      chatId,
      name: personName(from),
      username: from.username ?? null,
      phone: state.phone ?? "",
      address: state.address ?? "",
      items,
      total: fromCents(t.total),
      extras,
      currency: cur,
      payment: method,
      status: method === "khqr" ? ("awaiting_payment" as const) : ("new" as const),
    };
    // Take the items from stock and save the order together: if one product no longer has enough, nothing changes.
    const counted = [...qtyByProduct(items)].filter(([pid]) => list.find((p) => p.id === pid)?.stock !== null);
    const result = await db.transaction(async (tx) => {
      const soldOut: string[] = [];
      for (const [pid, qty] of counted) {
        const [left] = await tx
          .update(products)
          .set({ stock: sql`${products.stock} - ${qty}` })
          .where(and(eq(products.id, pid), eq(products.botId, bot.id), gte(products.stock, qty)))
          .returning({ stock: products.stock, name: products.name });
        if (!left) {
          tx.rollback();
          return null;
        }
        if (left.stock === 0) soldOut.push(left.name);
      }
      let order: Order | undefined;
      for (let attempt = 0; !order && attempt < 3; attempt++) {
        const [last] = await tx.select({ n: max(orders.number) }).from(orders).where(eq(orders.botId, bot.id));
        // Two orders at the same moment may pick the same number: the unique index refuses one, which then retries.
        [order] = await tx.insert(orders).values({ ...values, stockTaken: counted.length > 0, number: (last?.n ?? 0) + 1 }).onConflictDoNothing().returning();
      }
      if (!order) throw new Error("could not number the order");
      return { order, soldOut };
    }).catch((e) => {
      if (e instanceof TransactionRollbackError) return null;
      throw e;
    });
    if (!result) {
      // Someone else bought the last ones meanwhile: say what is left and let the customer change the cart.
      const fresh = await loadProducts(bot.id);
      const short = counted.map(([pid, qty]) => ({ p: fresh.find((x) => x.id === pid), qty })).find(({ p, qty }) => !p || (p.stock ?? 0) < qty);
      await saveState(bot.id, chatId, null);
      await api("sendMessage", {
        chat_id: chatId,
        text: fill(L.stockChanged, { n: Math.max(0, short?.p?.stock ?? 0), name: short?.p?.name ?? items[0].name }),
        reply_markup: restingKeyboard(enabled),
      });
      await api("sendMessage", { chat_id: chatId, ...cartView(fresh, await loadCart(bot.id, chatId, fresh), L, cur, await extrasFor(chatId)) });
      return;
    }
    const { order, soldOut } = result;
    await saveCart(bot.id, chatId, null);
    await saveState(bot.id, chatId, method === "khqr" ? { form: "receipt", orderId: order.id, at: Date.now() } : null);

    if (bot.notifyChatId) {
      const sent = await api<{ message_id: number }>("sendMessage", { chat_id: bot.notifyChatId, text: ownerOrderText(order, L), reply_markup: ownerButtons(order, L) }).catch((e) => {
        console.error("order owner notify", bot.id, (e as Error).message);
        return null;
      });
      if (sent?.message_id) await db.update(orders).set({ ownerMessageId: sent.message_id }).where(eq(orders.id, order.id));
      for (const name of soldOut) await api("sendMessage", { chat_id: bot.notifyChatId, text: fill(L.owner.soldOut, { name }) }).catch(() => {});
    }
    const total = money(order.total, cur);
    if (method === "khqr" && qrId) await sendImage(api, chatId, qrId, { caption: fill(L.khqrCaption, { n: order.number, total }) });
    else await api("sendMessage", { chat_id: chatId, text: fill(L.codPlaced, { n: order.number, total }) });
  };

  /** After phone (and address): the summary, then the payment choice or the order itself. */
  const toPayment = async (chatId: number, from: TgUser, state: Extract<ChatState, { form: "checkout" }>) => {
    const list = await loadProducts(bot.id);
    const items = cartItems(await loadCart(bot.id, chatId, list), list);
    const details = [state.phone && `📱 ${L.phone}: ${state.phone}`, state.address && `📍 ${L.address}: ${state.address}`].filter(Boolean).join("\n");
    const coupon = findCoupon(config, await loadCouponCode(bot.id, chatId));
    const zone = zoneOf(state);
    const t = orderTotals(items, { zone, freeOver, coupon });
    await api("sendMessage", {
      chat_id: chatId,
      text: `${L.summary}\n\n${itemLines(items, cur)}\n\n${totalLines(t, L, cur, { zone: zone?.name, code: coupon?.code })}${details ? "\n\n" + details : ""}`,
      reply_markup: restingKeyboard(enabled),
    });
    const qrId = config.payKhqr === false ? null : await loadQrId(bot.id);
    const methods = [...(qrId ? (["khqr"] as const) : []), ...(config.payCod !== false ? (["cod"] as const) : [])];
    if (!methods.length) {
      await saveState(bot.id, chatId, null);
      await api("sendMessage", { chat_id: chatId, text: L.noQr });
      return;
    }
    if (methods.length === 1) return placeOrder(chatId, from, state, methods[0], qrId);
    await saveState(bot.id, chatId, { ...state, step: "pay", at: Date.now() });
    await api("sendMessage", {
      chat_id: chatId,
      text: L.askPay,
      reply_markup: { inline_keyboard: [[{ text: L.payKhqr, callback_data: "s:m:khqr" }], [{ text: L.payCod, callback_data: "s:m:cod" }]] },
    });
  };

  const q = update.callback_query;
  if (q) {
    const data = q.data ?? "";
    const msg = q.message;
    if (!msg) return false;
    // A Welcome or Menu button set to open this shop's command.
    if (/^[mn]:/.test(data) && data.slice(2) === cmd) {
      if (msg.chat.type !== "private") return false;
      await api("answerCallbackQuery", { callback_query_id: q.id });
      const list = await loadProducts(bot.id);
      const view = catalogView(list, await loadCart(bot.id, msg.chat.id, list), intro, L, cur, undefined, appUrl);
      if (data.startsWith("n:")) await show(q, view);
      else await api("sendMessage", { chat_id: msg.chat.id, ...view });
      return true;
    }
    if (!data.startsWith("s:")) return false;
    const [, op, arg, id] = data.split(":");

    // The owner's buttons on an order, only from the owner's own chat.
    if (op === "o") {
      if (msg.chat.id !== bot.notifyChatId) {
        await api("answerCallbackQuery", { callback_query_id: q.id });
        return true;
      }
      const action = ({ c: "confirm", d: "done", x: "cancel" } as const)[arg as "c" | "d" | "x"];
      const [order] = action && id ? await db.select().from(orders).where(and(eq(orders.id, id), eq(orders.botId, bot.id))).limit(1) : [];
      const updated = order ? await changeOrderStatus(api, order, action, L, bot.notifyChatId) : null;
      await api("answerCallbackQuery", {
        callback_query_id: q.id,
        text: updated ? fill(L.owner.updated, { n: updated.number, status: L.owner.status[updated.status] }) : L.owner.already,
      });
      // The tapped message may be the payment screenshot rather than the order message: update its buttons too.
      const current = updated ?? order;
      if (current && msg.message_id !== current.ownerMessageId)
        await api("editMessageReplyMarkup", { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: ownerButtons(current, L) }).catch(() => {});
      return true;
    }

    // "a" and "k" answer with a short notice of their own.
    if (op !== "a" && op !== "k") await api("answerCallbackQuery", { callback_query_id: q.id }).catch(() => {});
    if (msg.chat.type !== "private") return true;
    const chatId = msg.chat.id;
    const list = await loadProducts(bot.id);
    const cart = await loadCart(bot.id, chatId, list);
    const product = arg ? list.find((p) => p.id === arg) : undefined;

    switch (op) {
      case "l":
      case "g": {
        if (msg.text === undefined) await api("deleteMessage", { chat_id: chatId, message_id: msg.message_id }).catch(() => {});
        await show(q, catalogView(list, cart, intro, L, cur, op === "g" ? Number(arg) : undefined, appUrl));
        return true;
      }
      case "v": {
        if (!product) {
          await show(q, catalogView(list, cart, intro, L, cur, undefined, appUrl));
          return true;
        }
        const opts = optionLines(product, cur).join("\n");
        const left = product.stock === 0 ? `\n${L.soldOut}` : product.stock !== null && product.stock <= 5 ? `\n⏳ ${fill(L.onlyLeft, { n: product.stock })}` : "";
        const caption = `${product.name}\n${priceLabel(product, cur, L.from)}${left}${product.description ? "\n\n" + product.description : ""}${opts ? "\n\n" + opts : ""}`;
        const sent = product.imageId
          ? await sendImage(api, chatId, product.imageId, { caption: caption.slice(0, 1024), reply_markup: productKeyboard(product, cart, L, cur, backOf(list, product)) }).catch(() => null)
          : null;
        if (!sent) await show(q, { text: caption, reply_markup: productKeyboard(product, cart, L, cur, backOf(list, product)) });
        return true;
      }
      case "a": {
        if (!product) {
          await api("answerCallbackQuery", { callback_query_id: q.id, text: L.unavailable });
          return true;
        }
        const full = stockNotice(product, cart, L);
        if (full) {
          await api("answerCallbackQuery", { callback_query_id: q.id, text: full });
          return true;
        }
        const sel = (id ?? "").replace(/\D/g, "");
        if (sel.length < product.options.length) {
          // Pick the options first, one group at a time, on the product's own message.
          await api("answerCallbackQuery", { callback_query_id: q.id });
          const markup = sel ? pickerKeyboard(product, sel, L, cur) : productKeyboard(product, cart, L, cur, backOf(list, product));
          await api("editMessageReplyMarkup", { chat_id: chatId, message_id: msg.message_id, reply_markup: markup }).catch(() => {});
          return true;
        }
        const key = lineKey(product.id, sel.slice(0, product.options.length));
        if (!cleanCart({ [key]: 1 }, [product])[key]) {
          await api("answerCallbackQuery", { callback_query_id: q.id, text: L.unavailable });
          return true;
        }
        cart[key] = Math.min(99, (cart[key] ?? 0) + 1);
        await saveCart(bot.id, chatId, cart);
        await api("answerCallbackQuery", { callback_query_id: q.id, text: `${L.added} · ${fill(L.cart, { n: cartCount(cart) })}` });
        const picked = [...sel.slice(0, product.options.length)].map((d, g) => product.options[g].choices[Number(d)].label).join(", ");
        const added = picked ? `${product.name} (${picked})` : product.name;
        await api("editMessageReplyMarkup", { chat_id: chatId, message_id: msg.message_id, reply_markup: productKeyboard(product, cart, L, cur, backOf(list, product), added) }).catch(() => {});
        return true;
      }
      case "b": {
        if (product) await api("editMessageReplyMarkup", { chat_id: chatId, message_id: msg.message_id, reply_markup: productKeyboard(product, cart, L, cur, backOf(list, product)) }).catch(() => {});
        return true;
      }
      case "+":
      case "-": {
        // arg is the cart line ("<product id>~<choices>").
        // ➕ also works on a line just removed (its button may still be on screen), if it still matches a product.
        const lineProduct = arg ? list.find((p) => p.id === arg.split("~")[0]) : undefined;
        if (op === "+" && lineProduct && stockNotice(lineProduct, cart, L)) {
          await api("answerCallbackQuery", { callback_query_id: q.id, text: stockNotice(lineProduct, cart, L)! }).catch(() => {});
        } else if (arg && (cart[arg] || (op === "+" && cleanCart({ [arg]: 1 }, list)[arg]))) {
          const qty = (cart[arg] ?? 0) + (op === "+" ? 1 : -1);
          if (qty > 0) cart[arg] = Math.min(99, qty);
          else delete cart[arg];
          await saveCart(bot.id, chatId, cart);
        }
        await show(q, cartView(list, cart, L, cur, await extrasFor(chatId)));
        return true;
      }
      case "c":
        await show(q, cartView(list, cart, L, cur, await extrasFor(chatId)));
        return true;
      case "p":
        await saveState(bot.id, chatId, { form: "coupon", at: Date.now() });
        await api("sendMessage", { chat_id: chatId, text: L.askPromo, reply_markup: { force_reply: true, input_field_placeholder: "CODE" } });
        return true;
      case "r":
        await saveCouponCode(bot.id, chatId, null);
        await show(q, cartView(list, cart, L, cur, await extrasFor(chatId)));
        return true;
      case "z": {
        const state = await loadState(bot.id, chatId);
        const zone = Number(arg);
        if (state?.form !== "checkout" || state.step !== "zone" || !zones[zone]) return true;
        await api("editMessageReplyMarkup", { chat_id: chatId, message_id: msg.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
        await toPayment(chatId, q.from, { ...state, zone });
        return true;
      }
      case "e":
        await saveCart(bot.id, chatId, null);
        await show(q, catalogView(list, {}, intro, L, cur, undefined, appUrl));
        return true;
      case "k": {
        if (!cartCount(cart)) {
          await api("answerCallbackQuery", { callback_query_id: q.id, text: L.cartEmpty });
          return true;
        }
        await api("answerCallbackQuery", { callback_query_id: q.id });
        await saveState(bot.id, chatId, { form: "checkout", step: "phone", at: Date.now() });
        await api("sendMessage", { chat_id: chatId, text: L.askPhone, reply_markup: phoneKeyboard(L) });
        return true;
      }
      case "m": {
        const state = await loadState(bot.id, chatId);
        if (state?.form !== "checkout" || state.step !== "pay" || (arg !== "khqr" && arg !== "cod")) return true;
        await api("editMessageReplyMarkup", { chat_id: chatId, message_id: msg.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
        await placeOrder(chatId, q.from, state, arg, arg === "khqr" ? await loadQrId(bot.id) : null);
        return true;
      }
    }
    return true;
  }

  const m = update.message;
  if (!m?.from || m.chat.type !== "private") return false;
  const command = commandOf(m.text);
  const payload = command === "start" ? (m.text ?? "").trim().split(/\s+/)[1]?.toLowerCase() : undefined;
  // Plain /start: offer the Shop button, unless the Welcome message (which runs next) already does.
  if (command === "start" && !payload && !String(enabled.get("welcome")?.text ?? "").trim()) {
    await sendShopHint(enabled, api, m.chat.id);
    return false;
  }
  if (command === cmd || payload === cmd || SHOP_BUTTONS.includes((m.text ?? "").trim())) {
    // The button press leaves any checkout in progress, like a command would.
    if (!command) await saveState(bot.id, m.chat.id, null);
    const list = await loadProducts(bot.id);
    await api("sendMessage", { chat_id: m.chat.id, ...catalogView(list, await loadCart(bot.id, m.chat.id, list), intro, L, cur, undefined, appUrl) });
    return true;
  }

  const state = await loadState(bot.id, m.chat.id);
  if (state?.form === "coupon") {
    await saveState(bot.id, m.chat.id, null);
    if (command || Date.now() - state.at > CHECKOUT_TTL_MS || !m.text) return false;
    const coupon = findCoupon(config, m.text);
    const list = await loadProducts(bot.id);
    const cart = await loadCart(bot.id, m.chat.id, list);
    if (!coupon) {
      await api("sendMessage", { chat_id: m.chat.id, text: L.promoBad, reply_markup: restingKeyboard(enabled) });
    } else {
      await saveCouponCode(bot.id, m.chat.id, coupon.code);
      const t = orderTotals(cartItems(cart, list), { coupon });
      if (t.discount) await api("sendMessage", { chat_id: m.chat.id, text: fill(L.promoApplied, { code: coupon.code, amount: money(fromCents(t.discount), cur) }), reply_markup: restingKeyboard(enabled) });
    }
    await api("sendMessage", { chat_id: m.chat.id, ...cartView(list, cart, L, cur, await extrasFor(m.chat.id)) });
    return true;
  }
  if (state?.form === "checkout") {
    if (Date.now() - state.at > CHECKOUT_TTL_MS) {
      await saveState(bot.id, m.chat.id, null);
      return false;
    }
    if (command === "cancel") {
      await saveState(bot.id, m.chat.id, null);
      await api("sendMessage", { chat_id: m.chat.id, text: fill(L.cancelledCheckout, { cmd }), reply_markup: restingKeyboard(enabled) });
      return true;
    }
    if (command) {
      await saveState(bot.id, m.chat.id, null);
      return false;
    }
    if (state.step === "phone") {
      const phone = acceptAnswer({ text: "", type: "phone" }, m);
      if (phone === null) {
        await api("sendMessage", { chat_id: m.chat.id, text: L.badPhone, reply_markup: phoneKeyboard(L) });
        return true;
      }
      if (config.askAddress !== false) {
        await saveState(bot.id, m.chat.id, { form: "checkout", step: "address", phone, at: Date.now() });
        await api("sendMessage", { chat_id: m.chat.id, text: L.askAddress, reply_markup: addressKeyboard(L) });
        return true;
      }
      await afterContact(m.chat.id, m.from, { ...state, phone });
      return true;
    }
    if (state.step === "address") {
      const loc = m.location as { latitude?: number; longitude?: number } | undefined;
      const address = loc?.latitude !== undefined ? `https://maps.google.com/?q=${loc.latitude},${loc.longitude}` : (m.text ?? "").trim().slice(0, 500);
      if (!address) {
        await api("sendMessage", { chat_id: m.chat.id, text: L.askAddress, reply_markup: addressKeyboard(L) });
        return true;
      }
      await afterContact(m.chat.id, m.from, { ...state, address });
      return true;
    }
    if (state.step === "zone") {
      await api("sendMessage", { chat_id: m.chat.id, text: L.askZone, reply_markup: zoneButtons() });
      return true;
    }
    // Waiting for the payment choice: show the buttons again.
    await api("sendMessage", {
      chat_id: m.chat.id,
      text: L.askPay,
      reply_markup: { inline_keyboard: [[{ text: L.payKhqr, callback_data: "s:m:khqr" }], [{ text: L.payCod, callback_data: "s:m:cod" }]] },
    });
    return true;
  }

  if (state?.form === "receipt") {
    const [order] = await db.select().from(orders).where(and(eq(orders.id, state.orderId), eq(orders.botId, bot.id))).limit(1);
    if (!order || !["awaiting_payment", "verifying"].includes(order.status) || Date.now() - state.at > RECEIPT_TTL_MS) {
      await saveState(bot.id, m.chat.id, null);
      return false;
    }
    if (command) {
      // The order stays open: the owner can still confirm it once the customer pays.
      await saveState(bot.id, m.chat.id, null);
      if (command !== "cancel") return false;
      await api("sendMessage", { chat_id: m.chat.id, text: "👍" });
      return true;
    }
    if (!m.photo && !m.document) {
      await api("sendMessage", { chat_id: m.chat.id, text: fill(L.askReceipt, { n: order.number }) });
      return true;
    }
    await saveState(bot.id, m.chat.id, null);
    const [updated] = await db.update(orders).set({ status: "verifying", updatedAt: new Date() }).where(eq(orders.id, order.id)).returning();
    if (bot.notifyChatId) {
      const owner = bot.notifyChatId;
      await api("copyMessage", {
        chat_id: owner,
        from_chat_id: m.chat.id,
        message_id: m.message_id,
        caption: fill(L.owner.receipt, { n: order.number, total: money(order.total, cur) }),
        reply_markup: ownerButtons(updated, L),
        ...(order.ownerMessageId ? { reply_parameters: { message_id: order.ownerMessageId, allow_sending_without_reply: true } } : {}),
      }).catch((e) => console.error("receipt forward", bot.id, (e as Error).message));
      if (order.ownerMessageId)
        await api("editMessageText", { chat_id: owner, message_id: order.ownerMessageId, text: ownerOrderText(updated, L), reply_markup: ownerButtons(updated, L) }).catch(() => {});
    }
    await api("sendMessage", { chat_id: m.chat.id, text: fill(L.receiptThanks, { n: order.number }) });
    return true;
  }
  return false;
};

export const HANDLERS: Record<string, Handler | undefined> = {
  welcome,
  inline_menu: inlineMenu,
  auto_reply: autoReply,
  anti_link: antiLink,
  lead_form: leadForm,
  shop,
  live_chat: liveChat,
  broadcast: undefined, // dashboard-only feature
};
