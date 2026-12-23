"use client";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useActionState } from "react";
import { removeLoginBot, saveLoginBot } from "@/app/actions/tg-login";
import { f } from "@/i18n";
import { useT } from "@/i18n/client";
import { ActionButton } from "./controls";
import { Button, Card, Input, Label } from "./ui";
import { DuoIcon } from "./duo-icon";

/** Admin: the token of the platform's own sign-in bot. Saved encrypted; never shown again. */
export function LoginBotCard({ username, needsToken = false }: { username: string | null; needsToken?: boolean }) {
  const L = useT().tgLogin;
  const [state, action, pending] = useActionState(saveLoginBot, undefined);
  return (
    <Card className="group mb-6 p-5">
      <div className="flex items-start gap-3">
        <DuoIcon icon={Send} tone="sky" />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-slate-900">{L.botTitle}</h2>
          <p className="mt-1 text-sm text-slate-500">{L.botText}</p>
          {username && needsToken ? (
            <p className="mt-2 text-sm font-medium text-amber-700" data-testid="login-bot-token-needed">{f(L.botNeedsToken, { u: username })}</p>
          ) : username ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="size-4" /> {f(L.botOn, { u: username })}
            </p>
          ) : (
            <p className="mt-2 text-sm font-medium text-amber-700">{L.botOff}</p>
          )}
        </div>
      </div>
      <form action={action} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <Label htmlFor="login-bot-token">{L.token}</Label>
          <Input id="login-bot-token" name="token" type="password" autoComplete="off" placeholder="123456789:AA…" required />
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />} {L.save}
          </Button>
          {username && (
            <ActionButton action={removeLoginBot} confirm={L.removeConfirm} variant="ghost" size="md">
              {L.remove}
            </ActionButton>
          )}
        </div>
      </form>
      {state?.error && <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{state.error}</p>}
      {state?.ok && <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.ok}</p>}
    </Card>
  );
}
