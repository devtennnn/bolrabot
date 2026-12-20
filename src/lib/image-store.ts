import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { images } from "@/db/schema";
import { bindings } from "./cloudflare";

/**
 * Product photos and KHQR pictures. On Cloudflare the bytes live in the R2 bucket (key bots/<bot>/<image>) and the
 * images row keeps only the metadata; elsewhere (local, tests, Vercel) the bytes stay in the row.
 * Rows saved before R2 move there the first time they are served.
 */
const bucket = () => bindings().IMAGES_BUCKET ?? null;
const key = (botId: string, id: string) => `bots/${botId}/${id}`;

export async function saveImage(v: { botId: string; kind: "product" | "qr"; mime: string; data: Buffer }): Promise<string> {
  const b = bucket();
  if (!b) {
    const [row] = await db.insert(images).values(v).returning({ id: images.id });
    return row.id;
  }
  const id = crypto.randomUUID();
  await b.put(key(v.botId, id), new Uint8Array(v.data), { httpMetadata: { contentType: v.mime } });
  await db.insert(images).values({ id, botId: v.botId, kind: v.kind, mime: v.mime, data: null });
  return id;
}

export async function readImage(id: string): Promise<{ mime: string; data: Uint8Array<ArrayBuffer> } | null> {
  const [img] = await db.select({ botId: images.botId, mime: images.mime, data: images.data }).from(images).where(eq(images.id, id)).limit(1);
  if (!img) return null;
  const b = bucket();
  if (img.data) {
    const data = new Uint8Array(img.data);
    if (b) {
      // Saved before R2: copy it over, then drop the bytes from the database.
      await b.put(key(img.botId, id), data, { httpMetadata: { contentType: img.mime } });
      await db.update(images).set({ data: null }).where(eq(images.id, id));
    }
    return { mime: img.mime, data };
  }
  const obj = b ? await b.get(key(img.botId, id)) : null;
  return obj ? { mime: img.mime, data: new Uint8Array(await obj.arrayBuffer()) } : null;
}

/** Deletes the given images of a bot (rows and files). */
export async function deleteImages(botId: string, ids: string[]) {
  if (!ids.length) return;
  const gone = await db.delete(images).where(and(eq(images.botId, botId), inArray(images.id, ids))).returning({ id: images.id });
  await bucket()?.delete(gone.map((g) => key(botId, g.id)));
}

/** Deletes a bot's KHQR picture(s). */
export async function deleteQr(botId: string) {
  const gone = await db.delete(images).where(and(eq(images.botId, botId), eq(images.kind, "qr"))).returning({ id: images.id });
  if (gone.length) await bucket()?.delete(gone.map((g) => key(botId, g.id)));
}

/** Deletes every file of a bot from R2 (its rows go with the bot through the foreign key). */
export async function deleteBotFiles(botId: string) {
  const b = bucket();
  if (!b) return;
  let cursor: string | undefined;
  do {
    const page = await b.list({ prefix: `bots/${botId}/`, cursor, limit: 1000 });
    if (page.objects.length) await b.delete(page.objects.map((o) => o.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}
