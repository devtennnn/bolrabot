import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { ArrowRight, Bot, CalendarClock, MessageCircle, Plus, Puzzle, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActivityList } from "@/components/activity-list";
import { Badge, Card, EmptyState, LinkButton, PageHeader, Stat } from "@/components/ui";
import { db } from "@/db";
import { activityLogs, botChats, botModules, bots } from "@/db/schema";
import { f, fmtDate, timeAgo } from "@/i18n";
import { getT } from "@/i18n/server";
import { hasActivePlan, requireUser } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.dashboard };
}

export default async function Overview() {
  const user = await requireUser();
  const { t, locale } = await getT();
  const O = t.overview;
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
  const statusLabel = (s: string) => (s === "active" ? t.status.live : s === "paused" ? t.status.paused : t.status.error);

  return (
    <>
      <PageHeader
        title={f(O.greeting, { name: user.name.split(" ")[0] || O.there })}
        description={O.description}
        actions={
          <LinkButton href="/dashboard/bots/new">
            <Plus className="size-4" /> {O.addBot}
          </LinkButton>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={O.bots} value={myBots.length} icon={<Bot className="size-4" />} tone="indigo" hint={f(O.nLive, { n: myBots.filter((b) => b.status === "active").length })} />
        <Stat label={O.subscribers} value={subs.n.toLocaleString()} icon={<Users className="size-4" />} tone="emerald" hint={O.subscribersHint} />
        <Stat label={O.messages} value={totalUpdates.toLocaleString()} icon={<MessageCircle className="size-4" />} tone="violet" hint={O.allTime} />
        <Stat
          label={O.plan}
          value={<span className={active ? "text-emerald-600" : "text-rose-600"}>{active ? O.active : O.inactive}</span>}
          icon={<CalendarClock className="size-4" />}
          tone="amber"
          hint={active ? f(O.until, { d: fmtDate(user.planUntil, locale) }) : <Link href="/dashboard/billing" className="text-brand-600 hover:underline">{O.renewToGoLive}</Link>}
        />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <h2 className="mb-4 text-sm font-semibold text-slate-900">{O.yourBots}</h2>
          {myBots.length === 0 ? (
            <EmptyState
              icon={<Bot className="size-6" />}
              title={O.emptyTitle}
              text={O.emptyText}
              action={<LinkButton href="/dashboard/bots/new"><Plus className="size-4" /> {O.connectBot}</LinkButton>}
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
                        <Badge dot tone={b.status === "active" ? "green" : b.status === "paused" ? "amber" : "red"}>{statusLabel(b.status)}</Badge>
                      </div>
                      <div className="mt-5 flex items-center gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1"><Puzzle className="size-3.5" /> {f(O.featuresOn, { a: mc?.on ?? 0, b: mc?.n ?? 0 })}</span>
                        <span className="inline-flex items-center gap-1"><MessageCircle className="size-3.5" /> {b.updatesCount}</span>
                        <span className="ml-auto">{timeAgo(b.lastUpdateAt, t)}</span>
                      </div>
                    </Card>
                  </Link>
                );
              })}
              <Link
                href="/dashboard/bots/new"
                className="grid min-h-36 place-items-center rounded-2xl border border-dashed border-slate-300 text-sm font-medium text-slate-500 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-600"
              >
                <span className="inline-flex items-center gap-2"><Plus className="size-4" /> {O.addAnother}</span>
              </Link>
            </div>
          )}
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">{O.recent}</h2>
            <Link href="/dashboard/activity" className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
              {O.viewAll} <ArrowRight className="size-3" />
            </Link>
          </div>
          <Card>
            <ActivityList rows={recent} locale={locale} />
          </Card>
        </section>
      </div>
    </>
  );
}
