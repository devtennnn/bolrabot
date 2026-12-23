import { and, count, eq, inArray } from "drizzle-orm";
import { AlertTriangle, CheckCircle2, KeyRound, ExternalLink, LayoutTemplate, MessageCircle, Pause, Pencil, Play, RefreshCw, Settings2, Sparkles, Trash2, Users, UsersRound, Clock } from "lucide-react";
import Link from "next/link";
import { deleteBot, retryWebhook, setBotPaused } from "@/app/actions/bots";
import { installModule, setModuleEnabled, uninstallModule } from "@/app/actions/modules";
import { ActionButton, ActionSwitch } from "@/components/controls";
import { ModuleIcon } from "@/components/module-icon";
import { Badge, Card, LinkButton, Stat, buttonClass } from "@/components/ui";
import { f, timeAgo } from "@/i18n";
import { getT } from "@/i18n/server";
import { db } from "@/db";
import { botChats, botModules } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { canDecrypt } from "@/lib/crypto";
import { ReplaceTokenForm } from "@/components/replace-token-form";
import { allowsModule, planOf } from "@/lib/plans";
import { PlanBadge, UpgradeButton } from "@/components/plan-lock";
import { getModules } from "@/modules/manifests";
import { EDIT_MARK, getTemplate } from "@/templates";
import { getOwnBot } from "./data";

export default async function BotPage({ params, searchParams }: PageProps<"/dashboard/bots/[id]">) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const T = t.bot;
  const MODULES = getModules(locale);
  const getManifest = (mid: string) => MODULES.find((m) => m.id === mid);
  const { id } = await params;
  const sp = await searchParams;
  const connected = sp.connected === "1";
  const applied = typeof sp.template === "string" ? getTemplate(sp.template, locale) : undefined;
  const bot = await getOwnBot(user.id, id);

  const needsToken = !canDecrypt(bot.tokenEnc);
  const installed = await db.select().from(botModules).where(eq(botModules.botId, bot.id));
  const [[priv], [groups]] = await Promise.all([
    db.select({ n: count() }).from(botChats).where(and(eq(botChats.botId, bot.id), eq(botChats.type, "private"), eq(botChats.blocked, false))),
    db.select({ n: count() }).from(botChats).where(and(eq(botChats.botId, bot.id), eq(botChats.blocked, false), inArray(botChats.type, ["group", "supergroup"]))),
  ]);
  const mods = installed
    .map((r) => ({ row: r, m: getManifest(r.moduleId)! }))
    .filter((x) => x.m)
    .sort((a, b) => a.m.priority - b.m.priority);
  // Features that still hold a template's "✏️ …" placeholders the owner should replace with their own details.
  const toEdit = mods.filter(({ row }) => JSON.stringify(row.config).includes(EDIT_MARK));
  const available = MODULES.filter((m) => !installed.some((r) => r.moduleId === m.id));

  return (
    <>
      {connected && bot.status === "active" && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="size-5 shrink-0" />
          <span>
            <b>{f(T.liveTitle, { u: bot.username })}</b> {T.liveText}
          </span>
        </div>
      )}
      {connected && (
        <Link
          href={`/dashboard/bots/${bot.id}/templates`}
          className="mb-6 flex items-center gap-4 rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50 to-indigo-50 px-4 py-4 text-sm transition hover:border-brand-300"
        >
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-xl shadow-sm">☕</div>
          <span className="min-w-0 flex-1">
            <b className="block text-slate-900">{T.templatesTitle}</b>
            <span className="text-slate-600">{T.templatesText}</span>
          </span>
          <span className={buttonClass("primary", "sm")}>{T.templatesCta}</span>
        </Link>
      )}
      {applied && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-900" data-testid="template-applied">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="size-4" /> {f(T.templateApplied, { name: `${applied.emoji} ${applied.name}` })}
          </div>
          <p className="mt-1 text-emerald-800">{T.templateNext}</p>
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-emerald-800">
            <li>{T.templateStep1}</li>
            {applied.products.length > 0 && <li>{T.templateStep2}</li>}
            <li>{T.templateStep3}</li>
          </ol>
        </div>
      )}
      {toEdit.length > 0 && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="template-todo">
          <div className="flex items-center gap-2 font-medium">
            <Pencil className="size-4 shrink-0" /> {T.editTitle}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {toEdit.map(({ m }) => (
              <Link key={m.id} href={`/dashboard/bots/${bot.id}/modules/${m.id}`} className="rounded-full bg-white px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100">
                {m.name} →
              </Link>
            ))}
          </div>
        </div>
      )}
      {needsToken && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900" data-testid="token-needed">
          <div className="flex items-center gap-2 font-semibold">
            <KeyRound className="size-4 shrink-0" /> {T.tokenNeededTitle}
          </div>
          <p className="mt-1 text-amber-800">{f(T.tokenNeededText, { u: bot.username })}</p>
          <ReplaceTokenForm botId={bot.id} />
        </div>
      )}
      {bot.status === "error" && !needsToken && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center">
          <AlertTriangle className="size-5 shrink-0" />
          <span className="flex-1">
            <b>{T.errorTitle}</b> {bot.lastError ? <span className="opacity-80">({bot.lastError})</span> : null}
          </span>
          <ActionButton action={retryWebhook.bind(null, bot.id)} variant="secondary">
            <RefreshCw className="size-3.5" /> {T.tryAgain}
          </ActionButton>
        </div>
      )}

      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="grid size-16 shrink-0 place-items-center rounded-3xl bg-gradient-to-br from-brand-400 to-indigo-500 text-2xl font-semibold text-white shadow-lg shadow-brand-500/25">
          {bot.name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{bot.name}</h1>
            <Badge dot tone={bot.status === "active" ? "green" : bot.status === "paused" ? "amber" : "red"}>
              {bot.status === "active" ? t.status.live : bot.status === "paused" ? t.status.paused : t.status.notConnected}
            </Badge>
          </div>
          <p className="text-sm text-slate-500">@{bot.username}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/bots/${bot.id}/templates`} className={buttonClass("secondary", "sm")}>
            <LayoutTemplate className="size-3.5" /> {T.templates}
          </Link>
          <a href={`https://t.me/${bot.username}`} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
            <ExternalLink className="size-3.5" /> {T.openTelegram}
          </a>
          {bot.status === "paused" ? (
            <ActionButton action={setBotPaused.bind(null, bot.id, false)}>
              <Play className="size-3.5" /> {T.resume}
            </ActionButton>
          ) : (
            bot.status === "active" && (
              <ActionButton action={setBotPaused.bind(null, bot.id, true)}>
                <Pause className="size-3.5" /> {T.pause}
              </ActionButton>
            )
          )}
          <ActionButton action={deleteBot.bind(null, bot.id)} variant="danger" confirm={f(T.deleteConfirm, { u: bot.username })}>
            <Trash2 className="size-3.5" /> {T.delete}
          </ActionButton>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={T.subscribers} value={priv.n} icon={<Users className="size-4" />} tone="emerald" />
        <Stat label={T.groups} value={groups.n} icon={<UsersRound className="size-4" />} tone="teal" />
        <Stat label={T.messages} value={bot.updatesCount.toLocaleString()} icon={<MessageCircle className="size-4" />} tone="violet" />
        <Stat label={T.lastMessage} value={<span className="text-lg">{timeAgo(bot.lastUpdateAt, t)}</span>} icon={<Clock className="size-4" />} tone="amber" />
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">{T.installedTitle}</h2>
            <p className="text-sm text-slate-500">{T.installedText}</p>
          </div>
        </div>
        <Card className="divide-y divide-slate-100">
          {mods.length === 0 && <p className="px-5 py-10 text-center text-sm text-slate-500">{T.noneInstalled}</p>}
          {mods.map(({ row, m }) => (
            <div key={row.id} className="group flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <ModuleIcon id={m.id} icon={m.icon} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    {m.name}
                    {!row.enabled && <Badge>{t.status.off}</Badge>}
                    {!allowsModule(planOf(user), m.id) && <PlanBadge moduleId={m.id} P={t.plans} />}
                  </div>
                  <div className="truncate text-sm text-slate-500">{m.tagline}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <LinkButton href={`/dashboard/bots/${bot.id}/modules/${m.id}`} variant="secondary" size="sm">
                  <Settings2 className="size-3.5" /> {m.panel ? T.open : T.configure}
                </LinkButton>
                <ActionButton action={uninstallModule.bind(null, bot.id, m.id)} variant="ghost" confirm={f(T.uninstallConfirm, { name: m.name })}>
                  {T.uninstall}
                </ActionButton>
                <ActionSwitch checked={row.enabled} action={setModuleEnabled.bind(null, bot.id, m.id)} label={f(T.enable, { name: m.name })} />
              </div>
            </div>
          ))}
        </Card>
      </section>

      {available.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold text-slate-900">{T.addMoreTitle}</h2>
          <p className="mb-4 text-sm text-slate-500">{T.addMoreText}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {available.map((m) => (
              <Card key={m.id} className="group flex flex-col p-5">
                <div className="flex items-center gap-3">
                  <ModuleIcon id={m.id} icon={m.icon} size="sm" />
                  <div className="font-medium text-slate-900">{m.name}</div>
                </div>
                <p className="mt-3 flex-1 text-sm text-slate-500">{m.tagline}</p>
{allowsModule(planOf(user), m.id) ? (
                  <ActionButton action={installModule.bind(null, bot.id, m.id)} variant="primary" className="mt-4 w-full">
                    {T.install}
                  </ActionButton>
                ) : (
                  <div className="mt-4 flex flex-col gap-2">
                    <PlanBadge moduleId={m.id} P={t.plans} />
                    <UpgradeButton P={t.plans} className="w-full" />
                  </div>
                )}
              </Card>
            ))}
          </div>
        </section>
      )}

      {!needsToken && (
        <details className="group mt-10 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-slate-700">
            <KeyRound className="size-4 text-slate-400" /> {T.tokenReplace}
          </summary>
          <p className="mt-2 text-slate-500">{f(T.tokenReplaceHint, { u: bot.username })}</p>
          <ReplaceTokenForm botId={bot.id} />
        </details>
      )}
    </>
  );
}
