import { count, eq } from "drizzle-orm";
import { Check, ChevronLeft, Lock, Package } from "lucide-react";
import Link from "next/link";
import { applyTemplate } from "@/app/actions/modules";
import { ActionButton } from "@/components/controls";
import { TelegramChat } from "@/components/telegram-chat";
import { Card } from "@/components/ui";
import { db } from "@/db";
import { botModules, products } from "@/db/schema";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { allowsModule, planFor, planOf } from "@/lib/plans";
import { getManifest } from "@/modules/manifests";
import { getTemplates } from "@/templates";
import { getOwnBot } from "../data";

export default async function TemplatesPage({ params }: PageProps<"/dashboard/bots/[id]/templates">) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const T = t.templates;
  const { id } = await params;
  const bot = await getOwnBot(user.id, id);
  const plan = planOf(user);
  const [[{ n: productCount }], installed] = await Promise.all([
    db.select({ n: count() }).from(products).where(eq(products.botId, bot.id)),
    db.select({ moduleId: botModules.moduleId }).from(botModules).where(eq(botModules.botId, bot.id)),
  ]);

  return (
    <>
      <Link href={`/dashboard/bots/${bot.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ChevronLeft className="size-4" /> @{bot.username}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{T.title}</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">{T.text}</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {getTemplates(locale).map((tpl) => {
          const welcome = tpl.modules.find((m) => m.id === "welcome");
          const wm = getManifest("welcome", locale)!;
          const preview = welcome ? wm.preview({ ...wm.defaults, ...welcome.config }) : [];
          const replaces = tpl.modules.filter((m) => installed.some((i) => i.moduleId === m.id)).map((m) => getManifest(m.id, locale)?.name);
          const confirm = [f(T.confirm, { name: tpl.name }), replaces.length ? f(T.confirmReplaces, { list: replaces.join(", ") }) : ""].filter(Boolean).join("\n\n");
          return (
            <Card key={tpl.id} className="flex flex-col p-5" data-template={tpl.id}>
              <div className="flex items-start gap-3">
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-slate-100 text-2xl">{tpl.emoji}</div>
                <div className="min-w-0">
                  <h2 className="font-semibold text-slate-900">{tpl.name}</h2>
                  <p className="text-sm text-slate-500">{tpl.tagline}</p>
                  <p className="mt-1 text-xs text-slate-400">{tpl.forWho}</p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_15rem]">
                <div>
                  <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">{T.includes}</div>
                  <ul className="space-y-1.5 text-sm">
                    {tpl.modules.map(({ id: mid }) => {
                      const m = getManifest(mid, locale);
                      if (!m) return null;
                      const ok = allowsModule(plan, mid);
                      return (
                        <li key={mid} className="flex items-center gap-2">
                          {ok ? <Check className="size-4 shrink-0 text-emerald-500" /> : <Lock className="size-4 shrink-0 text-amber-500" />}
                          <span className={ok ? "text-slate-700" : "text-slate-500"}>{m.name}</span>
                          {!ok && <span className="text-xs text-amber-700">{t.plans.names[planFor(mid)]}</span>}
                        </li>
                      );
                    })}
                    {tpl.products.length > 0 && (
                      <li className="flex items-center gap-2 text-slate-700">
                        <Package className="size-4 shrink-0 text-brand-500" />
                        {productCount === 0 ? f(T.products, { n: tpl.products.length }) : <span className="text-slate-500">{T.productsKept}</span>}
                      </li>
                    )}
                  </ul>
                </div>
                {preview.length > 0 && (
                  <TelegramChat
                    botName={bot.name}
                    username={bot.username}
                    messages={preview.map((m, i) => ({ ...m, id: String(i) }))}
                    className="hidden text-[13px] sm:flex"
                    bodyClassName="max-h-64"
                  />
                )}
              </div>

              <div className="mt-5 flex-1" />
              <ActionButton action={applyTemplate.bind(null, bot.id, tpl.id)} variant="primary" size="md" className="w-full" confirm={confirm}>
                {T.use}
              </ActionButton>
            </Card>
          );
        })}
      </div>
    </>
  );
}
