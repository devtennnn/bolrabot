import "server-only";
import { config } from "./config";

export class TelegramError extends Error {
  constructor(public method: string, public code: number, public description: string) {
    super(`${method}: ${code} ${description}`);
  }
}

/** Calls one Bot API method. Throws TelegramError when Telegram answers ok:false. */
export async function tg<T = unknown>(token: string, method: string, params: Record<string, unknown> = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${config.telegramApiBase()}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    throw new TelegramError(method, 0, `network error: ${(e as Error).message}`);
  }
  let j: { ok?: boolean; result?: T; error_code?: number; description?: string } | null = null;
  try {
    j = await res.json();
  } catch {
    /* not JSON */
  }
  if (!j?.ok) throw new TelegramError(method, j?.error_code ?? res.status, j?.description ?? `HTTP ${res.status}`);
  return j.result as T;
}

export const TOKEN_RE = /^\d{5,15}:[A-Za-z0-9_-]{30,64}$/;

export type TgUser = { id: number; is_bot: boolean; first_name: string; last_name?: string; username?: string };
export type TgChat = { id: number; type: "private" | "group" | "supergroup" | "channel"; title?: string; username?: string; first_name?: string; last_name?: string };
export type TgMessage = {
  message_id: number;
  from?: TgUser;
  chat: TgChat;
  text?: string;
  caption?: string;
  entities?: { type: string; offset: number; length: number }[];
  caption_entities?: { type: string; offset: number; length: number }[];
  new_chat_members?: TgUser[];
  contact?: { phone_number: string; first_name?: string; user_id?: number };
  reply_to_message?: TgMessage;
  photo?: unknown[];
  video?: unknown;
  animation?: unknown;
  document?: unknown;
  audio?: unknown;
  voice?: unknown;
  video_note?: unknown;
  sticker?: { emoji?: string };
  location?: unknown;
};
export type TgCallbackQuery = { id: string; from: TgUser; message?: TgMessage; data?: string };
export type TgUpdate = {
  update_id: number;
  message?: TgMessage;
  edited_message?: TgMessage;
  callback_query?: TgCallbackQuery;
  my_chat_member?: { chat: TgChat; from: TgUser; new_chat_member: { status: string } };
};

export type InlineButton = { text: string; url?: string; callback_data?: string; web_app?: { url: string } };
