import { and, count, desc, eq, gte, inArray, sum } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { installModule, setModuleEnabled } from "@/app/actions/modules";
import { BroadcastPanel } from "@/components/broadcast-panel";
import { InboxPanel, type Conversation } from "@/components/inbox-panel";
import { LeadsPanel } from "@/components/leads-panel";
import { ShopPanel } from "@/components/shop-panel";
import { ActionButton, ActionSwitch } from "@/components/controls";
import { ModuleConfigForm } from "@/components/module-config-form";
import { ModuleIcon } from "@/components/module-icon";
import { Card } from "@/components/ui";
import { db } from "@/db";
import { botChats, botModules, images, leads, orders, products, supportMessages } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { allowsModule, planOf } from "@/lib/plans";
import { PlanBadge, UpgradeButton } from "@/components/plan-lock";
import { ownerConnectLink } from "@/lib/leads";
import { normCommand } from "@/modules/handlers";
import { isReportPeriod, periodRange, salesReport, type ReportPeriod } from "@/modules/report";
import { getManifest } from "@/modules/manifests";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import { getOwnBot } from "../../data";

/** The latest Live Chat conversations, newest first, each with its last few messages. */
async function loadConversations(botId: string): Promise<Conversation[]> {
  const rows = await db.select().from(supportMessages).where(eq(supportMessages.botId, botId)).orderBy(desc(supportMessages.createdAt)).limit(300);
  const byChat = new Map<number, Conversation["messages"]>();
  for (const r of rows) {
    const list = byChat.get(r.chatId) ?? (byChat.size < 20 ? [] : null);
    if (!list) continue;
    // A message forwarded as a name line plus a copy is stored twice with the same text: show it once.
    if (list.length < 6 && !list.some((x) => x.direction === r.direction && x.text === r.text && Math.abs(x.createdAt.getTime() - r.createdAt.getTime()) < 2000))
      list.push({ id: r.id, direction: r.direction, text: r.text, createdAt: r.createdAt });
    byChat.set(r.chatId, list);
  }
  if (!byChat.size) return [];
  const chats = await db
    .select({ chatId: botChats.chatId, title: botChats.title, username: botChats.username })
    .from(botChats)
    .where(and(eq(botChats.botId, botId), inArray(botChats.chatId, [...byChat.keys()])));
  const info = new Map(chats.map((c) => [c.chatId, c]));
  return [...byChat].map(([chatId, msgs]) => ({ chatId, name: info.get(chatId)?.title ?? "", username: info.get(chatId)?.username ?? null, messages: msgs.reverse() }));
}

async function loadShop(botId: string, period: ReportPeriod) {
  const [qr] = await db.select({ id: images.id }).from(images).where(and(eq(images.botId, botId), eq(images.kind, "qr"))).orderBy(desc(images.createdAt)).limit(1);
  const list = await db
    .select({ id: products.id, name: products.name, description: products.description, price: products.price, options: products.options, category: products.category, stock: products.stock, imageId: products.imageId, active: products.active })
    .from(products)
    .where(eq(products.botId, botId))
    .orderBy(products.createdAt);
  const latest = await db.select().from(orders).where(eq(orders.botId, botId)).orderBy(desc(orders.createdAt)).limit(50);
  const [{ n }] = await db.select({ n: count() }).from(orders).where(eq(orders.botId, botId));
  const [{ total }] = await db
    .select({ total: sum(orders.total) })
    .from(orders)
    .where(and(eq(orders.botId, botId), inArray(orders.status, ["confirmed", "done"])));
  const { from, days } = periodRange(period);
  const inPeriod = await db
    .select({ total: orders.total, status: orders.status, items: orders.items, payment: orders.payment, createdAt: orders.createdAt })
    .from(orders)
    .where(and(eq(orders.botId, botId), gte(orders.createdAt, from)))
    .limit(10000);
  const report = salesReport(inPeriod, days);
  return { qrId: qr?.id ?? null, products: list, orders: latest, orderCount: n, revenue: total ?? "0", report, period };
}

export default async function ModulePage({ params, searchParams }: PageProps<"/dashboard/bots/[id]/modules/[moduleId]">) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const { id, moduleId } = await params;
  const bot = await getOwnBot(user.id, id);
  const m = getManifest(moduleId, locale);
  if (!m) notFound();
  const [row] = await db.select().from(botModules).where(and(eq(botModules.botId, bot.id), eq(botModules.moduleId, m.id))).limit(1);

  const back = (
    <Link href={`/dashboard/bots/${bot.id}`} className="mb-6 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
      <ChevronLeft className="size-4" /> @{bot.username}
    </Link>
  );

  if (!row)
    return (
      <>
        {back}
        <Card className="flex flex-col items-center p-12 text-center">
          <ModuleIcon id={m.id} icon={m.icon} size="lg" self />
          <h1 className="mt-4 text-xl font-semibold">{m.name}</h1>
          <p className="mt-2 max-w-md text-sm text-slate-500">{m.description}</p>
{allowsModule(planOf(user), m.id) ? (
            <ActionButton action={installModule.bind(null, bot.id, m.id)} variant="primary" size="md" className="mt-6">
              {f(t.bot.installOn, { u: bot.username })}
            </ActionButton>
          ) : (
            <div className="mt-6 flex flex-col items-center gap-3">
              <PlanBadge moduleId={m.id} P={t.plans} />
              <UpgradeButton P={t.plans} size="md" />
            </div>
          )}
        </Card>
      </>
    );

  const [subs] = m.panel === "broadcast"
    ? await db.select({ n: count() }).from(botChats).where(and(eq(botChats.botId, bot.id), eq(botChats.type, "private"), eq(botChats.blocked, false)))
    : [{ n: 0 }];
  const isLeads = m.panel === "leads";
  const [leadTotal] = isLeads ? await db.select({ n: count() }).from(leads).where(eq(leads.botId, bot.id)) : [{ n: 0 }];
  const r = (await searchParams).r;
  const shopData = m.panel === "shop" ? await loadShop(bot.id, isReportPeriod(r) ? r : "7d") : null;
  const conversations = m.panel === "inbox" ? await loadConversations(bot.id) : [];
  const latestLeads = isLeads ? await db.select().from(leads).where(eq(leads.botId, bot.id)).orderBy(desc(leads.createdAt)).limit(50) : [];

  return (
    <>
      {back}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center">
        <ModuleIcon id={m.id} icon={m.icon} size="lg" self />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{m.name}</h1>
          <p className="text-sm text-slate-500">{m.description}</p>
        </div>
        {!allowsModule(planOf(user), m.id) && <PlanBadge moduleId={m.id} P={t.plans} />}
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
          <span className="text-sm font-medium text-slate-700">{row.enabled ? t.status.on : t.status.off}</span>
          <ActionSwitch checked={row.enabled} action={setModuleEnabled.bind(null, bot.id, m.id)} label={f(t.bot.enable, { name: m.name })} />
        </div>
      </div>
      {isLeads && (
        <LeadsPanel
          t={t}
          locale={locale}
          botId={bot.id}
          connectLink={ownerConnectLink(bot.username, bot.id)}
          notifyConnected={bot.notifyChatId !== null}
          leads={latestLeads}
          total={leadTotal.n}
          command={normCommand(row.config.command) || "order"}
        />
      )}
      {shopData && (
        <ShopPanel
          t={t}
          locale={locale}
          botId={bot.id}
          connectLink={ownerConnectLink(bot.username, bot.id)}
          notifyConnected={bot.notifyChatId !== null}
          {...shopData}
          currency={row.config.currency === "KHR" ? "KHR" : "USD"}
          command={normCommand(row.config.command) || "shop"}
        />
      )}
      {m.panel === "inbox" && (
        <InboxPanel
          t={t}
          locale={locale}
          botId={bot.id}
          connectLink={ownerConnectLink(bot.username, bot.id)}
          notifyConnected={bot.notifyChatId !== null}
          conversations={conversations}
        />
      )}
      {m.panel === "broadcast" && <BroadcastPanel botId={bot.id} subscribers={subs.n} enabled={row.enabled} />}
      <ModuleConfigForm botId={bot.id} moduleId={m.id} initial={{ ...m.defaults, ...row.config }} /* settings added after install start at their default */ botName={bot.name} username={bot.username} />
    </>
  );
}
