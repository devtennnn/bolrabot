import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { botModules, bots, products, users, type Bot } from "@/db/schema";
import type { Config } from "@/modules/types";
import { getDemoBot } from "./demo-bot";
import { allowsModule, planOf, PLANS } from "./plans";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type MiniShop = {
  bot: Bot;
  config: Config;
  products: { id: string; name: string; description: string; price: string; options: { name: string; choices: { label: string; extra: string }[] }[]; category: string; stock: number | null; imageId: string | null }[];
};

/**
 * A bot's shop for its Mini App, only while the bot would answer in Telegram: connected and not paused, owner
 * active, the plan includes the shop (or it is the home page demo bot), and the shop and its Mini App are on.
 */
export async function loadMiniShop(botId: string): Promise<MiniShop | null> {
  if (!UUID.test(botId)) return null;
  const [row] = await db.select({ bot: bots, owner: users }).from(bots).innerJoin(users, eq(users.id, bots.userId)).where(eq(bots.id, botId)).limit(1);
  if (!row || row.bot.status !== "active" || row.owner.status !== "active") return null;
  const isDemo = row.owner.role === "admin" && (await getDemoBot())?.id === botId;
  if (!isDemo) {
    if (!row.owner.planUntil || row.owner.planUntil.getTime() < Date.now()) return null;
    const plan = planOf(row.owner);
    if (!allowsModule(plan, "shop")) return null;
    const allowed = await db.select({ id: bots.id }).from(bots).where(eq(bots.userId, row.owner.id)).orderBy(asc(bots.createdAt), asc(bots.id)).limit(PLANS[plan].bots);
    if (!allowed.some((b) => b.id === botId)) return null;
  }
  const [mod] = await db.select({ config: botModules.config }).from(botModules).where(and(eq(botModules.botId, botId), eq(botModules.moduleId, "shop"), eq(botModules.enabled, true))).limit(1);
  if (!mod || mod.config.miniApp === false) return null;
  const list = await db
    .select({ id: products.id, name: products.name, description: products.description, price: products.price, options: products.options, category: products.category, stock: products.stock, imageId: products.imageId })
    .from(products)
    .where(and(eq(products.botId, botId), eq(products.active, true)))
    .orderBy(asc(products.createdAt));
  return { bot: row.bot, config: mod.config, products: list };
}
