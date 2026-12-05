import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bots } from "@/db/schema";
import { safeEqual } from "@/lib/crypto";
import { processUpdate } from "@/lib/engine";
import type { TgUpdate } from "@/lib/telegram";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Telegram calls this for every update of a connected bot. Each bot has its own URL and secret token,
// set with setWebhook; a request without the matching X-Telegram-Bot-Api-Secret-Token header is refused.
export async function POST(req: Request, ctx: RouteContext<"/api/telegram/[botId]">) {
  const { botId } = await ctx.params;
  if (!UUID_RE.test(botId)) return new Response("not found", { status: 404 });
  const [bot] = await db.select().from(bots).where(eq(bots.id, botId)).limit(1);
  const given = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!bot || !safeEqual(given, bot.webhookSecret)) return new Response("forbidden", { status: 403 });

  let update: TgUpdate;
  try {
    update = await req.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }
  if (!update || typeof update.update_id !== "number") return new Response("bad request", { status: 400 });

  // Always 200 once authenticated: a non-2xx makes Telegram resend the same update again and again.
  await processUpdate(bot, update).catch((e) => console.error("processUpdate", botId, (e as Error).message));
  return Response.json({ ok: true });
}
