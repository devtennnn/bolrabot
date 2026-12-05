// Lead Form helpers shared by the settings preview (client) and the bot (server). No server-only imports here.
import type { TgMessage } from "@/lib/telegram";

export type Question = { text?: string; type?: string; choices?: string };

/** "Iced Latte, Matcha" → ["Iced Latte", "Matcha"] (at most 12, each at most 64 characters, as Telegram buttons allow). */
export const splitChoices = (v: unknown) =>
  String(v ?? "")
    .split(",")
    .map((x) => x.trim().slice(0, 64))
    .filter(Boolean)
    .slice(0, 12);

/** "០១២ ៣៤៥" → "012 345": Khmer digits become ASCII digits. */
export const toAsciiDigits = (s: string) => s.replace(/[\u17E0-\u17E9]/g, (d) => String(d.charCodeAt(0) - 0x17e0));

/** The accepted answer, or null when it does not fit the question (the customer is asked again). */
export function acceptAnswer(q: Question, m: Pick<TgMessage, "text" | "contact">): string | null {
  const text = m.text?.trim() ?? "";
  if (q.type === "phone") {
    const phone = toAsciiDigits(m.contact?.phone_number ?? text);
    const digits = phone.replace(/\D/g, "");
    return /^\+?[\d\s().-]+$/.test(phone.trim()) && digits.length >= 6 && digits.length <= 15 ? phone.trim() : null;
  }
  if (q.type === "choice") {
    const choices = splitChoices(q.choices);
    if (choices.length) return choices.find((c) => c.toLowerCase() === text.toLowerCase()) ?? null;
  }
  return text ? text.slice(0, 500) : null;
}

