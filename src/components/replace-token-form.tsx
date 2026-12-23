"use client";
import { KeyRound, Loader2 } from "lucide-react";
import { useActionState } from "react";
import { replaceToken } from "@/app/actions/bots";
import { useT } from "@/i18n/client";
import { Button, Input } from "./ui";

export function ReplaceTokenForm({ botId }: { botId: string }) {
  const t = useT().bot;
  const [state, action, pending] = useActionState(replaceToken.bind(null, botId), undefined);
  return (
    <form action={action} className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap" data-testid="replace-token">
      <div className="relative flex-1">
        <KeyRound className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input name="token" required autoComplete="off" spellCheck={false} aria-label={t.tokenReplace} placeholder="123456789:AAH-xxxxxxxxxxxxxxxxxxxxxxxxxxxx" className="pl-10 font-mono text-xs" />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? <><Loader2 className="size-4 animate-spin" /> {t.tokenSaving}</> : t.tokenSave}
      </Button>
      {state?.error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:basis-full" role="alert">{state.error}</p>}
      {state?.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 sm:basis-full" role="status">{state.ok}</p>}
    </form>
  );
}
