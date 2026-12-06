import { Paperclip } from "lucide-react";
import type { HelpMessage } from "@/db/schema";
import { fmtDateTime, type Locale } from "@/i18n";
import { cn } from "./ui";

/**
 * A support conversation, oldest first. `side` is who is reading: their own messages sit on the right.
 * Files stay in Telegram, so a message that carried one shows a note.
 */
export function HelpThread({
  messages,
  side,
  locale,
  names,
  fileNote,
  empty,
}: {
  messages: HelpMessage[];
  side: "customer" | "admin";
  locale: Locale;
  names: { in: string; out: string };
  fileNote: string;
  empty: string;
}) {
  if (!messages.length) return <p className="px-5 py-10 text-center text-sm text-slate-500">{empty}</p>;
  return (
    <ol className="flex flex-col gap-3 px-4 py-5 sm:px-5">
      {messages.map((m) => {
        const mine = (m.direction === "in") === (side === "customer");
        return (
          <li key={m.id} className={cn("flex max-w-[85%] flex-col gap-1", mine ? "items-end self-end" : "items-start self-start")}>
            <span className="px-1 text-[11px] text-slate-400">
              {m.direction === "in" ? names.in : names.out} · {fmtDateTime(m.createdAt, locale)}
            </span>
            <div
              className={cn(
                "rounded-2xl px-3.5 py-2 text-sm break-words whitespace-pre-line",
                mine ? "rounded-br-md bg-brand-500 text-white" : "rounded-bl-md bg-slate-100 text-slate-800",
              )}
            >
              {m.media && (
                <span className={cn("mb-0.5 flex items-center gap-1 text-xs", mine ? "text-white/80" : "text-slate-500")}>
                  <Paperclip className="size-3.5" /> {fileNote} ({m.media})
                </span>
              )}
              {m.text}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
