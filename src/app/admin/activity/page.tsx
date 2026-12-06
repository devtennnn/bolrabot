import { desc, eq, lt, sql } from "drizzle-orm";
import Link from "next/link";
import { ActivityList } from "@/components/activity-list";
import { buttonClass, Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { activityLogs, bots, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getT } from "@/i18n/server";

const PAGE = 50;

export default async function AdminActivity({ searchParams }: PageProps<"/admin/activity">) {
  await requireAdmin();
  const { t, locale } = await getT();
  const before = Number((await searchParams).before) || 0;
  const rows = await db
    .select({ id: activityLogs.id, action: activityLogs.action, actor: activityLogs.actor, details: activityLogs.details, createdAt: activityLogs.createdAt, userEmail: sql<string | null>`coalesce(${users.email}, '@' || ${users.telegramUsername}, ${users.name})`, botUsername: bots.username })
    .from(activityLogs)
    .leftJoin(users, eq(activityLogs.userId, users.id))
    .leftJoin(bots, eq(activityLogs.botId, bots.id))
    .where(before ? lt(activityLogs.id, before) : undefined)
    .orderBy(desc(activityLogs.id))
    .limit(PAGE + 1);
  const list = rows.slice(0, PAGE);
  return (
    <>
      <PageHeader title={t.admin.activityTitle} description={t.admin.activityText} />
      <Card><ActivityList rows={list} showUser locale={locale} /></Card>
      <div className="mt-4 flex justify-end gap-2">
        {before > 0 && <Link href="/admin/activity" className={buttonClass("secondary", "sm")}>{t.activity.newest}</Link>}
        {rows.length > PAGE && <Link href={`/admin/activity?before=${list[list.length - 1].id}`} className={buttonClass("secondary", "sm")}>{t.activity.older}</Link>}
      </div>
    </>
  );
}
