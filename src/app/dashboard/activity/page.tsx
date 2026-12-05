import { and, desc, eq, lt } from "drizzle-orm";
import Link from "next/link";
import { ActivityList } from "@/components/activity-list";
import { buttonClass, Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { activityLogs, bots } from "@/db/schema";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Activity" };
const PAGE = 30;

export default async function ActivityPage({ searchParams }: PageProps<"/dashboard/activity">) {
  const user = await requireUser();
  const before = Number((await searchParams).before) || 0;
  const rows = await db
    .select({ id: activityLogs.id, action: activityLogs.action, actor: activityLogs.actor, details: activityLogs.details, createdAt: activityLogs.createdAt, botUsername: bots.username })
    .from(activityLogs)
    .leftJoin(bots, eq(activityLogs.botId, bots.id))
    .where(and(eq(activityLogs.userId, user.id), before ? lt(activityLogs.id, before) : undefined))
    .orderBy(desc(activityLogs.id))
    .limit(PAGE + 1);
  const more = rows.length > PAGE;
  const list = rows.slice(0, PAGE);

  return (
    <>
      <PageHeader title="Activity log" description="Everything that happened on your account and bots." />
      <Card>
        <ActivityList rows={list} />
      </Card>
      <div className="mt-4 flex justify-end gap-2">
        {before > 0 && <Link href="/dashboard/activity" className={buttonClass("secondary", "sm")}>Newest</Link>}
        {more && <Link href={`/dashboard/activity?before=${list[list.length - 1].id}`} className={buttonClass("secondary", "sm")}>Older →</Link>}
      </div>
    </>
  );
}
