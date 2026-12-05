import "server-only";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { bots } from "@/db/schema";

export async function getOwnBot(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [bot] = await db.select().from(bots).where(and(eq(bots.id, id), eq(bots.userId, userId))).limit(1);
  if (!bot) notFound();
  return bot;
}
