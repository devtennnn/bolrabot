"use server";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { botModules, bots, images, orders, products } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { changeOrderStatus } from "@/lib/orders";
import { tg } from "@/lib/telegram";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import { toAsciiDigits } from "@/modules/lead";
import { MAX_PRODUCTS, parsePrice, sanitizeOptions, shopText } from "@/modules/shop";

type Result = { ok: boolean; error?: string };

async function ownBot(userId: string, botId: string) {
  const [bot] = await db.select().from(bots).where(and(eq(bots.id, botId), eq(bots.userId, userId))).limit(1);
  if (!bot) throw new Error("Bot not found");
  return bot;
}

const refresh = (botId: string) => revalidatePath(`/dashboard/bots/${botId}/modules/shop`);

// The browser keeps uploads under ~700 KB of base64 so they fit the 1 MB server-action body limit.
const MAX_IMAGE_BYTES = 600 * 1024;
const MAGIC: [string, number[]][] = [
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
];

/** A picture sent from the browser as a data URL (already resized there). Only real JPEG/PNG files are accepted. */
function decodeImage(dataUrl: string): { mime: string; data: Buffer } | null {
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return null;
  const data = Buffer.from(m[2], "base64");
  if (!data.length || data.length > MAX_IMAGE_BYTES) return null;
  const found = MAGIC.find(([, sig]) => sig.every((b, i) => data[i] === b));
  return found ? { mime: found[0], data } : null;
}

export async function saveProduct(
  botId: string,
  input: { id?: string; name: string; description: string; price: string; image?: string | null; options?: { name: string; choices: string | { label: string; extra: string }[] }[]; category?: string; stock?: string },
): Promise<Result> {
  const user = await requireUser();
  await ownBot(user.id, botId);
  const E = (await getT()).t.shop.errors;
  const name = String(input.name ?? "").trim().slice(0, 80);
  if (!name) return { ok: false, error: E.name };
  const price = parsePrice(input.price);
  if (!price) return { ok: false, error: E.price };
  const description = String(input.description ?? "").trim().slice(0, 700);
  const options = sanitizeOptions(input.options);
  const category = String(input.category ?? "").trim().slice(0, 30);
  // Empty: stock not counted. Otherwise a whole number (Khmer digits too).
  const stockText = toAsciiDigits(String(input.stock ?? "")).trim();
  if (stockText && !/^\d{1,5}$/.test(stockText)) return { ok: false, error: E.stock };
  const stock = stockText ? Number(stockText) : null;

  let existing: typeof products.$inferSelect | undefined;
  if (input.id) {
    [existing] = await db.select().from(products).where(and(eq(products.id, input.id), eq(products.botId, botId))).limit(1);
    if (!existing) return { ok: false, error: E.name };
  } else {
    const [{ n }] = await db.select({ n: count() }).from(products).where(eq(products.botId, botId));
    if (n >= MAX_PRODUCTS) return { ok: false, error: f(E.limit, { n: MAX_PRODUCTS }) };
  }

  // image: a data URL replaces the photo, null removes it, undefined keeps it.
  let imageId = existing?.imageId ?? null;
  if (input.image) {
    const img = decodeImage(input.image);
    if (!img) return { ok: false, error: E.image };
    const [row] = await db.insert(images).values({ botId, kind: "product", ...img }).returning({ id: images.id });
    imageId = row.id;
  } else if (input.image === null) imageId = null;

  if (existing) await db.update(products).set({ name, description, price, options, category, stock, imageId }).where(eq(products.id, existing.id));
  else await db.insert(products).values({ botId, name, description, price, options, category, stock, imageId });
  if (existing?.imageId && existing.imageId !== imageId) await db.delete(images).where(eq(images.id, existing.imageId));

  await logActivity({ actor: "user", action: "shop.product_saved", userId: user.id, botId, details: { name } });
  refresh(botId);
  return { ok: true };
}

export async function deleteProduct(botId: string, productId: string) {
  const user = await requireUser();
  await ownBot(user.id, botId);
  const [p] = await db.delete(products).where(and(eq(products.id, productId), eq(products.botId, botId))).returning();
  if (p?.imageId) await db.delete(images).where(eq(images.id, p.imageId));
  if (p) await logActivity({ actor: "user", action: "shop.product_deleted", userId: user.id, botId, details: { name: p.name } });
  refresh(botId);
}

export async function setProductActive(botId: string, productId: string, active: boolean) {
  const user = await requireUser();
  await ownBot(user.id, botId);
  await db.update(products).set({ active }).where(and(eq(products.id, productId), eq(products.botId, botId)));
  refresh(botId);
}

/** The owner's bank KHQR picture, shown to customers who pay by KHQR. Replaces the previous one. */
export async function uploadQr(botId: string, dataUrl: string): Promise<Result> {
  const user = await requireUser();
  await ownBot(user.id, botId);
  const img = decodeImage(dataUrl);
  if (!img) return { ok: false, error: (await getT()).t.shop.errors.image };
  await db.delete(images).where(and(eq(images.botId, botId), eq(images.kind, "qr")));
  await db.insert(images).values({ botId, kind: "qr", ...img });
  await logActivity({ actor: "user", action: "shop.qr_uploaded", userId: user.id, botId });
  refresh(botId);
  return { ok: true };
}

export async function removeQr(botId: string) {
  const user = await requireUser();
  await ownBot(user.id, botId);
  await db.delete(images).where(and(eq(images.botId, botId), eq(images.kind, "qr")));
  refresh(botId);
}

/** Confirm, complete or cancel an order from the dashboard: same effect as the owner's buttons in Telegram. */
export async function updateOrder(botId: string, orderId: string, action: "confirm" | "done" | "cancel") {
  const user = await requireUser();
  const bot = await ownBot(user.id, botId);
  const [order] = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.botId, botId))).limit(1);
  if (!order) return;
  const [mod] = await db.select({ config: botModules.config }).from(botModules).where(and(eq(botModules.botId, botId), eq(botModules.moduleId, "shop"))).limit(1);
  const token = decrypt(bot.tokenEnc);
  const api = <T,>(method: string, params?: Record<string, unknown>) => tg<T>(token, method, params);
  const updated = await changeOrderStatus(api, order, action, shopText(mod?.config.lang), bot.notifyChatId);
  if (updated) await logActivity({ actor: "user", action: "shop.order_updated", userId: user.id, botId, details: { order: order.number, status: updated.status } });
  refresh(botId);
}
