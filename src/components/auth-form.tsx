"use client";
import { Loader2 } from "lucide-react";
import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";
import { Button, Card, Input, Label } from "./ui";

type Field = { name: string; label: string; type?: string; placeholder?: string; autoComplete?: string };

export function AuthForm({
  action,
  fields,
  submit,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <Card className="p-6 shadow-xl shadow-slate-200/60">
      <form action={formAction} className="space-y-4">
        {fields.map((f) => (
          <div key={f.name}>
            <Label htmlFor={f.name}>{f.label}</Label>
            <Input id={f.name} name={f.name} type={f.type ?? "text"} placeholder={f.placeholder} autoComplete={f.autoComplete} required />
          </div>
        ))}
        {state?.error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{state.error}</p>}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          {submit}
        </Button>
      </form>
    </Card>
  );
}
