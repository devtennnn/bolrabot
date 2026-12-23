import { count, desc, eq, gt, sql, and } from "drizzle-orm";
import { Bot, DollarSign, MessageCircle, UserCheck, Users } from "lucide-react";
import { ActivityList } from "@/components/activity-list";
import { DemoBotCard } from "@/components/demo-bot-card";
import { LoginBotCard } from "@/components/login-bot-card";
import { getDemoBot } from "@/lib/demo-bot";
import { getLoginBot } from "@/lib/tg-login";
import { canDecrypt } from "@/lib/crypto";
import { Card, PageHeader, Stat } from "@/components/ui";
import { db } from "@/db";
import { activityLogs, botModules, bots, payments, users } from "@/db/schema";
import { daysAgo, requireAdmin } from "@/lib/auth";
import { getModules } from "@/modules/manifests";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";

export default async function AdminOverview() {
  const admin = await requireAdmin();
  const { t, locale } = await getT();
  const A = t.admin;
  const MODULES = getModules(locale);
  const now = daysAgo(0);
  const monthAgo = daysAgo(30);
  const [[u], [paying], [b], [upd], [rev], [newUsers], modUsage, recent] = await Promise.all([
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(users).where(gt(users.planUntil, now)),
    db.select({ n: count(), live: sql<number>`count(*) filter (where ${bots.status} = 'active')`.mapWith(Number) }).from(bots),
    db.select({ n: sql<number>`coalesce(sum(${bots.updatesCount}), 0)`.mapWith(Number) }).from(bots),
    db.select({ n: sql<number>`coalesce(sum(${payments.amount}), 0)`.mapWith(Number) }).from(payments).where(and(eq(payments.status, "paid"), gt(payments.paidAt, monthAgo))),
    db.select({ n: count() }).from(users).where(gt(users.createdAt, monthAgo)),
    db.select({ moduleId: botModules.moduleId, n: count() }).from(botModules).groupBy(botModules.moduleId),
    db
      .select({ id: activityLogs.id, action: activityLogs.action, actor: activityLogs.actor, details: activityLogs.details, createdAt: activityLogs.createdAt, userEmail: sql<string | null>`coalesce(${users.email}, '@' || ${users.telegramUsername}, ${users.name})`, botUsername: bots.username })
      .from(activityLogs)
      .leftJoin(users, eq(activityLogs.userId, users.id))
      .leftJoin(bots, eq(activityLogs.botId, bots.id))
      .orderBy(desc(activityLogs.id))
      .limit(10),
  ]);
  const maxUse = Math.max(1, ...modUsage.map((m) => m.n));
  const loginBot = await getLoginBot();
  const [demoBot, myBots] = await Promise.all([
    getDemoBot(),
    db.select({ id: bots.id, username: bots.username, status: bots.status }).from(bots).where(eq(bots.userId, admin.id)).orderBy(bots.createdAt),
  ]);

  return (
    <>
      <PageHeader title={A.overviewTitle} description={A.overviewText} />
      <LoginBotCard username={loginBot?.username ?? null} needsToken={!!loginBot && !canDecrypt(loginBot.tokenEnc)} />
      <DemoBotCard bots={myBots} current={demoBot} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label={A.users} value={u.n} icon={<Users className="size-4" />} tone="emerald" hint={f(A.newUsers, { n: newUsers.n })} />
        <Stat label={A.activePlans} value={paying.n} icon={<UserCheck className="size-4" />} tone="indigo" hint={A.trialPaid} />
        <Stat label={A.revenue} value={`$${rev.n.toFixed(2)}`} icon={<DollarSign className="size-4" />} tone="amber" />
        <Stat label={A.bots} value={b.n} icon={<Bot className="size-4" />} tone="brand" hint={f(A.nLive, { n: b.live })} />
        <Stat label={A.messages} value={upd.n.toLocaleString()} icon={<MessageCircle className="size-4" />} tone="violet" />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        <Card className="p-6">
          <h2 className="font-semibold text-slate-900">{A.installs}</h2>
          <div className="mt-5 space-y-4">
            {MODULES.map((m) => {
              const n = modUsage.find((x) => x.moduleId === m.id)?.n ?? 0;
              return (
                <div key={m.id}>
                  <div className="mb-1 flex justify-between text-sm"><span className="text-slate-700">{m.name}</span><span className="font-medium tabular-nums">{n}</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-indigo-500" style={{ width: `${(n / maxUse) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
        <Card>
          <h2 className="border-b border-slate-100 px-5 py-4 font-semibold text-slate-900">{A.latest}</h2>
          <ActivityList rows={recent} showUser locale={locale} />
        </Card>
      </div>
    </>
  );
}
