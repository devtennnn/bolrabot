import { decrypt } from "@/lib/crypto";
import { loadMiniShop } from "@/lib/mini-shop";
import { tg } from "@/lib/telegram";
import { verifyInitData } from "@/lib/webapp";
import { sendMiniAppCart } from "@/modules/handlers";

/**
 * The Mini App's "continue" button. The customer is identified only by Telegram's signed initData (checked against
 * this bot's token); the cart goes into their chat with the bot, where checkout continues.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/shop/[botId]/cart">) {
  const { botId } = await ctx.params;
  const shop = await loadMiniShop(botId);
  if (!shop) return Response.json({ ok: false, error: "closed" }, { status: 404 });
  let body: { initData?: unknown; cart?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "bad_request" }, { status: 400 });
  }
  const token = decrypt(shop.bot.tokenEnc);
  const user = verifyInitData(String(body?.initData ?? ""), token);
  if (!user) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const api = <T,>(method: string, params?: Record<string, unknown>) => tg<T>(token, method, params);
  try {
    const sent = await sendMiniAppCart(shop.bot.id, shop.config, api, user, body?.cart);
    return sent ? Response.json({ ok: true }) : Response.json({ ok: false, error: "empty" }, { status: 400 });
  } catch (e) {
    console.error("mini app cart", botId, (e as Error).message);
    return Response.json({ ok: false, error: "failed" }, { status: 502 });
  }
}
