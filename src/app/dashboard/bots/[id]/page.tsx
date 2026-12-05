import { and, count, eq, inArray } from "drizzle-orm";
import { AlertTriangle, CheckCircle2, ExternalLink, MessageCircle, Pause, Play, RefreshCw, Settings2, Trash2, Users, UsersRound, Clock } from "lucide-react";
import { deleteBot, retryWebhook, setBotPaused } from "@/app/actions/bots";
import { installModule, setModuleEnabled, uninstallModule } from "@/app/actions/modules";
import { ActionButton, ActionSwitch } from "@/components/controls";
import { ModuleIcon } from "@/components/module-icon";
import { Badge, Card, LinkButton, Stat, buttonClass, timeAgo } from "@/components/ui";
import { db } from "@/db";
import { botChats, botModules } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { MODULES, getManifest } from "@/modules/manifests";
import { getOwnBot } from "./data";

export default async function BotPage({ params, searchParams }: PageProps<"/dashboard/bots/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const connected = (await searchParams).connected === "1";
  const bot = await getOwnBot(user.id, id);

  const installed = await db.select().from(botModules).where(eq(botModules.botId, bot.id));
  const [[priv], [groups]] = await Promise.all([
    db.select({ n: count() }).from(botChats).where(and(eq(botChats.botId, bot.id), eq(botChats.type, "private"), eq(botChats.blocked, false))),
    db.select({ n: count() }).from(botChats).where(and(eq(botChats.botId, bot.id), eq(botChats.blocked, false), inArray(botChats.type, ["group", "supergroup"]))),
  ]);
  const mods = installed
    .map((r) => ({ row: r, m: getManifest(r.moduleId)! }))
    .filter((x) => x.m)
    .sort((a, b) => a.m.priority - b.m.priority);
  const available = MODULES.filter((m) => !installed.some((r) => r.moduleId === m.id));

  return (
    <>
      {connected && bot.status === "active" && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="size-5 shrink-0" />
          <span>
            <b>@{bot.username} is live!</b> Open it in Telegram and press Start to see your welcome message.
          </span>
        </div>
      )}
      {bot.status === "error" && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center">
          <AlertTriangle className="size-5 shrink-0" />
          <span className="flex-1">
            <b>Telegram can&apos;t reach your bot yet.</b> {bot.lastError ? <span className="opacity-80">({bot.lastError})</span> : null}
          </span>
          <ActionButton action={retryWebhook.bind(null, bot.id)} variant="secondary">
            <RefreshCw className="size-3.5" /> Try again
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
              {bot.status === "active" ? "Live" : bot.status === "paused" ? "Paused" : "Not connected"}
            </Badge>
          </div>
          <p className="text-sm text-slate-500">@{bot.username}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`https://t.me/${bot.username}`} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
            <ExternalLink className="size-3.5" /> Open in Telegram
          </a>
          {bot.status === "paused" ? (
            <ActionButton action={setBotPaused.bind(null, bot.id, false)}>
              <Play className="size-3.5" /> Resume
            </ActionButton>
          ) : (
            bot.status === "active" && (
              <ActionButton action={setBotPaused.bind(null, bot.id, true)}>
                <Pause className="size-3.5" /> Pause
              </ActionButton>
            )
          )}
          <ActionButton action={deleteBot.bind(null, bot.id)} variant="danger" confirm={`Delete @${bot.username}? All its settings will be removed. This cannot be undone.`}>
            <Trash2 className="size-3.5" /> Delete
          </ActionButton>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Subscribers" value={priv.n} icon={<Users className="size-4" />} />
        <Stat label="Groups" value={groups.n} icon={<UsersRound className="size-4" />} />
        <Stat label="Messages handled" value={bot.updatesCount.toLocaleString()} icon={<MessageCircle className="size-4" />} />
        <Stat label="Last message" value={<span className="text-lg">{timeAgo(bot.lastUpdateAt)}</span>} icon={<Clock className="size-4" />} />
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Installed features</h2>
            <p className="text-sm text-slate-500">Switch a feature off to pause it without losing its settings.</p>
          </div>
        </div>
        <Card className="divide-y divide-slate-100">
          {mods.length === 0 && <p className="px-5 py-10 text-center text-sm text-slate-500">No features installed yet. Add one below.</p>}
          {mods.map(({ row, m }) => (
            <div key={row.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <ModuleIcon id={m.id} icon={m.icon} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    {m.name}
                    {!row.enabled && <Badge>Off</Badge>}
                  </div>
                  <div className="truncate text-sm text-slate-500">{m.tagline}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <LinkButton href={`/dashboard/bots/${bot.id}/modules/${m.id}`} variant="secondary" size="sm">
                  <Settings2 className="size-3.5" /> {m.panel ? "Open" : "Configure"}
                </LinkButton>
                <ActionButton action={uninstallModule.bind(null, bot.id, m.id)} variant="ghost" confirm={`Uninstall ${m.name}? Its settings will be deleted.`}>
                  Uninstall
                </ActionButton>
                <ActionSwitch checked={row.enabled} action={setModuleEnabled.bind(null, bot.id, m.id)} label={`Enable ${m.name}`} />
              </div>
            </div>
          ))}
        </Card>
      </section>

      {available.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold text-slate-900">Add more features</h2>
          <p className="mb-4 text-sm text-slate-500">Install from the marketplace — it works instantly.</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {available.map((m) => (
              <Card key={m.id} className="flex flex-col p-5">
                <div className="flex items-center gap-3">
                  <ModuleIcon id={m.id} icon={m.icon} size="sm" />
                  <div className="font-medium text-slate-900">{m.name}</div>
                </div>
                <p className="mt-3 flex-1 text-sm text-slate-500">{m.tagline}</p>
                <ActionButton action={installModule.bind(null, bot.id, m.id)} variant="primary" className="mt-4 w-full">
                  Install
                </ActionButton>
              </Card>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
