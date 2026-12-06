import { and, asc, count, eq, isNull } from "drizzle-orm";
import { ChevronLeft, Star } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HelpComposer } from "@/components/help-composer";
import { HelpThread } from "@/components/help-thread";
import { Badge, Card } from "@/components/ui";
import { db } from "@/db";
import { bots, helpMessages, users } from "@/db/schema";
import { fmtDate } from "@/i18n";
import { getT } from "@/i18n/server";
import { accountLabel } from "@/lib/account-label";
import { hasActivePlan, requireAdmin } from "@/lib/auth";
import { PLANS, planOf } from "@/lib/plans";

export default async function AdminSupportThread({ params }: PageProps<"/admin/support/[userId]">) {
  await requireAdmin();
  const { t, locale } = await getT();
  const A = t.admin;
  const H = t.help;
  const { userId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(userId)) notFound();
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u) notFound();
  const messages = await db.select().from(helpMessages).where(eq(helpMessages.userId, userId)).orderBy(asc(helpMessages.createdAt)).limit(300);
  await db
    .update(helpMessages)
    .set({ readAt: new Date() })
    .where(and(eq(helpMessages.userId, userId), eq(helpMessages.direction, "in"), isNull(helpMessages.readAt)));
  const [{ n }] = await db.select({ n: count() }).from(bots).where(eq(bots.userId, userId));
  const plan = planOf(u);
  const active = hasActivePlan(u);

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin/support" className="mb-6 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ChevronLeft className="size-4" /> {A.supportBack}
      </Link>
      <Card className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold text-slate-900">{u.name || accountLabel(u)}</h1>
            {plan === "business" && <Badge tone="amber"><Star className="size-3 fill-current" /> Business</Badge>}
          </div>
          <p className="text-sm text-slate-500">
            {[u.email, u.telegramUsername ? `@${u.telegramUsername}` : null].filter(Boolean).join(" · ") || "—"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge tone={active ? "green" : "red"} dot>{t.plans.names[plan]} · {active ? fmtDate(u.planUntil, locale) : t.overview.inactive}</Badge>
          <Badge>{n}/{PLANS[plan].bots} bot</Badge>
          {u.telegramUsername && (
            <a href={`https://t.me/${u.telegramUsername}`} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">Telegram</a>
          )}
        </div>
      </Card>
      <Card className="overflow-hidden">
        <HelpThread messages={messages} side="admin" locale={locale} names={{ in: u.name || A.supportCustomer, out: H.support }} fileNote={H.file} empty={A.supportEmpty} />
        <HelpComposer userId={u.id} placeholder={A.supportReplyPlaceholder} send={H.send} />
      </Card>
    </div>
  );
}
