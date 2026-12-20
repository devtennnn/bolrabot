import {
  bigint,
  customType,
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Null for accounts created by signing in with Telegram. */
  email: text("email").unique(),
  name: text("name").notNull().default(""),
  /** Null when the account has no password (Telegram sign-in only). */
  passwordHash: text("password_hash"),
  telegramId: bigint("telegram_id", { mode: "number" }).unique(),
  telegramUsername: text("telegram_username"),
  role: text("role", { enum: ["user", "admin"] }).notNull().default("user"),
  status: text("status", { enum: ["active", "suspended"] }).notNull().default("active"),
  /** starter, pro or business (src/lib/plans.ts). Trials run on pro. */
  plan: text("plan").notNull().default("pro"),
  planUntil: ts("plan_until"),
  createdAt: ts("created_at").notNull().defaultNow(),
  lastLoginAt: ts("last_login_at"),
});

export const bots = pgTable(
  "bots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    tgBotId: bigint("tg_bot_id", { mode: "number" }).notNull(),
    username: text("username").notNull(),
    name: text("name").notNull(),
    tokenEnc: text("token_enc").notNull(),
    webhookSecret: text("webhook_secret").notNull(),
    status: text("status", { enum: ["active", "paused", "error"] }).notNull().default("active"),
    lastError: text("last_error"),
    updatesCount: integer("updates_count").notNull().default(0),
    lastUpdateAt: ts("last_update_at"),
    /** The owner's private chat with this bot, linked from the dashboard; receives notifications such as new leads. */
    notifyChatId: bigint("notify_chat_id", { mode: "number" }),
    /** Fingerprint of the commands and descriptions last sent to Telegram, so they are only sent again when they change. */
    menuHash: text("menu_hash"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("bots_tg_bot_id").on(t.tgBotId), index("bots_user").on(t.userId)],
);

export const botModules = pgTable(
  "bot_modules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    botId: uuid("bot_id").notNull().references(() => bots.id, { onDelete: "cascade" }),
    moduleId: text("module_id").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    installedAt: ts("installed_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("bot_modules_bot_module").on(t.botId, t.moduleId)],
);

/** Every chat that has talked to a bot: the audience for broadcasts and the source of stats. */
export const botChats = pgTable(
  "bot_chats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    botId: uuid("bot_id").notNull().references(() => bots.id, { onDelete: "cascade" }),
    chatId: bigint("chat_id", { mode: "number" }).notNull(),
    type: text("type").notNull(),
    title: text("title").notNull().default(""),
    username: text("username"),
    blocked: boolean("blocked").notNull().default(false),
    /** A conversation in progress with this chat, e.g. which lead-form question comes next. */
    state: jsonb("state").$type<ChatState>(),
    /** Shop: product id → quantity in this customer's cart. */
    cart: jsonb("cart").$type<Cart>(),
    /** Shop: the promo code this customer applied to their cart. */
    coupon: text("coupon"),
    firstSeen: ts("first_seen").notNull().defaultNow(),
    lastSeen: ts("last_seen").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("bot_chats_bot_chat").on(t.botId, t.chatId)],
);

export type LeadAnswer = { q: string; a: string };
/** Shop: cart line → quantity. A line is a product id, or "<product id>~<choice per option group>" (e.g. "…~10"). */
export type Cart = Record<string, number>;
export type ChatState =
  | { form: "lead"; step: number; answers: LeadAnswer[]; at: number }
  | { form: "checkout"; step: "phone" | "address" | "zone" | "pay"; phone?: string; address?: string; zone?: number; at: number }
  | { form: "coupon"; at: number }
  | { form: "receipt"; orderId: string; at: number };

/** Answers collected by the Lead Form feature. */
export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    botId: uuid("bot_id").notNull().references(() => bots.id, { onDelete: "cascade" }),
    chatId: bigint("chat_id", { mode: "number" }).notNull(),
    name: text("name").notNull().default(""),
    username: text("username"),
    answers: jsonb("answers").$type<LeadAnswer[]>().notNull().default([]),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("leads_bot_time").on(t.botId, t.createdAt)],
);

/**
 * Live Chat: one row per customer message forwarded to the owner ("in") and per owner answer sent back ("out").
 * ownerMessageId is the message in the owner's chat, so a reply to it can be routed back to the right customer.
 */
export const supportMessages = pgTable(
  "support_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    botId: uuid("bot_id").notNull().references(() => bots.id, { onDelete: "cascade" }),
    chatId: bigint("chat_id", { mode: "number" }).notNull(),
    direction: text("direction", { enum: ["in", "out"] }).notNull(),
    ownerMessageId: bigint("owner_message_id", { mode: "number" }),
    text: text("text").notNull().default(""),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("support_bot_owner_msg").on(t.botId, t.ownerMessageId), index("support_bot_time").on(t.botId, t.createdAt)],
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    botId: uuid("bot_id").references(() => bots.id, { onDelete: "set null" }),
    actor: text("actor", { enum: ["user", "admin", "system", "bot"] }).notNull(),
    action: text("action").notNull(),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("activity_user_time").on(t.userId, t.createdAt), index("activity_time").on(t.createdAt)],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    reference: text("reference").notNull().unique(),
    provider: text("provider", { enum: ["khqrpay", "dev"] }).notNull(),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("USD"),
    /** The plan this payment buys. */
    plan: text("plan").notNull().default("pro"),
    days: integer("days").notNull(),
    status: text("status", { enum: ["pending", "paid", "expired", "failed"] }).notNull().default("pending"),
    kpPaymentId: text("kp_payment_id").unique(),
    qrString: text("qr_string"),
    checkoutUrl: text("checkout_url"),
    expiresAt: ts("expires_at").notNull(),
    paidAt: ts("paid_at"),
    /** When the plan runs until after this payment was applied: the end of the period it bought. */
    validUntil: ts("valid_until"),
    /** The site language at checkout, for the Telegram receipt. */
    locale: text("locale").notNull().default("km"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("payments_user").on(t.userId, t.createdAt)],
);

/** KHQRPay webhook event ids already processed: retries repeat the id, so this de-duplicates them. */
export const paymentEvents = pgTable("payment_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  paymentId: text("payment_id"),
  result: text("result"),
  receivedAt: ts("received_at").notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Bot = typeof bots.$inferSelect;
export type BotModule = typeof botModules.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type ActivityLog = typeof activityLogs.$inferSelect;
/* ---------------- Shop ---------------- */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

/** Pictures the bot sends: product photos and the owner's bank KHQR. Served at /api/img/<id> for Telegram to fetch. */
export const images = pgTable(
  "images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    botId: uuid("bot_id").notNull().references(() => bots.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["product", "qr"] }).notNull(),
    mime: text("mime").notNull(),
    /** The picture itself; null once it lives in the R2 bucket (on Cloudflare). */
    data: bytea("data"),
    /** Telegram's id for the uploaded copy, so later sends do not upload it again. */
    tgFileId: text("tg_file_id"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("images_bot_kind").on(t.botId, t.kind)],
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    botId: uuid("bot_id").notNull().references(() => bots.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    price: numeric("price", { precision: 12, scale: 2 }).notNull(),
    /** Choices the customer picks when adding it, such as size or sugar level. */
    options: jsonb("options").$type<ProductOption[]>().notNull().default([]),
    /** Groups products in the bot's shop ("Drinks", "Pastries"). Empty: no group. */
    category: text("category").notNull().default(""),
    /** How many are left; null when the owner does not count stock. */
    stock: integer("stock"),
    imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
    active: boolean("active").notNull().default(true),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("products_bot").on(t.botId, t.createdAt)],
);

/** An option group of a product: "Size" with "S", "M", "L +1" (the extra is added to the product's price). */
export type ProductOption = { name: string; choices: { label: string; extra: string }[] };
/** price is the unit price including the chosen options; options lists the chosen labels ("M, 50%"). */
export type OrderItem = { id: string; name: string; price: string; qty: number; options?: string };
/** How an order's total was made, when it has more than its items. Amounts like "2.50". */
export type OrderExtras = { subtotal: string; delivery?: { zone: string; fee: string }; discount?: { code: string; amount: string } };
export const ORDER_STATUSES = ["new", "awaiting_payment", "verifying", "confirmed", "done", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    botId: uuid("bot_id").notNull().references(() => bots.id, { onDelete: "cascade" }),
    /** Order number shown to people: 1, 2, 3… per bot. */
    number: integer("number").notNull(),
    chatId: bigint("chat_id", { mode: "number" }).notNull(),
    name: text("name").notNull().default(""),
    username: text("username"),
    phone: text("phone").notNull().default(""),
    address: text("address").notNull().default(""),
    items: jsonb("items").$type<OrderItem[]>().notNull(),
    total: numeric("total", { precision: 12, scale: 2 }).notNull(),
    extras: jsonb("extras").$type<OrderExtras>(),
    /** Whether placing the order took its items from stock (given back if it is cancelled). */
    stockTaken: boolean("stock_taken").notNull().default(false),
    currency: text("currency").notNull(),
    payment: text("payment", { enum: ["khqr", "cod"] }).notNull(),
    status: text("status", { enum: ORDER_STATUSES }).notNull(),
    /** The order message in the owner's chat, edited as the status changes. */
    ownerMessageId: bigint("owner_message_id", { mode: "number" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("orders_bot_number").on(t.botId, t.number), index("orders_bot_time").on(t.botId, t.createdAt)],
);

export type Lead = typeof leads.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type SupportMessage = typeof supportMessages.$inferSelect;

/** Platform-wide settings set from the admin panel, such as the Telegram sign-in bot. */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/**
 * One "Sign in with Telegram" attempt. The browser holds a secret in a cookie; the person confirms in the sign-in
 * bot, which fills in their Telegram account; the browser then exchanges the approved request for a session.
 * With userId set it links Telegram to that signed-in account instead.
 */
export const loginRequests = pgTable("login_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  tokenHash: text("token_hash").notNull().unique(),
  browserHash: text("browser_hash").notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  locale: text("locale").notNull().default("km"),
  device: text("device").notNull().default(""),
  status: text("status", { enum: ["pending", "approved", "denied", "used"] }).notNull().default("pending"),
  telegramId: bigint("telegram_id", { mode: "number" }),
  telegramName: text("telegram_name"),
  telegramUsername: text("telegram_username"),
  createdAt: ts("created_at").notNull().defaultNow(),
  expiresAt: ts("expires_at").notNull(),
});
export type LoginRequest = typeof loginRequests.$inferSelect;

/** One failed sign-in or one sign-up, keyed by "signin:email:<email>", "signin:ip:<ip>" or "signup:ip:<ip>". Used to slow down guessing. */
export const authAttempts = pgTable(
  "auth_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    key: text("key").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("auth_attempts_key_idx").on(t.key, t.createdAt)],
);

/**
 * Messages between a KHGRAM customer and KHGRAM support (the platform's own help desk, not a bot's live chat).
 * Customers write from the Help page or to the sign-in bot; admins answer by replying in Telegram or on /admin/support.
 */
export const helpMessages = pgTable(
  "help_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    /** in: from the customer; out: support's answer. */
    direction: text("direction", { enum: ["in", "out"] }).notNull(),
    text: text("text").notNull().default(""),
    /** photo, document, video… when the message carried a file (Telegram only; the file stays in Telegram). */
    media: text("media"),
    via: text("via", { enum: ["web", "telegram"] }).notNull(),
    /** The admin who answered. */
    adminId: uuid("admin_id").references(() => users.id, { onDelete: "set null" }),
    /** The copies sent to admins' Telegram, so a reply to any of them finds the customer. */
    relays: jsonb("relays").$type<{ chat: number; msg: number }[]>().notNull().default([]),
    /** in: an admin has seen it; out: the customer has seen it on the website. */
    readAt: ts("read_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("help_messages_user").on(t.userId, t.createdAt)],
);
export type HelpMessage = typeof helpMessages.$inferSelect;
