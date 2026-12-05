"use client";
import { Loader2, Send } from "lucide-react";
import { useState, useTransition } from "react";
import { sendBroadcast } from "@/app/actions/modules";
import { Button, Card, Textarea } from "./ui";

export function BroadcastPanel({ botId, subscribers, enabled }: { botId: string; subscribers: number; enabled: boolean }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card className="mb-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-slate-900">Send a broadcast</h2>
          <p className="text-sm text-slate-500">Goes to {subscribers.toLocaleString()} subscriber{subscribers === 1 ? "" : "s"} who started your bot.</p>
        </div>
      </div>
      <Textarea className="mt-4 min-h-32" placeholder="🎉 Big news! …" value={text} maxLength={3500} onChange={(e) => setText(e.target.value)} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          disabled={pending || !text.trim() || !enabled || subscribers === 0}
          onClick={() => {
            if (!window.confirm(`Send this message to ${subscribers} subscriber(s)?`)) return;
            start(async () => {
              const r = await sendBroadcast(botId, text);
              setResult(r.ok ? `Sent to ${r.sent} subscriber(s)${r.failed ? `, ${r.failed} could not be reached` : ""}.` : r.error ?? "Failed");
              if (r.ok) setText("");
            });
          }}
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send now
        </Button>
        {!enabled && <span className="text-sm text-amber-600">Turn this feature on to send broadcasts.</span>}
        {result && <span className="text-sm text-slate-600">{result}</span>}
      </div>
    </Card>
  );
}
