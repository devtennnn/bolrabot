import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bots, leads } from "@/db/schema";
import { getT } from "@/i18n/server";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// A cell that a spreadsheet might run as a formula (=, +, -, @) is prefixed with ' so it stays plain text.
const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** All of a bot's leads as CSV: one row per lead, one column per question. Only the bot's owner may download it. */
export async function GET(_req: Request, ctx: RouteContext<"/api/bots/[id]/leads">) {
  const user = await getCurrentUser();
  if (!user) return new Response("unauthorized", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("not found", { status: 404 });
  const [bot] = await db.select().from(bots).where(and(eq(bots.id, id), eq(bots.userId, user.id))).limit(1);
  if (!bot) return new Response("not found", { status: 404 });

  const { t } = await getT();
  const rows = await db.select().from(leads).where(eq(leads.botId, bot.id)).orderBy(asc(leads.createdAt));
  // Questions may have been edited over time: every distinct question gets a column, in first-seen order.
  const questions: string[] = [];
  for (const r of rows) for (const a of r.answers) if (!questions.includes(a.q)) questions.push(a.q);

  const header = [t.leads.date, t.leads.name, t.leads.username, t.leads.telegramId, ...questions];
  const lines = rows.map((r) => {
    const byQ = new Map(r.answers.map((a) => [a.q, a.a]));
    return [r.createdAt.toISOString(), r.name, r.username ? "@" + r.username : "", r.chatId, ...questions.map((q) => byQ.get(q) ?? "")];
  });
  // BOM: Excel needs it to read Khmer (UTF-8) text correctly.
  const csv = "﻿" + [header, ...lines].map((l) => l.map(cell).join(",")).join("\r\n") + "\r\n";
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="leads-${bot.username}-${day}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
