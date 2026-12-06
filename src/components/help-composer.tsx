"use client";
import { Loader2, Send } from "lucide-react";
import { useState, useTransition } from "react";
import { answerHelp, sendHelpMessage } from "@/app/actions/help";
import { Button, Textarea } from "./ui";

/** The box under a support conversation: a customer writing to support, or an admin answering `userId`. */
export function HelpComposer({ userId, placeholder, send }: { userId?: string; placeholder: string; send: string }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const submit = () =>
    start(async () => {
      const r = userId ? await answerHelp(userId, text) : await sendHelpMessage(text);
      setResult(r);
      if (r.ok) setText("");
    });
  return (
    <div className="border-t border-slate-100 p-4">
      <Textarea
        className="min-h-24"
        placeholder={placeholder}
        value={text}
        maxLength={3000}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim()) submit();
        }}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button disabled={pending || !text.trim()} onClick={submit}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} {send}
        </Button>
        {result && <span role="status" className={result.ok ? "text-sm text-emerald-700" : "text-sm text-rose-600"}>{result.message}</span>}
      </div>
    </div>
  );
}
