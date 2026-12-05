import { BellRing, CheckCircle2, Download, Inbox, Send } from "lucide-react";
import { disconnectNotify } from "@/app/actions/modules";
import type { Lead } from "@/db/schema";
import { f, fmtDateTime, type Locale } from "@/i18n";
import type { Dict } from "@/i18n/en";
import { ActionButton } from "./controls";
import { Card } from "./ui";

/** Lead Form page: where new leads are sent, and the latest submissions. */
export function LeadsPanel({
  t,
  locale,
  botId,
  connectLink,
  notifyConnected,
  leads,
  total,
  command,
}: {
  t: Dict;
  locale: Locale;
  botId: string;
  connectLink: string;
  notifyConnected: boolean;
  leads: Lead[];
  total: number;
  command: string;
}) {
  const L = t.leads;
  return (
    <div className="mb-6 space-y-4">
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <span className={notifyConnected ? "grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600" : "grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"}>
          {notifyConnected ? <CheckCircle2 className="size-5" /> : <BellRing className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-slate-900">{L.notifyTitle}</h2>
          <p className="text-sm text-slate-500">{notifyConnected ? L.notifyOn : L.notifyText}</p>
        </div>
        {notifyConnected ? (
          <ActionButton action={disconnectNotify.bind(null, botId)} variant="secondary" size="sm">
            {L.notifyOff}
          </ActionButton>
        ) : (
          <a
            href={connectLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-medium whitespace-nowrap text-white shadow-sm shadow-brand-500/30 hover:bg-brand-600"
          >
            <Send className="size-4" /> {L.notifyButton}
          </a>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-slate-900">{L.title}</h2>
            <p className="text-sm text-slate-500">
              {f(L.count, { n: total })}
              {total > leads.length && <> · {f(L.latest, { n: leads.length })}</>}
            </p>
          </div>
          {total > 0 && (
            <a href={`/api/bots/${botId}/leads`} className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50" download>
              <Download className="size-4" /> {L.download}
            </a>
          )}
        </div>
        {leads.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <Inbox className="size-8 text-slate-300" />
            <p className="mt-3 max-w-sm text-sm text-slate-500">{f(L.empty, { cmd: command })}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {leads.map((lead) => (
              <li key={lead.id} className="px-5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <div className="font-medium text-slate-900">
                    {lead.name || L.customer}
                    {lead.username && (
                      <a href={`https://t.me/${lead.username}`} target="_blank" rel="noreferrer" className="ml-2 text-sm font-normal text-brand-600 hover:underline">
                        @{lead.username}
                      </a>
                    )}
                  </div>
                  <time className="text-xs text-slate-400" dateTime={lead.createdAt.toISOString()}>
                    {fmtDateTime(lead.createdAt, locale)}
                  </time>
                </div>
                <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[minmax(0,14rem)_1fr]">
                  {lead.answers.map((a, i) => (
                    <div key={i} className="contents">
                      <dt className="text-slate-500">{a.q}</dt>
                      <dd className="mb-1.5 font-medium break-words text-slate-800 sm:mb-0">{a.a}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
