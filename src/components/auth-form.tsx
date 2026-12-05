"use client";
import { Loader2 } from "lucide-react";
import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";
import { Button, Card, Input, Label } from "./ui";

type Kept = (FormState & { values?: Record<string, string> }) | undefined;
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
  // React resets the form after an action; remember what was typed (never the password) so an error does not wipe it.
  const [state, formAction, pending] = useActionState(async (s: Kept, form: FormData): Promise<Kept> => {
    const values: Record<string, string> = {};
    for (const f of fields) if (f.type !== "password") values[f.name] = String(form.get(f.name) ?? "");
    return { ...(await action(s, form)), values };
  }, undefined);
  return (
    <Card className="p-6 shadow-xl shadow-slate-200/60">
      <form action={formAction} className="space-y-4">
        {fields.map((f) => (
          <div key={f.name}>
            <Label htmlFor={f.name}>{f.label}</Label>
            <Input id={f.name} name={f.name} type={f.type ?? "text"} placeholder={f.placeholder} autoComplete={f.autoComplete} defaultValue={state?.values?.[f.name]} required />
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
