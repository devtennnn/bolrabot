import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { Fragment } from "react";
import { ConnectBotForm } from "@/components/connect-bot-form";
import { Card, PageHeader } from "@/components/ui";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.connect };
}

/** Renders a step, turning {botfather} into a link and {code:...} into inline code. */
function Step({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\{botfather\}|\{code:[^}]+\})/).map((part, i) => {
        if (part === "{botfather}")
          return <a key={i} href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="font-medium text-brand-600 hover:underline">@BotFather</a>;
        const code = /^\{code:(.+)\}$/.exec(part);
        if (code) return <code key={i} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{code[1]}</code>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

export default async function NewBot() {
  const { t } = await getT();
  const C = t.connect;
  return (
    <>
      <PageHeader title={C.title} description={C.description} />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <Card className="p-6">
          <h2 className="font-semibold text-slate-900">{C.getToken}</h2>
          <ol className="mt-5 space-y-4">
            {C.steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm text-slate-600">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{i + 1}</span>
                <span className="pt-0.5"><Step text={s} /></span>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="p-6">
          <h2 className="mb-5 font-semibold text-slate-900">{C.pasteTitle}</h2>
          <ConnectBotForm />
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            {C.note}
          </p>
        </Card>
      </div>
    </>
  );
}
