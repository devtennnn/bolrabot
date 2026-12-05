import { Lock } from "lucide-react";
import { ConnectBotForm } from "@/components/connect-bot-form";
import { Card, PageHeader } from "@/components/ui";

export const metadata = { title: "Connect a bot" };

const steps = [
  <>Open <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="font-medium text-brand-600 hover:underline">@BotFather</a> in Telegram.</>,
  <>Send <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">/newbot</code> and choose a name and a username ending in “bot”.</>,
  <>BotFather replies with a token like <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">123456:AAH…</code>. Copy it.</>,
  <>Paste it here. We do the rest.</>,
];

export default function NewBot() {
  return (
    <>
      <PageHeader title="Connect a bot" description="Your bot will be live a few seconds after you paste its token." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <Card className="p-6">
          <h2 className="font-semibold text-slate-900">Get a token from BotFather</h2>
          <ol className="mt-5 space-y-4">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm text-slate-600">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{i + 1}</span>
                <span className="pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="p-6">
          <h2 className="mb-5 font-semibold text-slate-900">Paste your token</h2>
          <ConnectBotForm />
          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            Your token is encrypted before it is saved and is never shown again. We start your bot with a Welcome Message and a Menu you can edit right away.
          </p>
        </Card>
      </div>
    </>
  );
}
