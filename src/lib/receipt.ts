import "server-only";
import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { payments, users } from "@/db/schema";
import { dicts, f, isLocale, type Locale } from "@/i18n";
import { logActivity } from "./activity";
import { config } from "./config";
import { decrypt, safeEqual } from "./crypto";
import { isPlanId } from "./plans";
import { tg } from "./telegram";
import { getLoginBot } from "./tg-login";

export const SUPPORT_EMAIL = "support@khgram.cloud";

/** A key in the invoice link, so it opens in Telegram's browser without signing in. Only the server can make one. */
export const invoiceKey = (paymentId: string) =>
  createHmac("sha256", config.authSecret()).update(`invoice:${paymentId}`).digest("base64url").slice(0, 24);
export const checkInvoiceKey = (paymentId: string, key: unknown) => typeof key === "string" && safeEqual(key, invoiceKey(paymentId));
export const invoiceUrl = (paymentId: string) => `${config.appUrl()}/invoice/${paymentId}?k=${invoiceKey(paymentId)}`;

/** Dates on receipts are in Cambodia's time, wherever the server runs. */
export const receiptDate = (d: Date | null | undefined, l: Locale, time = false) =>
  d
    ? new Intl.DateTimeFormat(l === "km" ? "km-KH" : "en-GB", {
        day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Phnom_Penh",
        ...(time ? { hour: "2-digit", minute: "2-digit" } : {}),
      }).format(d)
    : "—";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Sends a thank-you message with the invoice to the payer's own Telegram, through the platform's sign-in bot.
 * Only accounts that linked Telegram get one. Never throws: the payment is already settled when this runs.
 */
export async function sendReceipt(paymentId: string) {
  try {
    const [row] = await db
      .select({ p: payments, u: users })
      .from(payments)
      .innerJoin(users, eq(users.id, payments.userId))
      .where(eq(payments.id, paymentId))
      .limit(1);
    if (!row || row.p.status !== "paid" || !row.u.telegramId) return;
    const bot = await getLoginBot();
    if (!bot) return;
    const { p, u } = row;
    const l: Locale = isLocale(p.locale) ? p.locale : "km";
    const t = dicts[l];
    const I = t.invoice;
    const text = f(I.tgText, {
      name: esc(u.name || u.telegramUsername || ""),
      number: p.reference,
      plan: esc(`KHGRAM ${isPlanId(p.plan) ? t.plans.names[p.plan] : p.plan}`),
      period: p.days >= 365 ? t.plans.yearly : t.plans.monthly,
      amount: `$${Number(p.amount).toFixed(2)}`,
      date: receiptDate(p.paidAt, l, true),
      until: receiptDate(p.validUntil, l),
      email: SUPPORT_EMAIL,
    });
    await tg(decrypt(bot.tokenEnc), "sendMessage", {
      chat_id: u.telegramId,
      text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      reply_markup: {
        inline_keyboard: [[{ text: I.tgView, url: invoiceUrl(p.id) }], [{ text: I.tgDashboard, url: `${config.appUrl()}/dashboard` }]],
      },
    });
    await logActivity({ actor: "system", action: "billing.receipt", userId: u.id, details: { reference: p.reference } });
  } catch (e) {
    console.error("receipt", paymentId, (e as Error).message); // e.g. the person blocked the bot
  }
}
