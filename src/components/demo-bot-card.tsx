import { CheckCircle2, Store } from "lucide-react";
import { chooseDemoBot } from "@/app/actions/admin";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import { DuoIcon } from "./duo-icon";
import { Button, Card, Label } from "./ui";

/** Admin: which of their own bots the home page offers visitors to try. */
export async function DemoBotCard({ bots, current }: { bots: { id: string; username: string; status: string }[]; current: { id: string; username: string } | null }) {
  const A = (await getT()).t.admin;
  return (
    <Card className="group mb-6 p-5" data-testid="demo-bot-card">
      <div className="flex items-start gap-3">
        <DuoIcon icon={Store} tone="amber" />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-slate-900">{A.demoTitle}</h2>
          <p className="mt-1 text-sm text-slate-500">{A.demoText}</p>
          {current ? (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="size-4" /> {f(A.demoOn, { u: current.username })}
            </p>
          ) : (
            <p className="mt-2 text-sm font-medium text-amber-700">{bots.length ? A.demoOff : A.demoEmpty}</p>
          )}
        </div>
      </div>
      {bots.length > 0 && (
        <form action={chooseDemoBot} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Label htmlFor="demo-bot">{A.demoTitle}</Label>
            <select
              id="demo-bot"
              name="botId"
              defaultValue={current?.id ?? ""}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              <option value="">{A.demoNone}</option>
              {bots.map((b) => (
                <option key={b.id} value={b.id} disabled={b.status !== "active"}>
                  @{b.username}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit">{A.demoSave}</Button>
        </form>
      )}
    </Card>
  );
}
