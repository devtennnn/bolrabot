import "server-only";
import { createHmac } from "node:crypto";
import { config } from "./config";
import { safeEqual } from "./crypto";

/**
 * The /start payload that links the owner's Telegram chat to a bot for notifications. It is derived from the bot id
 * and the server secret, so it needs no storage and nobody can guess it from the bot id alone.
 */
export const ownerStartPayload = (botId: string) =>
  "own_" + createHmac("sha256", config.authSecret()).update(`notify:${botId}`).digest("base64url").slice(0, 32);

export const isOwnerStartPayload = (botId: string, payload: string) => safeEqual(payload, ownerStartPayload(botId));

/** Deep link the owner taps in the dashboard; Telegram opens the bot and sends "/start <payload>". */
export const ownerConnectLink = (botUsername: string, botId: string) => `https://t.me/${botUsername}?start=${ownerStartPayload(botId)}`;
