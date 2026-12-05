"use client";
import { KeyRound, Loader2 } from "lucide-react";
import { useActionState } from "react";
import { connectBot } from "@/app/actions/bots";
import { useT } from "@/i18n/client";
import { Button, Input, Label } from "./ui";

export function ConnectBotForm() {
  const t = useT().connect;
  const [state, action, pending] = useActionState(connectBot, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="token">{t.tokenLabel}</Label>
        <div className="relative">
          <KeyRound className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input id="token" name="token" required autoComplete="off" spellCheck={false} placeholder="123456789:AAH-xxxxxxxxxxxxxxxxxxxxxxxxxxxx" className="pl-10 font-mono text-xs" />
        </div>
      </div>
      {state?.error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? <><Loader2 className="size-4 animate-spin" /> {t.connecting}</> : t.submit}
      </Button>
    </form>
  );
}
