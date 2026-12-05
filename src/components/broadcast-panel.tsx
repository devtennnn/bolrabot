"use client";
import { Loader2, Send } from "lucide-react";
import { useState, useTransition } from "react";
import { sendBroadcast } from "@/app/actions/modules";
import { f } from "@/i18n";
import { useT } from "@/i18n/client";
import { Button, Card, Textarea } from "./ui";

export function BroadcastPanel({ botId, subscribers, enabled }: { botId: string; subscribers: number; enabled: boolean }) {
  const t = useT().broadcast;
  const [text, setText] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card className="mb-6 p-6">
      <h2 className="font-semibold text-slate-900">{t.title}</h2>
      <p className="text-sm text-slate-500">{f(t.goesTo, { n: subscribers.toLocaleString() })}</p>
      <Textarea className="mt-4 min-h-32" placeholder={t.placeholder} value={text} maxLength={3500} onChange={(e) => setText(e.target.value)} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          disabled={pending || !text.trim() || !enabled || subscribers === 0}
          onClick={() => {
            if (!window.confirm(f(t.confirm, { n: subscribers }))) return;
            start(async () => {
              const r = await sendBroadcast(botId, text);
              setResult(r.ok ? (r.failed ? f(t.sentFailed, { n: r.sent ?? 0, f: r.failed }) : f(t.sent, { n: r.sent ?? 0 })) : r.error ?? t.failed);
              if (r.ok) setText("");
            });
          }}
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} {t.send}
        </Button>
        {!enabled && <span className="text-sm text-amber-600">{t.turnOn}</span>}
        {result && <span className="text-sm text-slate-600">{result}</span>}
      </div>
    </Card>
  );
}
