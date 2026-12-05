import { BellRing, CheckCircle2, Send } from "lucide-react";
import { disconnectNotify } from "@/app/actions/modules";
import { ActionButton } from "./controls";
import { Card } from "./ui";

/**
 * Links the owner's own Telegram chat to the bot. One connection serves every feature that notifies the owner
 * (new leads, Live Chat messages); each feature page shows it with its own wording.
 */
export function NotifyCard({
  botId,
  connectLink,
  connected,
  title,
  text,
  onText,
  button,
  off,
}: {
  botId: string;
  connectLink: string;
  connected: boolean;
  title: string;
  text: string;
  onText: string;
  button: string;
  off: string;
}) {
  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
      <span className={connected ? "grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600" : "grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"}>
        {connected ? <CheckCircle2 className="size-5" /> : <BellRing className="size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-500">{connected ? onText : text}</p>
      </div>
      {connected ? (
        <ActionButton action={disconnectNotify.bind(null, botId)} variant="secondary" size="sm">
          {off}
        </ActionButton>
      ) : (
        <a
          href={connectLink}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-medium whitespace-nowrap text-white shadow-sm shadow-brand-500/30 hover:bg-brand-600"
        >
          <Send className="size-4" /> {button}
        </a>
      )}
    </Card>
  );
}
