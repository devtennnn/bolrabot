import { Activity, Bot, CreditCard, LogIn, Puzzle, Send, Shield, UserPlus, type LucideIcon } from "lucide-react";
import { dicts, f, fmtDateTime, timeAgo, type Locale } from "@/i18n";
import { getManifest } from "@/modules/manifests";
import { cn } from "./ui";

export type ActivityRow = {
  id: number;
  action: string;
  actor: string;
  details: Record<string, unknown>;
  createdAt: Date;
  botUsername?: string | null;
  userEmail?: string | null;
};

function iconFor(action: string): [LucideIcon, string] {
  if (action.startsWith("module.error") || action.endsWith("webhook_error")) return [Activity, "bg-rose-50 text-rose-600"];
  if (action.startsWith("module")) return [Puzzle, "bg-brand-50 text-brand-600"];
  if (action.startsWith("bot")) return [Bot, "bg-indigo-50 text-indigo-600"];
  if (action.startsWith("billing")) return [CreditCard, "bg-emerald-50 text-emerald-600"];
  if (action.startsWith("admin")) return [Shield, "bg-violet-50 text-violet-600"];
  if (action === "account.signup") return [UserPlus, "bg-amber-50 text-amber-600"];
  if (action === "account.login") return [LogIn, "bg-slate-100 text-slate-500"];
  if (action.startsWith("account.telegram")) return [Send, "bg-sky-50 text-sky-600"];
  return [Activity, "bg-slate-100 text-slate-500"];
}

function detailText(r: ActivityRow, locale: Locale) {
  const t = dicts[locale].activity;
  const d = r.details ?? {};
  const parts: string[] = [];
  if (typeof d.module === "string") parts.push(getManifest(d.module, locale)?.name ?? d.module);
  if (typeof d.username === "string") parts.push("@" + d.username);
  if (d.via === "telegram") parts.push("Telegram");
  if (typeof d.target === "string") parts.push(d.target);
  if (typeof d.days === "number") parts.push(f(t.days, { n: `${d.days > 0 ? "+" : ""}${d.days}` }));
  if (typeof d.role === "string") parts.push(`→ ${d.role}`);
  if (typeof d.sent === "number") parts.push(f(t.sent, { n: d.sent }) + (d.failed ? ", " + f(t.failed, { n: Number(d.failed) }) : ""));
  if (typeof d.amount === "number" || typeof d.amount === "string") parts.push(`$${Number(d.amount).toFixed(2)}`);
  if (typeof d.error === "string") parts.push(d.error);
  return parts.join(" · ");
}

export function ActivityList({ rows, showUser, locale }: { rows: ActivityRow[]; showUser?: boolean; locale: Locale }) {
  const t = dicts[locale];
  if (!rows.length) return <p className="px-5 py-10 text-center text-sm text-slate-500">{t.activity.empty}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((r) => {
        const [Icon, tint] = iconFor(r.action);
        const detail = detailText(r, locale);
        return (
          <li key={r.id} className="flex items-start gap-3 px-5 py-3.5">
            <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg", tint)}>
              <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm text-slate-900">
                {t.activity.actions[r.action] ?? r.action}
                {r.botUsername && <span className="text-slate-500"> · @{r.botUsername}</span>}
              </div>
              <div className="truncate text-xs text-slate-500">
                {showUser && r.userEmail && <span className="font-medium text-slate-600">{r.userEmail} · </span>}
                {detail || t.activity.actors[r.actor as keyof typeof t.activity.actors] || r.actor}
              </div>
            </div>
            <time className="shrink-0 text-xs text-slate-400" title={fmtDateTime(r.createdAt, locale)}>
              {timeAgo(r.createdAt, t)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
