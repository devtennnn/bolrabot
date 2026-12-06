import { Check } from "lucide-react";
import type { ReactNode } from "react";
import type { Dict } from "@/i18n";
import { f } from "@/i18n";
import { priceFor, toKhr, type Period, type PlanId } from "@/lib/plans";
import { cn } from "./ui";

export const usd = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);
const riel = (n: number) => n.toLocaleString("en-US");

/** One plan with its price, used on the home page and the billing page. `action` is the button under it. */
export function PlanCard({
  plan,
  period,
  P,
  highlight,
  badge,
  action,
  note,
}: {
  plan: PlanId;
  period: Period;
  P: Dict["plans"];
  highlight?: boolean;
  badge?: ReactNode;
  action: ReactNode;
  note?: ReactNode;
}) {
  const price = priceFor(plan, period);
  const body = (
    <div className={cn("flex h-full flex-col bg-white p-7", highlight ? "rounded-[calc(1.5rem-1px)]" : "rounded-3xl")}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-900">{P.names[plan]}</h3>
        {badge}
      </div>
      <p className="mt-1.5 min-h-10 text-sm leading-relaxed text-slate-500">{P.taglines[plan]}</p>
      <div className="mt-5 flex items-end gap-1">
        <span className="text-4xl font-bold tracking-tight text-slate-900">{usd(price)}</span>
        <span className="mb-1 text-slate-500">{period === "year" ? P.perYear : P.perMonth}</span>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        {f(P.khr, { r: riel(toKhr(price)) })}
        {" · "}
        {period === "year" ? f(P.monthEquiv, { p: usd(Math.round((price / 12) * 100) / 100).slice(1) }) : f(P.yearNote, { p: priceFor(plan, "year") })}
      </p>
      <ul className="mt-6 flex-1 space-y-2.5 text-sm text-slate-600">
        {P.features[plan].map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-600">
              <Check className="size-3.5" />
            </span>
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-7">{action}</div>
      {note && <div className="mt-3">{note}</div>}
    </div>
  );
  return highlight ? (
    <div className="relative rounded-3xl bg-gradient-to-b from-brand-400 to-indigo-500 p-px shadow-2xl shadow-brand-500/20">{body}</div>
  ) : (
    <div className="rounded-3xl ring-1 ring-slate-200">{body}</div>
  );
}
