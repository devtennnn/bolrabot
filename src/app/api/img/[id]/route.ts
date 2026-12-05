import { eq } from "drizzle-orm";
import { db } from "@/db";
import { images } from "@/db/schema";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Serves product photos and KHQR pictures. Public on purpose: Telegram fetches them when the bot sends a photo,
 * and customers see them anyway. Ids are random and a changed picture gets a new id, so responses never change.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/img/[id]">) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("not found", { status: 404 });
  const [img] = await db.select({ mime: images.mime, data: images.data }).from(images).where(eq(images.id, id)).limit(1);
  if (!img) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(img.data), {
    headers: { "content-type": img.mime, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
  });
}
