import { Download, Inbox } from "lucide-react";
import type { Lead } from "@/db/schema";
import { f, fmtDateTime, type Locale } from "@/i18n";
import type { Dict } from "@/i18n/en";
import { NotifyCard } from "./notify-card";
import { Card } from "./ui";
import { DuoIcon } from "./duo-icon";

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
      <NotifyCard
        botId={botId}
        connectLink={connectLink}
        connected={notifyConnected}
        title={L.notifyTitle}
        text={L.notifyText}
        onText={L.notifyOn}
        button={L.notifyButton}
        off={L.notifyOff}
      />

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
            <DuoIcon icon={Inbox} tone="slate" size="lg" self />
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
