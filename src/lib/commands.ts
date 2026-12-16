import "server-only";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { botModules, bots, type Bot } from "@/db/schema";
import { dicts, f, type Locale } from "@/i18n";
import { miniAppUrl, normCommand } from "@/modules/handlers";
import { shopText } from "@/modules/shop";
import type { Config } from "@/modules/types";
import { decrypt } from "./crypto";
import { tg } from "./telegram";

type Command = { command: string; description: string };
type Row = { moduleId: string; config: Config };
export type BotMenu = { commands: Command[]; description: string; shortDescription: string };

const KHMER = /[ក-៿]/;

/** The language customers see: the shop's chosen language, else Khmer when the owner wrote their texts in Khmer. */
function menuLocale(rows: Row[]): Locale {
  const shop = rows.find((r) => r.moduleId === "shop")?.config;
  if (shop?.lang === "en" || shop?.lang === "km") return shop.lang;
  return rows.some((r) => KHMER.test(JSON.stringify(r.config))) ? "km" : "en";
}

/**
 * What Telegram shows before and around the chat: the command list under the "Menu" button next to the message
 * box, the "What can this bot do?" text in an empty chat, and the short text on the bot's profile. Built from the
 * enabled features, so a new customer immediately sees what to tap.
 */
export function buildMenu(botName: string, rows: Row[]): BotMenu {
  const C = dicts[menuLocale(rows)].botCommands;
  const commands: Command[] = [{ command: "start", description: C.start }];
  const add = (cmd: unknown, description: string) => {
    const command = normCommand(cmd);
    const desc = description.replace(/\s+/g, " ").trim().slice(0, 100);
    if (command && desc && !commands.some((c) => c.command === command)) commands.push({ command, description: desc });
  };
  const by = (id: string) => rows.find((r) => r.moduleId === id)?.config;
  const shop = by("shop");
  if (shop) add(shop.command || "shop", C.shop);
  const lead = by("lead_form");
  if (lead) add(lead.command || "order", C.order);
  for (const menu of (by("inline_menu")?.menus as { command?: string; text?: string }[] | undefined) ?? [])
    add(menu.command, String(menu.text ?? "").split("\n")[0].trim() || C.menu);
  const list = commands.slice(0, 20);

  const lines = list.filter((c) => c.command !== "start").map((c) => `/${c.command} — ${c.description}`);
  if (by("live_chat")) lines.push(C.chat);
  const description = [f(C.welcome, { name: botName }), C.tapStart, lines.length ? `${C.canDo}\n${lines.join("\n")}` : ""]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 512);
  const short = [shop && C.shortShop, lead && C.shortOrder, by("live_chat") && C.shortChat].filter(Boolean).join(" · ");
  return { commands: list, description, shortDescription: (short || f(C.welcome, { name: botName })).slice(0, 120) };
}

const hashOf = (m: BotMenu) => createHash("sha256").update(JSON.stringify(m)).digest("base64url").slice(0, 22);

/**
 * Sends the menu and descriptions to Telegram when they differ from what was last sent (or always, with force).
 * Never throws: a failure only leaves the previous texts in place, and the next update tries again.
 */
export async function ensureMenu(bot: Pick<Bot, "id" | "name" | "tokenEnc" | "menuHash">, rows?: Row[], force = false) {
  try {
    rows ??= await db
      .select({ moduleId: botModules.moduleId, config: botModules.config })
      .from(botModules)
      .where(and(eq(botModules.botId, bot.id), eq(botModules.enabled, true)));
    const menu = buildMenu(bot.name, rows);
    // With the shop's Mini App on, the button beside the message box opens it; otherwise it lists the commands.
    const shop = rows.find((r) => r.moduleId === "shop")?.config;
    const appUrl = shop ? miniAppUrl(bot.id, shop) : undefined;
    const menuButton = appUrl ? { type: "web_app", text: shopText(shop!.lang).shopButton, web_app: { url: appUrl } } : { type: "commands" };
    const hash = hashOf({ ...menu, menuButton } as BotMenu);
    if (!force && bot.menuHash === hash) return;
    const token = decrypt(bot.tokenEnc);
    await tg(token, "setMyCommands", { commands: menu.commands });
    await tg(token, "setChatMenuButton", { menu_button: menuButton });
    await tg(token, "setMyDescription", { description: menu.description });
    await tg(token, "setMyShortDescription", { short_description: menu.shortDescription });
    await db.update(bots).set({ menuHash: hash }).where(eq(bots.id, bot.id));
  } catch (e) {
    console.error("ensureMenu", bot.id, (e as Error).message);
  }
}
