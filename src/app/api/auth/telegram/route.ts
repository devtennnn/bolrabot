import { decrypt, safeEqual } from "@/lib/crypto";
import { getLoginBot, handleLoginUpdate } from "@/lib/tg-login";
import type { TgUpdate } from "@/lib/telegram";

// Webhook of the platform's sign-in bot. Telegram sends the secret set with setWebhook in a header; anything else is refused.
export async function POST(req: Request) {
  const bot = await getLoginBot();
  const given = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!bot || !safeEqual(given, bot.secret)) return new Response("forbidden", { status: 403 });
  let update: TgUpdate;
  try {
    update = await req.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }
  if (!update || typeof update.update_id !== "number") return new Response("bad request", { status: 400 });
  // Always 200 once authenticated, or Telegram keeps resending the update.
  await Promise.resolve().then(() => handleLoginUpdate(decrypt(bot.tokenEnc), update)).catch((e) => console.error("login bot", (e as Error).message));
  return Response.json({ ok: true });
}
