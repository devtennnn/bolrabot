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
import { MODULES } from "@/modules/manifests";

export const metadata = { title: "Marketplace" };

export default async function Marketplace({ searchParams }: PageProps<"/dashboard/marketplace">) {
  const user = await requireUser();
  const cat = String((await searchParams).category ?? "");
  const myBots = await db.select({ id: bots.id, username: bots.username }).from(bots).where(eq(bots.userId, user.id));
  const installed = myBots.length
    ? await db.select({ botId: botModules.botId, moduleId: botModules.moduleId }).from(botModules).where(inArray(botModules.botId, myBots.map((b) => b.id)))
    : [];
  const categories = [...new Set(MODULES.map((m) => m.category))];
  const shown = categories.includes(cat as never) ? MODULES.filter((m) => m.category === cat) : MODULES;
  const chip = (on: boolean) =>
    cn("rounded-full px-3 py-1 text-xs font-medium transition", on ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900");

  return (
    <>
      <PageHeader title="Feature marketplace" description="Install features on your bots. Every feature is included in your plan." />
      {myBots.length === 0 && (
        <div className="mb-8">
          <EmptyState
            icon={<Store className="size-6" />}
            title="Connect a bot to install features"
            text="Features are installed per bot. Connect your first bot, then come back here."
            action={<LinkButton href="/dashboard/bots/new"><Plus className="size-4" /> Connect a bot</LinkButton>}
          />
        </div>
      )}
      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Categories">
        <Link href="/dashboard/marketplace" className={chip(shown === MODULES)}>All · {MODULES.length}</Link>
        {categories.map((c) => (
          <Link key={c} href={`/dashboard/marketplace?category=${c}`} className={chip(c === cat)}>{c}</Link>
        ))}
      </nav>
      <div className="grid gap-5 md:grid-cols-2">
        {shown.map((m) => (
          <Card key={m.id} className="flex flex-col p-6">
            <div className="flex items-start gap-4">
              <ModuleIcon id={m.id} icon={m.icon} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-slate-900">{m.name}</h3>
                  <Badge>{m.category}</Badge>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{m.description}</p>
              </div>
            </div>
            {myBots.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {myBots.map((b) =>
                  installed.some((i) => i.botId === b.id && i.moduleId === m.id) ? (
                    <Link
                      key={b.id}
                      href={`/dashboard/bots/${b.id}/modules/${m.id}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                    >
                      <Check className="size-3.5" /> @{b.username}
                    </Link>
                  ) : (
                    <ActionButton key={b.id} action={installModule.bind(null, b.id, m.id)}>
                      <Plus className="size-3.5" /> Install on @{b.username}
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
