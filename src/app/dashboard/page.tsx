import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { ArrowRight, Bot, CalendarClock, MessageCircle, Plus, Puzzle, Users } from "lucide-react";
import Link from "next/link";
import { ActivityList } from "@/components/activity-list";
import { Badge, Card, EmptyState, LinkButton, PageHeader, Stat, cn, fmtDate, timeAgo } from "@/components/ui";
import { db } from "@/db";
import { activityLogs, botChats, botModules, bots } from "@/db/schema";
import { hasActivePlan, requireUser } from "@/lib/auth";

export const metadata = { title: "Dashboard" };

export default async function Overview() {
  const user = await requireUser();
  const myBots = await db.select().from(bots).where(eq(bots.userId, user.id)).orderBy(desc(bots.createdAt));
  const ids = myBots.map((b) => b.id);

  const [subs] = ids.length
    ? await db.select({ n: count() }).from(botChats).where(and(inArray(botChats.botId, ids), eq(botChats.type, "private")))
    : [{ n: 0 }];
  const modCounts = ids.length
    ? await db
        .select({ botId: botModules.botId, n: count(), on: sql<number>`count(*) filter (where ${botModules.enabled})`.mapWith(Number) })
        .from(botModules)
        .where(inArray(botModules.botId, ids))
        .groupBy(botModules.botId)
    : [];
  const recent = await db
    .select({ id: activityLogs.id, action: activityLogs.action, actor: activityLogs.actor, details: activityLogs.details, createdAt: activityLogs.createdAt, botUsername: bots.username })
    .from(activityLogs)
    .leftJoin(bots, eq(activityLogs.botId, bots.id))
    .where(eq(activityLogs.userId, user.id))
    .orderBy(desc(activityLogs.createdAt))
    .limit(6);

  const totalUpdates = myBots.reduce((a, b) => a + b.updatesCount, 0);
  const active = hasActivePlan(user);

  return (
    <>
      <PageHeader
        title={`Hi ${user.name.split(" ")[0] || "there"} 👋`}
        description="Here's how your bots are doing."
        actions={
          <LinkButton href="/dashboard/bots/new">
            <Plus className="size-4" /> Add bot
          </LinkButton>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Bots" value={myBots.length} icon={<Bot className="size-4" />} hint={`${myBots.filter((b) => b.status === "active").length} live`} />
        <Stat label="Subscribers" value={subs.n.toLocaleString()} icon={<Users className="size-4" />} hint="People who started your bots" />
        <Stat label="Messages handled" value={totalUpdates.toLocaleString()} icon={<MessageCircle className="size-4" />} hint="All time" />
        <Stat
          label="Plan"
          value={<span className={active ? "text-emerald-600" : "text-rose-600"}>{active ? "Active" : "Inactive"}</span>}
          icon={<CalendarClock className="size-4" />}
          hint={active ? `Until ${fmtDate(user.planUntil)}` : <Link href="/dashboard/billing" className="text-brand-600 hover:underline">Renew to go live</Link>}
        />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Your bots</h2>
          {myBots.length === 0 ? (
            <EmptyState
              icon={<Bot className="size-6" />}
              title="Connect your first bot"
              text="Create a bot with @BotFather in Telegram, then paste its token here. It takes about a minute."
              action={<LinkButton href="/dashboard/bots/new"><Plus className="size-4" /> Connect a bot</LinkButton>}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {myBots.map((b) => {
                const mc = modCounts.find((m) => m.botId === b.id);
                return (
                  <Link key={b.id} href={`/dashboard/bots/${b.id}`} className="group">
                    <Card className="h-full p-5 transition group-hover:-translate-y-0.5 group-hover:shadow-md">
                      <div className="flex items-start gap-3">
                        <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-indigo-500 text-lg font-semibold text-white shadow-md shadow-brand-500/20">
                          {b.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-slate-900">{b.name}</div>
                          <div className="truncate text-sm text-slate-500">@{b.username}</div>
                        </div>
                        <Badge dot tone={b.status === "active" ? "green" : b.status === "paused" ? "amber" : "red"}>
                          {b.status === "active" ? "Live" : b.status === "paused" ? "Paused" : "Error"}
                        </Badge>
                      </div>
                      <div className="mt-5 flex items-center gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1"><Puzzle className="size-3.5" /> {mc?.on ?? 0}/{mc?.n ?? 0} features on</span>
                        <span className="inline-flex items-center gap-1"><MessageCircle className="size-3.5" /> {b.updatesCount}</span>
                        <span className="ml-auto">{timeAgo(b.lastUpdateAt)}</span>
                      </div>
                    </Card>
                  </Link>
                );
              })}
              <Link
                href="/dashboard/bots/new"
                className={cn("grid min-h-36 place-items-center rounded-2xl border border-dashed border-slate-300 text-sm font-medium text-slate-500 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-600")}
              >
                <span className="inline-flex items-center gap-2"><Plus className="size-4" /> Add another bot</span>
              </Link>
            </div>
          )}
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent activity</h2>
            <Link href="/dashboard/activity" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              View all <ArrowRight className="size-3" />
            </Link>
          </div>
          <Card>
            <ActivityList rows={recent} />
          </Card>
        </section>
      </div>
    </>
  );
}
