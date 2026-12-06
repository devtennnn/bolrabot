import "server-only";
import { randomBytes } from "node:crypto";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import type { Locale } from "@/i18n";
import { paymentEvents, payments, users, type Payment } from "@/db/schema";
import { logActivity } from "./activity";
import { config } from "./config";
import { createKpPayment } from "./khqrpay";
import { sendReceipt } from "./receipt";
import { daysFor, isPlanId, PLANS, priceFor, type Period, type PlanId } from "./plans";

const reference = () =>
  "BB" + Array.from(randomBytes(10), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");

export type CheckoutResult = { ok: true; payment: Payment } | { ok: false; error: "unavailable" | "busy" | "create_failed" };

/** Creates (or reopens) the user's pending payment for a plan and period. */
export async function createCheckout(userId: string, plan: PlanId, period: Period, locale: Locale = "km"): Promise<CheckoutResult> {
  const price = priceFor(plan, period), days = daysFor(period);
  // Reopen an open QR for the same purchase instead of starting a second payment when the user comes back.
  const [open] = await db
    .select()
    .from(payments)
    .where(
      and(
        eq(payments.userId, userId), eq(payments.status, "pending"), eq(payments.plan, plan), eq(payments.days, days),
        gt(payments.expiresAt, new Date(Date.now() + 30_000)),
      ),
    )
    .orderBy(desc(payments.createdAt))
    .limit(1);
  if (open) return { ok: true, payment: open };

  const ref = reference();

  if (config.devPayments()) {
    const [p] = await db
      .insert(payments)
      .values({
        userId, reference: ref, provider: "dev", amount: price.toFixed(2), plan, days, locale,
        qrString: `DEV-KHQR|${ref}|${price.toFixed(2)}USD`, expiresAt: new Date(Date.now() + 10 * 60_000),
      })
      .returning();
    await logActivity({ actor: "user", action: "billing.checkout", userId, details: { reference: ref, amount: price, plan, days, provider: "dev" } });
    return { ok: true, payment: p };
  }
  if (!config.khqrpayKey()) return { ok: false, error: "unavailable" };

  const [row] = await db
    .insert(payments)
    .values({ userId, reference: ref, provider: "khqrpay", amount: price.toFixed(2), plan, days, locale, expiresAt: new Date(Date.now() + 5 * 60_000) })
    .returning();
  const r = await createKpPayment(ref, price, { plan, days: String(days), user: userId });
  if (!r.ok) {
    await db.update(payments).set({ status: "failed" }).where(eq(payments.id, row.id));
    return { ok: false, error: r.status === 429 ? "busy" : r.status === 0 || r.status >= 500 ? "create_failed" : "unavailable" };
  }
  const kp = r.data;
  const [saved] = await db
    .update(payments)
    .set({ kpPaymentId: kp.id, qrString: kp.qr_string, checkoutUrl: kp.checkout_url ?? null, expiresAt: new Date(kp.expires_at) })
    .where(eq(payments.id, row.id))
    .returning();
  await logActivity({ actor: "user", action: "billing.checkout", userId, details: { reference: ref, amount: price, plan, days } });
  return { ok: true, payment: saved };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Marks a payment paid, switches the account to the plan it bought and extends it, once. Paid days still left are
 * kept, so paying early never loses days; when the plan changes they are converted at the two plans' prices
 * (10 days of Pro become 24 days of Starter, 10 days of Starter become 4 days of Pro). Free trial days are not
 * converted. Runs inside the caller's transaction.
 */
async function settle(tx: Tx, p: Payment) {
  const done = await tx
    .update(payments)
    .set({ status: "paid", paidAt: new Date() })
    .where(and(eq(payments.id, p.id), sql`${payments.status} <> 'paid'`))
    .returning({ id: payments.id });
  if (!done.length) return false;
  const [u] = await tx.select().from(users).where(eq(users.id, p.userId)).for("update");
  if (!u) return true;
  const [earlier] = await tx
    .select({ id: payments.id })
    .from(payments)
    .where(and(eq(payments.userId, u.id), eq(payments.status, "paid"), sql`${payments.id} <> ${p.id}`))
    .limit(1);
  const now = Date.now();
  const newPlan: PlanId = isPlanId(p.plan) ? p.plan : "pro";
  const oldPlan: PlanId = isPlanId(u.plan) ? u.plan : "pro";
  let left = Math.max(0, (u.planUntil?.getTime() ?? 0) - now);
  if (left > 0 && earlier && oldPlan !== newPlan) left = (left * PLANS[oldPlan].price) / PLANS[newPlan].price;
  const until = new Date(now + left + p.days * 86_400_000);
  await tx.update(users).set({ plan: newPlan, planUntil: until }).where(eq(users.id, u.id));
  await tx.update(payments).set({ validUntil: until }).where(eq(payments.id, p.id));
  return true;
}

type KpEventPayment = { id: string; reference_id?: string; amount?: string; currency?: string; requested_amount?: string; requested_currency?: string };

/** Handles one verified KHQRPay event in a single transaction: de-duplicate on the event id, then apply it. */
export async function handlePaymentEvent(eventId: string, type: string, kp: KpEventPayment): Promise<string> {
  const result = await db.transaction(async (tx) => {
    const fresh = await tx.insert(paymentEvents).values({ id: eventId, type, paymentId: kp.id }).onConflictDoNothing().returning();
    if (!fresh.length) return "duplicate";

    const [p] = await tx.select().from(payments).where(and(eq(payments.reference, kp.reference_id ?? ""), eq(payments.provider, "khqrpay"))).for("update");
    let res: string;
    if (!p) res = "ignored_unknown_reference";
    else if (p.kpPaymentId && p.kpPaymentId !== kp.id) res = "ignored_payment_mismatch";
    else if (type === "payment.completed") {
      const cur = (kp.requested_currency ?? kp.currency ?? "").toUpperCase();
      const amt = Number(kp.requested_amount ?? kp.amount);
      if (cur !== p.currency.toUpperCase() || Math.round(amt * 100) !== Math.round(Number(p.amount) * 100)) res = "amount_mismatch";
      else res = (await settle(tx, p)) ? "paid" : "already_paid";
    } else if (type === "payment.expired" || type === "payment.failed") {
      const up = await tx
        .update(payments)
        .set({ status: "expired" })
        .where(and(eq(payments.id, p.id), eq(payments.status, "pending")))
        .returning();
      res = up.length ? "expired" : "unchanged";
    } else res = "ignored_type";

    await tx.update(paymentEvents).set({ result: res }).where(eq(paymentEvents.id, eventId));
    return { res, p };
  });
  if (typeof result === "string") return result;
  if (result.res === "paid" && result.p)
    await logActivity({ actor: "system", action: "billing.paid", userId: result.p.userId, details: { reference: result.p.reference, amount: result.p.amount, plan: result.p.plan, days: result.p.days } });
  if (result.res === "paid" && result.p) await sendReceipt(result.p.id); // never throws: a receipt must not fail the webhook
  return result.res;
}

/** Development only: completes a simulated payment. */
export async function settleDevPayment(paymentId: string, userId: string) {
  if (!config.devPayments()) return false;
  const ok = await db.transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.id, paymentId), eq(payments.userId, userId), eq(payments.provider, "dev")))
      .for("update");
    return p ? settle(tx, p) : false;
  });
  if (ok) {
    await logActivity({ actor: "system", action: "billing.paid", userId, details: { payment: paymentId, provider: "dev" } });
    await sendReceipt(paymentId);
  }
  return ok;
}
