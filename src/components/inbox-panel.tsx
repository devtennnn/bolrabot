import { Inbox, Reply } from "lucide-react";
import { f, fmtDateTime, type Locale } from "@/i18n";
import type { Dict } from "@/i18n/en";
import { NotifyCard } from "./notify-card";
import { Card, cn } from "./ui";

export type Conversation = {
  chatId: number;
  name: string;
  username: string | null;
  /** Oldest first, the latest few messages. */
  messages: { id: string; direction: "in" | "out"; text: string; createdAt: Date }[];
};

/** Live Chat page: the Telegram connection replies go through, how to answer, and the latest conversations. */
export function InboxPanel({
  t,
  locale,
  botId,
  connectLink,
  notifyConnected,
  conversations,
}: {
  t: Dict;
  locale: Locale;
  botId: string;
  connectLink: string;
  notifyConnected: boolean;
  conversations: Conversation[];
}) {
  const I = t.inbox;
  return (
    <div className="mb-6 space-y-4">
      <NotifyCard
        botId={botId}
        connectLink={connectLink}
        connected={notifyConnected}
        title={I.notifyTitle}
        text={I.notifyText}
        onText={I.notifyOn}
        button={t.leads.notifyButton}
        off={t.leads.notifyOff}
      />

      <Card className="flex gap-4 p-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-fuchsia-50 text-fuchsia-600">
          <Reply className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-slate-900">{I.howTitle}</h2>
          <p className="text-sm text-slate-500">{I.how}</p>
          {!notifyConnected && <p className="mt-2 text-sm font-medium text-amber-700">{I.notConnected}</p>}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">{I.title}</h2>
          <p className="text-sm text-slate-500">{f(I.count, { n: conversations.length })}</p>
        </div>
        {conversations.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <Inbox className="size-8 text-slate-300" />
            <p className="mt-3 max-w-sm text-sm text-slate-500">{I.empty}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {conversations.map((c) => {
              const last = c.messages[c.messages.length - 1];
              return (
                <li key={c.chatId} className="px-5 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <div className="font-medium text-slate-900">
                      {c.name || I.customer}
                      {c.username && (
                        <a href={`https://t.me/${c.username}`} target="_blank" rel="noreferrer" className="ml-2 text-sm font-normal text-brand-600 hover:underline">
                          @{c.username}
                        </a>
                      )}
                    </div>
                    <time className="text-xs text-slate-400" dateTime={last.createdAt.toISOString()}>
                      {fmtDateTime(last.createdAt, locale)}
                    </time>
                  </div>
                  <div className="mt-2 flex flex-col gap-1.5">
                    {c.messages.map((msg) => (
                      <p
                        key={msg.id}
                        className={cn(
                          "max-w-[85%] rounded-2xl px-3 py-1.5 text-sm break-words whitespace-pre-line",
                          msg.direction === "out" ? "self-end rounded-br-md bg-brand-500 text-white" : "self-start rounded-bl-md bg-slate-100 text-slate-800",
                        )}
                      >
                        {msg.text}
                      </p>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
