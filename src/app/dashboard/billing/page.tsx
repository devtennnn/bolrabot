import { desc, eq } from "drizzle-orm";
import { CheckCircle2, QrCode, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { startCheckout } from "@/app/actions/billing";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { f, fmtDate, fmtDateTime } from "@/i18n";
import { getT } from "@/i18n/server";
import { hasActivePlan, requireUser } from "@/lib/auth";
import { config } from "@/lib/config";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.billing };
}

export default async function Billing({ searchParams }: PageProps<"/dashboard/billing">) {
  const user = await requireUser();
  const { t, locale } = await getT();
  const B = t.billing;
  const sp = await searchParams;
  const active = hasActivePlan(user);
  const history = await db.select().from(payments).where(eq(payments.userId, user.id)).orderBy(desc(payments.createdAt)).limit(20);
  const price = config.planPrice(), days = config.planDays();
  const error = typeof sp.error === "string" ? B.errors[sp.error] : null;

  return (
    <>
      <PageHeader title={B.title} description={B.description} />
      {sp.paid === "1" && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="size-5 shrink-0" /> {f(B.paid, { d: fmtDate(user.planUntil, locale) })}
        </div>
      )}
      {error && <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="relative overflow-hidden p-6">
          <div className="absolute -right-16 -top-16 size-48 rounded-full bg-gradient-to-br from-brand-200/60 to-indigo-200/50 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-brand-500" />
              <span className="text-sm font-semibold text-slate-900">{B.plan}</span>
              <Badge dot tone={active ? "green" : "red"}>{active ? t.overview.active : t.overview.inactive}</Badge>
            </div>
            <div className="mt-4 flex items-end gap-1">
              <span className="text-4xl font-bold tracking-tight">${price}</span>
              <span className="mb-1 text-slate-500">{f(B.per, { n: days })}</span>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              {active ? f(B.activeText, { d: fmtDate(user.planUntil, locale), n: days }) : B.inactiveText}
            </p>
            <form action={startCheckout} className="mt-6">
              <Button size="lg" type="submit">
                <QrCode className="size-4" /> {active ? f(B.extend, { n: days }) : B.pay}
              </Button>
            </form>
            {config.devPayments() && <p className="mt-3 text-xs text-amber-600">{B.devNote}</p>}
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="font-semibold text-slate-900">{B.included}</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            {B.includedItems.map((item) => (
              <li key={item} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-500" /> {item}</li>
            ))}
          </ul>
        </Card>
      </div>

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
                  <td className="px-5 py-3 font-medium">${Number(p.amount).toFixed(2)}</td>
                  <td className="px-5 py-3"><Badge tone={status === "paid" ? "green" : status === "pending" ? "amber" : "slate"}>{B.statuses[status] ?? status}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
