import "server-only";
import { createHmac } from "node:crypto";
import { safeEqual } from "./crypto";

export type WebAppUser = { id: number; first_name: string; last_name?: string; username?: string };

/** initData older than this is refused, so a copied one cannot be replayed for long. */
export const INIT_DATA_MAX_AGE_S = 24 * 60 * 60;

/**
 * Checks Telegram Mini App initData against the bot's token (Telegram's documented HMAC scheme) and returns the user.
 * Null when the signature is wrong, the data is too old, or there is no user. Never trust initDataUnsafe instead.
 */
export function verifyInitData(initData: string, botToken: string, nowS = Math.floor(Date.now() / 1000)): WebAppUser | null {
  if (typeof initData !== "string" || !initData || initData.length > 8192) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;
  params.delete("hash");
  const check = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const expected = createHmac("sha256", secret).update(check).digest("hex");
  if (!safeEqual(hash, expected)) return null;
  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || nowS - authDate > INIT_DATA_MAX_AGE_S || authDate - nowS > 300) return null;
  try {
    const user = JSON.parse(params.get("user") ?? "null") as WebAppUser | null;
    if (!user || typeof user.id !== "number" || !Number.isSafeInteger(user.id) || user.id <= 0) return null;
    return user;
  } catch {
    return null;
  }
}
