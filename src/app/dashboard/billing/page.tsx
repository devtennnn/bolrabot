import { desc, eq } from "drizzle-orm";
import { CheckCircle2, QrCode, Sparkles } from "lucide-react";
import { startCheckout } from "@/app/actions/billing";
import { Badge, Button, Card, PageHeader, fmtDate, fmtDateTime } from "@/components/ui";
import { db } from "@/db";
import { payments } from "@/db/schema";
import { hasActivePlan, requireUser } from "@/lib/auth";
import { config } from "@/lib/config";

export const metadata = { title: "Billing" };

const ERRORS: Record<string, string> = {
  unavailable: "Payments are not available right now. Please try again later or contact support.",
  busy: "Too many payment requests right now. Please wait a minute and try again.",
  create_failed: "We could not create your KHQR code. Please try again.",
};

export default async function Billing({ searchParams }: PageProps<"/dashboard/billing">) {
  const user = await requireUser();
  const sp = await searchParams;
  const active = hasActivePlan(user);
  const history = await db.select().from(payments).where(eq(payments.userId, user.id)).orderBy(desc(payments.createdAt)).limit(20);
  const price = config.planPrice(), days = config.planDays();
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : null;

  return (
    <>
      <PageHeader title="Billing" description="One plan, everything included. Pay with KHQR from any Cambodian bank app." />
      {sp.paid === "1" && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="size-5" /> Payment received — thank you! Your plan is active until {fmtDate(user.planUntil)}.
        </div>
      )}
      {error && <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="relative overflow-hidden p-6">
          <div className="absolute -right-16 -top-16 size-48 rounded-full bg-gradient-to-br from-brand-200/60 to-indigo-200/50 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-brand-500" />
              <span className="text-sm font-semibold text-slate-900">Pro plan</span>
              <Badge dot tone={active ? "green" : "red"}>{active ? "Active" : "Inactive"}</Badge>
            </div>
            <div className="mt-4 flex items-end gap-1">
              <span className="text-4xl font-bold tracking-tight">${price}</span>
              <span className="mb-1 text-slate-500">/ {days} days</span>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              {active ? <>Your plan is active until <b className="text-slate-700">{fmtDate(user.planUntil)}</b>. Paying now adds {days} days on top.</> : "Your bots are paused until you renew."}
            </p>
            <form action={startCheckout} className="mt-6">
              <Button size="lg" type="submit">
                <QrCode className="size-4" /> {active ? `Extend by ${days} days` : "Pay with KHQR"}
              </Button>
            </form>
            {config.devPayments() && <p className="mt-3 text-xs text-amber-600">Development mode: payments are simulated because KHQRPAY_SECRET_KEY is not set.</p>}
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="font-semibold text-slate-900">Included</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            {["Up to 5 bots", "All marketplace features", "Unlimited messages", "Broadcasts", "Activity logs"].map((f) => (
              <li key={f} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-500" /> {f}</li>
            ))}
          </ul>
        </Card>
      </div>

      <h2 className="mb-3 mt-10 text-sm font-semibold text-slate-900">Payment history</h2>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
            <tr><th className="px-5 py-3 font-medium">Date</th><th className="px-5 py-3 font-medium">Reference</th><th className="px-5 py-3 font-medium">Amount</th><th className="px-5 py-3 font-medium">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {history.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-slate-500">No payments yet.</td></tr>}
            {history.map((p) => {
              const status = p.status === "pending" && p.expiresAt < new Date() ? "expired" : p.status;
              return (
                <tr key={p.id}>
                  <td className="px-5 py-3 text-slate-600">{fmtDateTime(p.createdAt)}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{p.reference}</td>
                  <td className="px-5 py-3 font-medium">${Number(p.amount).toFixed(2)}</td>
                  <td className="px-5 py-3"><Badge tone={status === "paid" ? "green" : status === "pending" ? "amber" : "slate"}>{status}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </>
  );
}
