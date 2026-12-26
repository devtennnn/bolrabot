import { eq, inArray } from "drizzle-orm";
import { Check, Plus, Store } from "lucide-react";
import Link from "next/link";
import { installModule } from "@/app/actions/modules";
import { ActionButton } from "@/components/controls";
import { ModuleIcon } from "@/components/module-icon";
import { Badge, Card, EmptyState, LinkButton, PageHeader, cn } from "@/components/ui";
import { db } from "@/db";
import { botModules, bots } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { allowsModule, planOf } from "@/lib/plans";
import { PlanBadge, UpgradeButton } from "@/components/plan-lock";
import { getModules } from "@/modules/manifests";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.marketplace };
}

export default async function Marketplace({ searchParams }: PageProps<"/dashboard/marketplace">) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const MODULES = getModules(locale);
  const plan = planOf(user);
  const cat = String((await searchParams).category ?? "");
  const myBots = await db.select({ id: bots.id, username: bots.username }).from(bots).where(eq(bots.userId, user.id));
  const installed = myBots.length
    ? await db.select({ botId: botModules.botId, moduleId: botModules.moduleId }).from(botModules).where(inArray(botModules.botId, myBots.map((b) => b.id)))
    : [];
  const categories = [...new Set(MODULES.map((m) => m.category))];
  const shown = categories.includes(cat as never) ? MODULES.filter((m) => m.category === cat) : MODULES;
  const chip = (on: boolean) =>
    cn("shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition sm:py-1", on ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900");

  return (
    <>
      <PageHeader title={t.market.title} description={t.market.description} />
      {myBots.length === 0 && (
        <div className="mb-8">
          <EmptyState
            icon={<Store className="size-6" />}
            title={t.market.connectTitle}
            text={t.market.connectText}
            action={<LinkButton href="/dashboard/bots/new"><Plus className="size-4" /> {t.overview.connectBot}</LinkButton>}
          />
        </div>
      )}
      <nav className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:mb-6 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden" aria-label="Categories">
        <Link href="/dashboard/marketplace" className={chip(shown === MODULES)}>{t.market.all} · {MODULES.length}</Link>
        {categories.map((c) => (
          <Link key={c} href={`/dashboard/marketplace?category=${c}`} className={chip(c === cat)}>{t.market.categories[c]}</Link>
        ))}
      </nav>
      <div className="grid gap-3 sm:gap-5 md:grid-cols-2">
        {shown.map((m) => (
          <Card key={m.id} className="group flex flex-col p-4 sm:p-6" data-testid="market-card">
            <div className="flex items-start gap-3 sm:gap-4">
              <span className="shrink-0 sm:hidden"><ModuleIcon id={m.id} icon={m.icon} size="md" /></span>
              <span className="hidden shrink-0 sm:block"><ModuleIcon id={m.id} icon={m.icon} size="lg" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-slate-900">{m.name}</h3>
                  <span className="hidden sm:contents"><Badge>{t.market.categories[m.category]}</Badge></span>
                  {!allowsModule(plan, m.id) && <PlanBadge moduleId={m.id} P={t.plans} />}
                </div>
                <p className="mt-0.5 text-sm leading-snug text-slate-500 sm:hidden">{m.tagline}</p>
                <p className="mt-1.5 hidden text-sm leading-relaxed text-slate-500 sm:block">{m.description}</p>
              </div>
            </div>
            {myBots.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2 pl-[3.25rem] sm:mt-5 sm:border-t sm:border-slate-100 sm:pl-0 sm:pt-4">
                {myBots.map((b) =>
                  installed.some((i) => i.botId === b.id && i.moduleId === m.id) ? (
                    <Link
                      key={b.id}
                      href={`/dashboard/bots/${b.id}/modules/${m.id}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                    >
                      <Check className="size-3.5" /> @{b.username}
                    </Link>
                  ) : !allowsModule(plan, m.id) ? (
                    <UpgradeButton key={b.id} P={t.plans} />
                  ) : (
                    <ActionButton key={b.id} action={installModule.bind(null, b.id, m.id)}>
                      <Plus className="size-3.5" /> {f(t.bot.installOn, { u: b.username })}
                    </ActionButton>
                  ),
                )}
              </div>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
