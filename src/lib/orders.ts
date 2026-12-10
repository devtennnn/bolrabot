import "server-only";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { images, orders, products, type Order, type OrderStatus } from "@/db/schema";
import { ACTION_STATUS, fill, itemLines, nextActions, orderTotalLines, qtyByProduct, type Currency, type ShopText } from "@/modules/shop";
import { config } from "./config";

type Api = <T = unknown>(method: string, params?: Record<string, unknown>) => Promise<T>;

/** The order as the owner sees it in Telegram. */
export function ownerOrderText(o: Order, L: ShopText): string {
  const cur = o.currency as Currency;
  const who = o.name + (o.username ? ` (@${o.username})` : "");
  const lines = [
    fill(L.owner.newOrder, { n: o.number }),
    `👤 ${who}`,
    o.phone ? `📱 ${o.phone}` : null,
    o.address ? `📍 ${o.address}` : null,
    "",
    itemLines(o.items, cur),
    orderTotalLines(o, L, cur),
    "",
    `${L.owner.pay[o.payment]} · ${L.owner.status[o.status]}`,
  ];
  return lines.filter((l) => l !== null).join("\n").slice(0, 4096);
}

/** Short codes in button data (Telegram allows 64 bytes): s:o:<code>:<order id>. */
export const ACTION_CODE = { confirm: "c", done: "d", cancel: "x" } as const;

export function ownerButtons(o: Order, L: ShopText) {
  const label = { confirm: o.payment === "khqr" ? L.owner.actions.confirmKhqr : L.owner.actions.confirmCod, done: L.owner.actions.done, cancel: L.owner.actions.cancel };
  const row = nextActions(o.status).map((a) => ({ text: label[a], callback_data: `s:o:${ACTION_CODE[a]}:${o.id}` }));
  return { inline_keyboard: row.length ? [row] : [] };
}

/**
 * Moves an order to its next status (from a Telegram button or the dashboard): tells the customer and updates the
 * order message in the owner's chat. Returns null when that move is not allowed (e.g. the order was already handled).
 */
export async function changeOrderStatus(api: Api, order: Order, action: keyof typeof ACTION_STATUS, L: ShopText, ownerChatId: number | null): Promise<Order | null> {
  if (!nextActions(order.status).includes(action)) return null;
  const status: OrderStatus = ACTION_STATUS[action];
  const [updated] = await db
    .update(orders)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
    .returning();
  if (!updated) return null;
  if (status === "cancelled" && order.stockTaken) {
    // Put the items back on the shelf (products whose stock is counted).
    for (const [pid, qty] of qtyByProduct(order.items))
      await db.update(products).set({ stock: sql`${products.stock} + ${qty}` }).where(and(eq(products.id, pid), eq(products.botId, order.botId), isNotNull(products.stock)));
  }

  const msg =
    status === "confirmed" ? (order.payment === "khqr" ? L.toCustomer.confirmedKhqr : L.toCustomer.confirmedCod) : status === "done" ? L.toCustomer.done : L.toCustomer.cancelled;
  await api("sendMessage", { chat_id: order.chatId, text: fill(msg, { n: order.number }) }).catch((e) => console.error("order customer notify", (e as Error).message));
  if (ownerChatId && order.ownerMessageId)
    await api("editMessageText", { chat_id: ownerChatId, message_id: order.ownerMessageId, text: ownerOrderText(updated, L), reply_markup: ownerButtons(updated, L) }).catch(() => {});
  return updated;
}

/** Sends a stored picture. The first send gives Telegram a link to fetch it; later sends reuse Telegram's copy. */
export async function sendImage(api: Api, chatId: number, imageId: string, extra: Record<string, unknown>) {
  const [img] = await db.select({ tgFileId: images.tgFileId }).from(images).where(eq(images.id, imageId)).limit(1);
  if (!img) return null;
  const sent = await api<{ message_id: number; photo?: { file_id: string }[] } | true>("sendPhoto", {
    chat_id: chatId,
    photo: img.tgFileId ?? `${config.appUrl()}/api/img/${imageId}`,
    ...extra,
  });
  const fileId = typeof sent === "object" ? sent.photo?.at(-1)?.file_id : undefined;
  if (fileId && !img.tgFileId) await db.update(images).set({ tgFileId: fileId }).where(eq(images.id, imageId));
  return typeof sent === "object" ? sent : null;
}
