import { count, desc, eq } from "drizzle-orm";
import { CheckCircle2, QrCode, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { startCheckout } from "@/app/actions/billing";
import Link from "next/link";
import { PlanCard } from "@/components/plan-card";
import { Badge, Button, Card, PageHeader, cn } from "@/components/ui";
import { db } from "@/db";
import { bots, payments } from "@/db/schema";
import { f, fmtDate, fmtDateTime } from "@/i18n";
import { getT } from "@/i18n/server";
import { hasActivePlan, requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { PLAN_IDS, PLANS, planOf, type Period } from "@/lib/plans";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.billing };
}

export default async function Billing({ searchParams }: PageProps<"/dashboard/billing">) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const B = t.billing;
  const P = t.plans;
  const sp = await searchParams;
  const period: Period = sp.period === "year" ? "year" : "month";
  const active = hasActivePlan(user);
  const plan = planOf(user);
  const history = await db.select().from(payments).where(eq(payments.userId, user.id)).orderBy(desc(payments.createdAt)).limit(20);
  const onTrial = active && !history.some((p) => p.status === "paid");
  const [{ n: botCount }] = await db.select({ n: count() }).from(bots).where(eq(bots.userId, user.id));
  const error = typeof sp.error === "string" ? B.errors[sp.error] : null;
  const tab = (on: boolean) => cn("flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition", on ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-900");

  return (
    <>
      <PageHeader title={B.title} description={B.description} />
      {sp.paid === "1" && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="size-5 shrink-0" /> {f(B.paid, { d: fmtDate(user.planUntil, locale) })}
        </div>
      )}
      {error && <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <Card className="mb-8 flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-brand-500" />
          <span className="font-semibold text-slate-900">{f(B.plan, { plan: P.names[plan] })}</span>
          <Badge dot tone={active ? "green" : "red"}>{active ? t.overview.active : t.overview.inactive}</Badge>
        </div>
        <p className="text-sm text-slate-500 sm:ml-2">
          {active ? (onTrial ? `${B.trialNote} ` : "") + f(B.activeText, { d: fmtDate(user.planUntil, locale) }) : B.inactiveText}
        </p>
      </Card>

      <div className="mb-6 flex justify-center">
        <div className="inline-flex rounded-full bg-slate-100 p-1">
          <Link href="/dashboard/billing" className={tab(period === "month")}>{P.monthly}</Link>
          <Link href="/dashboard/billing?period=year" className={tab(period === "year")}>
            {P.yearly} <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">{P.save}</span>
          </Link>
        </div>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-3">
        {PLAN_IDS.map((id) => {
          const current = active && !onTrial && id === plan;
          const over = botCount > PLANS[id].bots;
          return (
            <PlanCard
              key={id}
              plan={id}
              period={period}
              P={P}
              highlight={current || (!active || onTrial ? id === "pro" : false)}
              badge={
                current ? <Badge tone="green">{B.current}</Badge> : id === "pro" && <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">{P.popular}</span>
              }
              action={
                <form action={startCheckout}>
                  <input type="hidden" name="plan" value={id} />
                  <input type="hidden" name="period" value={period} />
                  <Button size="lg" type="submit" variant={current || id === "pro" ? "primary" : "secondary"} className="w-full">
                    <QrCode className="size-4" /> {current ? B.extend : B.choose}
                  </Button>
                </form>
              }
              note={over && <p className="text-xs leading-relaxed text-amber-700">{f(B.tooManyBots, { n: botCount, max: PLANS[id].bots })}</p>}
            />
          );
        })}
      </div>
      <p className="mx-auto mt-6 max-w-2xl text-center text-xs leading-relaxed text-slate-400">{B.switchNote}</p>
      {config.devPayments() && <p className="mt-2 text-center text-xs text-amber-600">{B.devNote}</p>}

      <h2 className="mb-3 mt-10 text-sm font-semibold text-slate-900">{B.history}</h2>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
            <tr><th className="px-5 py-3 font-medium">{B.date}</th><th className="px-5 py-3 font-medium">{B.reference}</th><th className="px-5 py-3 font-medium">{B.amount}</th><th className="px-5 py-3 font-medium">{B.status}</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {history.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-slate-500">{B.noPayments}</td></tr>}
            {history.map((p) => {
              const status = p.status === "pending" && p.expiresAt < new Date() ? "expired" : p.status;
              return (
                <tr key={p.id}>
                  <td className="px-5 py-3 text-slate-600">{fmtDateTime(p.createdAt, locale)}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{p.reference}</td>
                  <td className="px-5 py-3">
                    <span className="font-medium">${Number(p.amount).toFixed(2)}</span>
                    <span className="ml-2 text-xs text-slate-400">{P.names[p.plan] ?? p.plan} · {p.days >= 365 ? P.yearly : P.monthly}</span>
                  </td>
                  <td className="px-5 py-3">
                    <Badge tone={status === "paid" ? "green" : status === "pending" ? "amber" : "slate"}>{B.statuses[status] ?? status}</Badge>
                    {status === "paid" && <Link href={`/invoice/${p.id}`} className="ml-3 text-xs font-medium text-brand-600 hover:underline">{B.invoice}</Link>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
