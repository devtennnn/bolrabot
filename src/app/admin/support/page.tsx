import { desc, eq, sql } from "drizzle-orm";
import { Inbox, Star } from "lucide-react";
import Link from "next/link";
import { Badge, Card, PageHeader, cn } from "@/components/ui";
import { db } from "@/db";
import { helpMessages, users } from "@/db/schema";
import { f, timeAgo } from "@/i18n";
import { getT } from "@/i18n/server";
import { accountLabel } from "@/lib/account-label";
import { requireAdmin } from "@/lib/auth";
import { planOf } from "@/lib/plans";
import { DuoIcon } from "@/components/duo-icon";

export default async function AdminSupport() {
  const admin = await requireAdmin();
  const { t } = await getT();
  const A = t.admin;
  // One row per customer: their latest message and how many of theirs are unread. Unread first, Business first among those.
  const last = db
    .selectDistinctOn([helpMessages.userId], { userId: helpMessages.userId, text: helpMessages.text, media: helpMessages.media, direction: helpMessages.direction, at: helpMessages.createdAt })
    .from(helpMessages)
    .orderBy(helpMessages.userId, desc(helpMessages.createdAt))
    .as("last");
  const rows = await db
    .select({
      u: users,
      text: last.text,
      media: last.media,
      direction: last.direction,
      at: last.at,
      unread: sql<number>`(select count(*)::int from ${helpMessages} h where h.user_id = ${users.id} and h.direction = 'in' and h.read_at is null)`,
    })
    .from(last)
    .innerJoin(users, eq(users.id, last.userId))
    .orderBy(desc(sql`(select count(*) from ${helpMessages} h where h.user_id = ${users.id} and h.direction = 'in' and h.read_at is null) > 0`), desc(sql`${users.plan} = 'business'`), desc(last.at))
    .limit(200);

  return (
    <>
      <PageHeader title={A.supportTitle} description={A.supportText} />
      {!admin.telegramId && <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{A.supportNoTelegram}</p>}
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <DuoIcon icon={Inbox} tone="slate" size="lg" self />
            <p className="mt-3 text-sm text-slate-500">{A.supportEmpty}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => (
              <li key={r.u.id}>
                <Link href={`/admin/support/${r.u.id}`} className={cn("flex items-start gap-3 px-5 py-4 hover:bg-slate-50", r.unread > 0 && "bg-brand-50/40")}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-900">{r.u.name || accountLabel(r.u)}</span>
                      <span className="text-xs text-slate-400">{accountLabel(r.u)}</span>
                      {planOf(r.u) === "business" && (
                        <Badge tone="amber"><Star className="size-3 fill-current" /> Business</Badge>
                      )}
                      {r.unread > 0 && <Badge tone="blue">{f(A.supportUnread, { n: r.unread })}</Badge>}
                    </div>
                    <p className="mt-1 truncate text-sm text-slate-500">
                      {r.direction === "out" ? "↩︎ " : ""}
                      {r.text || `[${r.media}]`}
                    </p>
                  </div>
                  <time className="shrink-0 text-xs text-slate-400">{timeAgo(r.at, t)}</time>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
