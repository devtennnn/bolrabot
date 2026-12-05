import {
  bigint,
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
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["user", "admin"] }).notNull().default("user"),
  status: text("status", { enum: ["active", "suspended"] }).notNull().default("active"),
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
    firstSeen: ts("first_seen").notNull().defaultNow(),
    lastSeen: ts("last_seen").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("bot_chats_bot_chat").on(t.botId, t.chatId)],
);

export type LeadAnswer = { q: string; a: string };
export type ChatState = { form: "lead"; step: number; answers: LeadAnswer[]; at: number };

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
    days: integer("days").notNull(),
    status: text("status", { enum: ["pending", "paid", "expired", "failed"] }).notNull().default("pending"),
    kpPaymentId: text("kp_payment_id").unique(),
    qrString: text("qr_string"),
    checkoutUrl: text("checkout_url"),
    expiresAt: ts("expires_at").notNull(),
    paidAt: ts("paid_at"),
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
export type Lead = typeof leads.$inferSelect;
export type SupportMessage = typeof supportMessages.$inferSelect;
