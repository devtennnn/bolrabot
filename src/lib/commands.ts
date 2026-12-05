import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { botModules, type Bot } from "@/db/schema";
import { dicts, type Locale } from "@/i18n";
import { normCommand } from "@/modules/handlers";
import { decrypt } from "./crypto";
import { tg } from "./telegram";

type Command = { command: string; description: string };

/**
 * The commands of the bot's enabled features, as Telegram lists them under the "Menu" button next to the
 * message box, so customers find /shop or /order without having to know them.
 */
export async function botCommands(botId: string, locale: Locale): Promise<Command[]> {
  const C = dicts[locale].botCommands;
  const rows = await db.select().from(botModules).where(and(eq(botModules.botId, botId), eq(botModules.enabled, true)));
  const out: Command[] = [{ command: "start", description: C.start }];
  const add = (cmd: unknown, description: string) => {
    const command = normCommand(cmd);
    const desc = description.replace(/\s+/g, " ").trim().slice(0, 100);
    if (command && desc && !out.some((c) => c.command === command)) out.push({ command, description: desc });
  };
  const by = (id: string) => rows.find((r) => r.moduleId === id)?.config;
  const shop = by("shop");
  if (shop) add(shop.command || "shop", C.shop);
  const lead = by("lead_form");
  if (lead) add(lead.command || "order", C.order);
  for (const menu of (by("inline_menu")?.menus as { command?: string; text?: string }[] | undefined) ?? [])
    add(menu.command, String(menu.text ?? "").split("\n")[0].trim() || C.menu);
  return out.slice(0, 20);
}

/** Updates the bot's Telegram "Menu" button. Never throws: a failure only leaves the old list in place. */
export async function syncCommands(bot: Pick<Bot, "id" | "tokenEnc">, locale: Locale) {
  try {
    const token = decrypt(bot.tokenEnc);
    await tg(token, "setMyCommands", { commands: await botCommands(bot.id, locale) });
    await tg(token, "setChatMenuButton", { menu_button: { type: "commands" } });
  } catch (e) {
    console.error("syncCommands", bot.id, (e as Error).message);
  }
}
